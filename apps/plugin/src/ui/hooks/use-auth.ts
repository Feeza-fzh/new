// use-auth.ts – manage Bearer token persistence through main-thread clientStorage.
// AUTH-3, N-13, N-15, A-02: sign out revokes on server and deletes local token and all drafts.

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiPost, setUnauthorizedHandler } from '../api/client.js';
import { sendToMain } from '../plugin-bridge.js';
import { usePluginMessage } from './use-plugin-message.js';

type AuthState = {
  token: string | null;
  userId: string | null;
  ready: boolean;
  isSignedIn: boolean;
  signIn: (token: string, userId: string) => void;
  signOut: (options?: { revokeOnServer?: boolean }) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const CURRENT_USER_KEY = 'ddl:currentUserId';
const tokenStorageKey = (userId: string) => `token:${userId}`;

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
  const [ready, setReady] = useState(false);

  useEffect(() => {
    sendToMain({ type: 'storage:get', key: CURRENT_USER_KEY });
  }, []);

  const handleStorageValue = useCallback(
    (msg: { type: 'storage:value'; key: string; value: unknown }) => {
      if (msg.key === CURRENT_USER_KEY) {
        if (typeof msg.value === 'string' && msg.value.length > 0) {
          setUserId(msg.value);
          sendToMain({ type: 'storage:get', key: tokenStorageKey(msg.value) });
        } else {
          setReady(true);
        }
        return;
      }

      if (msg.key.startsWith('token:')) {
        if (typeof msg.value === 'string' && msg.value.length > 0) {
          setToken(msg.value);
        }
        setReady(true);
      }
    },
    [],
  );

  usePluginMessage('storage:value', handleStorageValue);

  const signIn = useCallback((newToken: string, newUserId: string) => {
    setToken(newToken);
    setUserId(newUserId);
    setReady(true);
    sendToMain({ type: 'storage:set', key: CURRENT_USER_KEY, value: newUserId });
    sendToMain({ type: 'storage:set', key: tokenStorageKey(newUserId), value: newToken });
  }, []);

  const signOut = useCallback(
    async (options?: { revokeOnServer?: boolean }): Promise<void> => {
      const shouldRevoke = options?.revokeOnServer ?? true;
      try {
        if (shouldRevoke && token !== null) {
          await apiPost('/api/v1/auth/logout', {}, token);
        }
      } finally {
        if (userId !== null) {
          // N-15, AUTH-3: setting token:{userId} to null clears token and all draft:{userId}:* keys.
          sendToMain({ type: 'storage:set', key: tokenStorageKey(userId), value: null });
        }
        sendToMain({ type: 'storage:set', key: CURRENT_USER_KEY, value: null });
        setToken(null);
        setUserId(null);
        setReady(true);
      }
    },
    [token, userId],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut({ revokeOnServer: false });
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  return { token, userId, ready, isSignedIn: token !== null, signIn, signOut };
}
