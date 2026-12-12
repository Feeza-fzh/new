'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { postAuthJson } from './auth-api';
import { AuthAlert, AuthButtonSpinner } from './auth-feedback';
import { useAuthFlow } from './auth-flow-context';
import { AuthShell } from './auth-shell';
import { resolveSafeNextPath } from './next-path';
import { PasswordInput } from './password-input';
import {
  ForgotPasswordSentView,
  ForgotPasswordView,
  ResetPasswordView,
} from './password-recovery-views';

type Mode = 'login' | 'forgot' | 'forgot-sent' | 'reset';

const RESEND_COOLDOWN_SECONDS = 60;

function computeRemainingSeconds(sentAt: number | null): number {
  if (sentAt === null) {
    return 0;
  }
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  return Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed);
}

export function SignInForm({
  nextPath,
  initialResetToken,
  justRegistered,
}: {
  readonly nextPath?: string;
  readonly initialResetToken?: string;
  readonly justRegistered?: boolean;
}) {
  const { email, setEmail, resetSentAt, markResetSent, clearFlow } = useAuthFlow();
  const [mode, setMode] = useState<Mode>(initialResetToken ? 'reset' : 'login');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(
    justRegistered ? 'Account created. Sign In with your email and password.' : null,
  );
  const [cooldown, setCooldown] = useState<number>(() => computeRemainingSeconds(resetSentAt));
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  // Autofocus email field ONLY on Sign In mode.
  useEffect(() => {
    if (mode === 'login') {
      emailInputRef.current?.focus();
    }
  }, [mode]);

  useEffect(() => {
    if (resetSentAt === null) {
      setCooldown(0);
      return;
    }
    const update = () => setCooldown(computeRemainingSeconds(resetSentAt));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [resetSentAt]);

  function switchMode(nextMode: Mode): void {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMode(nextMode);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const res = await postAuthJson<{ user: { email: string } }>('/api/v1/auth/login', {
      email,
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    clearFlow();
    window.location.assign(resolveSafeNextPath(nextPath, '/device'));
  }

  async function submitForgotRequest(): Promise<void> {
    setSubmitting(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const res = await postAuthJson<{ ok: boolean }>('/api/v1/auth/password/forgot', { email });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    markResetSent();
    setMode('forgot-sent');
  }

  async function handleForgot(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await submitForgotRequest();
  }

  async function handleReset(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const res = await postAuthJson<{ ok: boolean }>('/api/v1/auth/password/reset', {
      token: resetToken,
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setPassword('');
    setResetToken('');
    setMode('login');
    setNoticeMsg('Password updated. Sign In with your new password.');
  }

  const signUpHref = nextPath
    ? `/sign-up?next=${encodeURIComponent(resolveSafeNextPath(nextPath, '/device'))}`
    : '/sign-up';

  return (
    <AuthShell>
      {mode === 'login' ? (
        <>
          <header className="auth-header">
            <h1 className="auth-title">Sign In</h1>
            <p className="auth-subtitle">
              Sign in to access your private Design Decision Log in Figma.
            </p>
          </header>

          {errorMsg ? <AuthAlert kind="error" message={errorMsg} /> : null}
          {noticeMsg ? <AuthAlert kind="success" message={noticeMsg} /> : null}

          <form className="auth-form" onSubmit={handleLogin}>
            <div className="auth-field">
              <label className="auth-label" htmlFor="signin-email">
                Email
              </label>
              <input
                ref={emailInputRef}
                id="signin-email"
                className={errorMsg ? 'auth-input auth-input-error' : 'auth-input'}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                autoFocus
                required
                aria-invalid={errorMsg ? true : undefined}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="signin-password">
                Password
              </label>
              <PasswordInput
                id="signin-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                invalid={errorMsg !== null}
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  if (errorMsg) setErrorMsg(null);
                }}
              />
              <div className="auth-field-action">
                <button className="auth-link" type="button" onClick={() => switchMode('forgot')}>
                  Forgot Password?
                </button>
              </div>
            </div>

            <button className="auth-btn-primary" type="submit" disabled={submitting}>
              {submitting ? <AuthButtonSpinner /> : null}
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          <p className="auth-footer-text">
            Don&apos;t have an account?{' '}
            <Link className="auth-link" href={signUpHref}>
              Sign Up
            </Link>
          </p>
        </>
      ) : null}

      {mode === 'forgot' ? (
        <ForgotPasswordView
          email={email}
          onEmailChange={(val) => {
            setEmail(val);
            if (errorMsg) setErrorMsg(null);
          }}
          submitting={submitting}
          errorMsg={errorMsg}
          onSubmit={handleForgot}
          onEnterCode={() => switchMode('reset')}
          onBackToSignIn={() => switchMode('login')}
        />
      ) : null}

      {mode === 'forgot-sent' ? (
        <ForgotPasswordSentView
          email={email}
          submitting={submitting}
          cooldown={cooldown}
          errorMsg={errorMsg}
          onResend={() => void submitForgotRequest()}
          onEnterCode={() => switchMode('reset')}
          onChangeEmail={() => switchMode('forgot')}
          onBackToSignIn={() => switchMode('login')}
        />
      ) : null}

      {mode === 'reset' ? (
        <ResetPasswordView
          resetToken={resetToken}
          onResetTokenChange={(val) => {
            setResetToken(val);
            if (errorMsg) setErrorMsg(null);
          }}
          password={password}
          onPasswordChange={(val) => {
            setPassword(val);
            if (errorMsg) setErrorMsg(null);
          }}
          submitting={submitting}
          errorMsg={errorMsg}
          onSubmit={handleReset}
          onRequestNewLink={() => switchMode('forgot')}
          onBackToSignIn={() => switchMode('login')}
        />
      ) : null}
    </AuthShell>
  );
}
