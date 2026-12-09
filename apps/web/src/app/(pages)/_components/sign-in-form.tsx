'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { postAuthJson } from './auth-api';
import { useAuthFlow } from './auth-flow-context';
import { AuthIllustration } from './auth-illustration';
import { resolveSafeNextPath } from './next-path';
import { PasswordInput } from './password-input';

type Mode = 'login' | 'forgot' | 'reset';

const RESEND_COOLDOWN_SECONDS = 60;

function computeRemainingSeconds(sentAt: number | null): number {
  if (sentAt === null) {
    return 0;
  }
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  return Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed);
}

function getHeading(mode: Mode): string {
  if (mode === 'forgot') {
    return 'Reset password';
  }
  if (mode === 'reset') {
    return 'Set new password';
  }
  return 'Sign In';
}

function getForgotSubmitLabel(options: {
  submitting: boolean;
  hasSent: boolean;
  cooldown: number;
}): string {
  if (options.submitting) {
    return 'Sending...';
  }
  if (!options.hasSent) {
    return 'Send reset link';
  }
  if (options.cooldown > 0) {
    return `Resend reset link (${options.cooldown}s)`;
  }
  return 'Resend reset link';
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
    setNoticeMsg('If an account exists for that email, a password reset link has been sent.');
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

  const heading = getHeading(mode);
  const forgotSubmitLabel = getForgotSubmitLabel({
    submitting,
    hasSent: resetSentAt !== null,
    cooldown,
  });

  return (
    <main className="auth-split">
      <section className="auth-split-visual">
        <AuthIllustration />
      </section>
      <section className="auth-split-form">
        <div className="auth-plain">
          <h1 className="auth-title auth-title-center">{heading}</h1>

          {errorMsg ? <p className="auth-error">{errorMsg}</p> : null}
          {noticeMsg ? <p className="auth-success">{noticeMsg}</p> : null}

          {mode === 'login' ? (
            <form className="auth-form" onSubmit={handleLogin}>
              <div className="auth-field">
                <label className="auth-label" htmlFor="signin-email">
                  Email
                </label>
                <input
                  ref={emailInputRef}
                  id="signin-email"
                  className="auth-input"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="auth-field">
                <label className="auth-label" htmlFor="signin-password">
                  Password
                </label>
                <PasswordInput
                  id="signin-password"
                  autoComplete="current-password"
                  value={password}
                  onChange={setPassword}
                />
                <div className="auth-field-action">
                  <button
                    className="auth-link"
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setNoticeMsg(null);
                      setMode('forgot');
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>
              <button className="auth-btn-primary" type="submit" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : null}

          {mode === 'forgot' ? (
            <form className="auth-form" onSubmit={handleForgot}>
              <div className="auth-field">
                <label className="auth-label" htmlFor="forgot-email">
                  Email
                </label>
                <input
                  id="forgot-email"
                  className="auth-input"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button
                className="auth-btn-primary"
                type="submit"
                disabled={submitting || cooldown > 0}
              >
                {forgotSubmitLabel}
              </button>
              <div className="auth-links auth-links-center">
                <button
                  className="auth-link"
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setNoticeMsg(null);
                    setMode('reset');
                  }}
                >
                  Have a reset code? Enter it here
                </button>
              </div>
            </form>
          ) : null}

          {mode === 'reset' ? (
            <form className="auth-form" onSubmit={handleReset}>
              <div className="auth-field">
                <label className="auth-label" htmlFor="reset-token">
                  Reset code
                </label>
                <input
                  id="reset-token"
                  className="auth-input"
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                />
              </div>
              <div className="auth-field">
                <label className="auth-label" htmlFor="reset-password">
                  New password
                </label>
                <PasswordInput
                  id="reset-password"
                  autoComplete="new-password"
                  minLength={10}
                  value={password}
                  onChange={setPassword}
                />
              </div>
              <button className="auth-btn-primary" type="submit" disabled={submitting}>
                {submitting ? 'Updating...' : 'Set new password'}
              </button>
              <div className="auth-links auth-links-center">
                <button
                  className="auth-link"
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setNoticeMsg(null);
                    setMode('forgot');
                  }}
                >
                  Resend reset link
                </button>
              </div>
            </form>
          ) : null}

          <div className="auth-links auth-links-center">
            {mode === 'login' ? (
              <span>
                Don&apos;t have an account?{' '}
                <Link className="auth-link" href={signUpHref}>
                  Sign Up
                </Link>
              </span>
            ) : (
              <button
                className="auth-link"
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setNoticeMsg(null);
                  setMode('login');
                }}
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
