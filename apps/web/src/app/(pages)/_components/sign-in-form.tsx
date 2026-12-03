'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { postAuthJson } from './auth-api';
import { resolveSafeNextPath } from './next-path';
import { PasswordInput } from './password-input';
import { AuthIllustration } from './auth-illustration';

type Mode = 'login' | 'forgot' | 'reset';

export function SignInForm({
  nextPath,
  initialResetToken,
}: {
  readonly nextPath?: string;
  readonly initialResetToken?: string;
}) {
  const [mode, setMode] = useState<Mode>(initialResetToken ? 'reset' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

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
    window.location.assign(resolveSafeNextPath(nextPath, '/device'));
  }

  async function handleForgot(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const res = await postAuthJson<{ ok: boolean }>('/api/v1/auth/password/forgot', { email });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setNoticeMsg('If an account exists for that email, a password reset link has been sent.');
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
    setMode('login');
    setNoticeMsg('Password updated. Sign In with your new password.');
  }

  const signUpHref = nextPath
    ? `/sign-up?next=${encodeURIComponent(resolveSafeNextPath(nextPath, '/device'))}`
    : '/sign-up';

  return (
    <main className="auth-split">
      <section className="auth-split-visual">
        <AuthIllustration />
      </section>
      <section className="auth-split-form">
        <div className="auth-plain">
          <h1 className="auth-title auth-title-center">
            {mode === 'login'
              ? 'Sign In'
              : mode === 'forgot'
                ? 'Reset password'
                : 'Set new password'}
          </h1>

          {errorMsg ? <p className="auth-error">{errorMsg}</p> : null}
          {noticeMsg ? <p className="auth-success">{noticeMsg}</p> : null}

          {mode === 'login' ? (
            <form className="auth-form" onSubmit={handleLogin}>
              <div className="auth-field">
                <label className="auth-label" htmlFor="signin-email">
                  Email
                </label>
                <input
                  id="signin-email"
                  className="auth-input"
                  type="email"
                  autoComplete="email"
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
              <button className="auth-btn-primary" type="submit" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send reset link'}
              </button>
            </form>
          ) : null}

          {mode === 'reset' ? (
            <form className="auth-form" onSubmit={handleReset}>
              <div className="auth-field">
                <label className="auth-label" htmlFor="reset-token">
                  Reset token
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
