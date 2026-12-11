// use-auth.ts – manage Bearer token persistence, startup session verification, and offline recovery.
// AUTH-3, N-13, N-15, A-02: sign out revokes on server and deletes local token and all drafts.
// Offline errors preserve stored credentials and auto-recover when connectivity returns.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { BillingPlanStatus } from '@ddl/shared';
import { apiGet, apiPost, setUnauthorizedHandler } from '../api/client.js';
import { sendToMain } from '../plugin-bridge.js';
import { usePluginMessage } from './use-plugin-message.js';

export type AuthStatus = 'checking' | 'signed-out' | 'signed-in' | 'offline-restoring';

type AuthState = {
  token: string | null;
  userId: string | null;
  status: AuthStatus;
  ready: boolean;
  isSignedIn: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  retrySessionRestore: () => Promise<void>;
  signIn: (token: string, userId: string) => void;
  signOut: (options?: { revokeOnServer?: boolean; notice?: string | null }) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const CURRENT_USER_KEY = 'ddl:currentUserId';
const tokenStorageKey = (userId: string) => `token:${userId}`;
const EXPIRED_SESSION_MESSAGE = 'Your session expired. Please sign in again.';
const OFFLINE_RESTORE_MESSAGE = 'You are offline. Connect to the internet to restore your session.';

export { AuthContext };

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (ctx === null) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function useAuthState(): AuthState {
  const [token, setToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const pendingUserIdRef = useRef<string | null>(null);
  const verifyVersionRef = useRef(0);

  const clearLocalCredentials = useCallback((targetUserId: string | null) => {
    if (targetUserId !== null) {
      // N-15, AUTH-3: setting token:{userId} to null clears token and all draft:{userId}:* keys.
      sendToMain({ type: 'storage:set', key: tokenStorageKey(targetUserId), value: null });
    }
    sendToMain({ type: 'storage:set', key: CURRENT_USER_KEY, value: null });
  }, []);

  const verifyStoredSession = useCallback(
    async (candidateToken: string, candidateUserId: string) => {
      verifyVersionRef.current += 1;
      const version = verifyVersionRef.current;
      setStatus('checking');

      const res = await apiGet<BillingPlanStatus>('/api/v1/billing/plan', candidateToken, {
        retries: 0,
        skipUnauthorizedHandler: true,
      });

      if (version !== verifyVersionRef.current) {
        return;
      }

      if (res.ok) {
        setToken(candidateToken);
        setUserId(candidateUserId);
        setSessionNotice(null);
        setStatus('signed-in');
        return;
      }

      if (res.status === 401) {
        // Stored session expired or was revoked — clear invalid token and prompt Sign In (never registration).
        clearLocalCredentials(candidateUserId);
        setToken(null);
        setUserId(null);
        setSessionNotice(EXPIRED_SESSION_MESSAGE);
        setStatus('signed-out');
        return;
      }

      // Network failure or transient server outage — keep stored credentials intact so reconnection restores seamlessly.
      setToken(candidateToken);
      setUserId(candidateUserId);
      setSessionNotice(
        res.offline
          ? OFFLINE_RESTORE_MESSAGE
          : 'Unable to reach the server to verify your session. Check your connection and retry.',
      );
      setStatus('offline-restoring');
    },
    [clearLocalCredentials],
  );

  useEffect(() => {
    sendToMain({ type: 'storage:get', key: CURRENT_USER_KEY });
  }, []);

  const handleStorageValue = useCallback(
    (msg: { type: 'storage:value'; key: string; value: unknown }) => {
      if (msg.key === CURRENT_USER_KEY) {
        if (typeof msg.value === 'string' && msg.value.length > 0) {
          pendingUserIdRef.current = msg.value;
          setUserId(msg.value);
          sendToMain({ type: 'storage:get', key: tokenStorageKey(msg.value) });
        } else {
          pendingUserIdRef.current = null;
          setStatus('signed-out');
        }
        return;
      }

      if (msg.key.startsWith('token:')) {
        const storedUserId = msg.key.slice('token:'.length) || pendingUserIdRef.current;
        if (typeof msg.value === 'string' && msg.value.length > 0 && storedUserId) {
          void verifyStoredSession(msg.value, storedUserId);
        } else {
          setStatus('signed-out');
        }
      }
    },
    [verifyStoredSession],
  );

  usePluginMessage('storage:value', handleStorageValue);

  const retrySessionRestore = useCallback(async (): Promise<void> => {
    if (token !== null && userId !== null) {
      await verifyStoredSession(token, userId);
    }
  }, [token, userId, verifyStoredSession]);

  // Automatically restore stored session when network connectivity returns.
  useEffect(() => {
    if (status !== 'offline-restoring') {
      return;
    }
    const handleOnline = () => {
      void retrySessionRestore();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [status, retrySessionRestore]);

  const signIn = useCallback((newToken: string, newUserId: string) => {
    verifyVersionRef.current += 1;
    setToken(newToken);
    setUserId(newUserId);
    setSessionNotice(null);
    setStatus('signed-in');
    sendToMain({ type: 'storage:set', key: CURRENT_USER_KEY, value: newUserId });
    sendToMain({ type: 'storage:set', key: tokenStorageKey(newUserId), value: newToken });
  }, []);

  const signOut = useCallback(
    async (options?: { revokeOnServer?: boolean; notice?: string | null }): Promise<void> => {
      verifyVersionRef.current += 1;
      const shouldRevoke = options?.revokeOnServer ?? true;
      try {
        if (shouldRevoke && token !== null) {
          await apiPost('/api/v1/auth/logout', {}, token);
        }
      } finally {
        clearLocalCredentials(userId);
        setToken(null);
        setUserId(null);
        setSessionNotice(options?.notice ?? null);
        setStatus('signed-out');
      }
    },
    [token, userId, clearLocalCredentials],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut({ revokeOnServer: false, notice: EXPIRED_SESSION_MESSAGE });
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  return {
    token,
    userId,
    status,
    ready: status !== 'checking',
    isSignedIn: status === 'signed-in' && token !== null,
    sessionNotice,
    clearSessionNotice,
    retrySessionRestore,
    signIn,
    signOut,
  };
}
