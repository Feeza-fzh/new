'use client';

// Shared non-sensitive auth flow state across /sign-in, /sign-up, and password reset (WEB-1, AUTH-4).
// Never stores passwords or tokens — only email input and password-reset resend cooldown timing.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type AuthFlowState = {
  readonly email: string;
  readonly setEmail: (email: string) => void;
  readonly resetSentAt: number | null;
  readonly markResetSent: () => void;
  readonly clearFlow: () => void;
};

const AuthFlowContext = createContext<AuthFlowState | null>(null);

export function AuthFlowProvider({ children }: { readonly children: ReactNode }) {
  const [email, setEmailState] = useState('');
  const [resetSentAt, setResetSentAt] = useState<number | null>(null);

  const setEmail = useCallback((nextEmail: string) => {
    setEmailState(nextEmail);
  }, []);

  const markResetSent = useCallback(() => {
    setResetSentAt(Date.now());
  }, []);

  const clearFlow = useCallback(() => {
    setEmailState('');
    setResetSentAt(null);
  }, []);

  const value = useMemo<AuthFlowState>(
    () => ({ email, setEmail, resetSentAt, markResetSent, clearFlow }),
    [email, setEmail, resetSentAt, markResetSent, clearFlow],
  );

  return <AuthFlowContext.Provider value={value}>{children}</AuthFlowContext.Provider>;
}

export function useAuthFlow(): AuthFlowState {
  const ctx = useContext(AuthFlowContext);
  if (ctx === null) {
    throw new Error('useAuthFlow must be used inside AuthFlowProvider');
  }
  return ctx;
}
