'use client';

import type { FormEvent } from 'react';
import { AuthAlert, AuthButtonSpinner, PasswordRequirementHint } from './auth-feedback';
import { PasswordInput } from './password-input';

export function ForgotPasswordView({
  email,
  onEmailChange,
  submitting,
  errorMsg,
  onSubmit,
  onEnterCode,
  onBackToSignIn,
}: {
  readonly email: string;
  readonly onEmailChange: (value: string) => void;
  readonly submitting: boolean;
  readonly errorMsg: string | null;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly onEnterCode: () => void;
  readonly onBackToSignIn: () => void;
}) {
  return (
    <>
      <header className="auth-header">
        <h1 className="auth-title">Reset password</h1>
        <p className="auth-subtitle">
          Enter the email linked to your account and we&apos;ll send you reset instructions.
        </p>
      </header>

      {errorMsg ? <AuthAlert kind="error" message={errorMsg} /> : null}

      <form className="auth-form" onSubmit={onSubmit} noValidate={false}>
        <div className="auth-field">
          <label className="auth-label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
            className={errorMsg ? 'auth-input auth-input-error' : 'auth-input'}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            aria-invalid={errorMsg ? true : undefined}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
          />
        </div>

        <button className="auth-btn-primary" type="submit" disabled={submitting}>
          {submitting ? <AuthButtonSpinner /> : null}
          <span>{submitting ? 'Sending reset link...' : 'Send reset link'}</span>
        </button>
      </form>

      <div className="auth-footer-stack">
        <button className="auth-link" type="button" onClick={onEnterCode}>
          Already have a reset code? Enter it
        </button>
        <button className="auth-link-muted" type="button" onClick={onBackToSignIn}>
          Back to Sign In
        </button>
      </div>
    </>
  );
}

export function ForgotPasswordSentView({
  email,
  submitting,
  cooldown,
  errorMsg,
  onResend,
  onEnterCode,
  onChangeEmail,
  onBackToSignIn,
}: {
  readonly email: string;
  readonly submitting: boolean;
  readonly cooldown: number;
  readonly errorMsg: string | null;
  readonly onResend: () => void;
  readonly onEnterCode: () => void;
  readonly onChangeEmail: () => void;
  readonly onBackToSignIn: () => void;
}) {
  let resendLabel = 'Resend reset link';
  if (submitting) {
    resendLabel = 'Sending...';
  } else if (cooldown > 0) {
    resendLabel = `Resend reset link (${cooldown}s)`;
  }

  return (
    <>
      <div className="auth-confirmation-icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect
            x="3"
            y="5"
            width="18"
            height="14"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M4.5 7L12 12.5L19.5 7"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <header className="auth-header">
        <h1 className="auth-title">Check your email</h1>
        <p className="auth-subtitle">
          If an account exists for <strong className="auth-emphasis">{email}</strong>, we&apos;ve
          sent password reset instructions. Check your inbox and spam folder.
        </p>
      </header>

      {errorMsg ? <AuthAlert kind="error" message={errorMsg} /> : null}

      <div className="auth-form">
        <button className="auth-btn-primary" type="button" onClick={onEnterCode}>
          Enter reset code
        </button>
        <button
          className="auth-btn-secondary"
          type="button"
          disabled={submitting || cooldown > 0}
          onClick={onResend}
        >
          {submitting ? <AuthButtonSpinner /> : null}
          <span>{resendLabel}</span>
        </button>
      </div>

      <div className="auth-footer-stack">
        <button className="auth-link" type="button" onClick={onChangeEmail}>
          Try a different email
        </button>
        <button className="auth-link-muted" type="button" onClick={onBackToSignIn}>
          Back to Sign In
        </button>
      </div>
    </>
  );
}

export function ResetPasswordView({
  resetToken,
  onResetTokenChange,
  password,
  onPasswordChange,
  submitting,
  errorMsg,
  onSubmit,
  onRequestNewLink,
  onBackToSignIn,
}: {
  readonly resetToken: string;
  readonly onResetTokenChange: (value: string) => void;
  readonly password: string;
  readonly onPasswordChange: (value: string) => void;
  readonly submitting: boolean;
  readonly errorMsg: string | null;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly onRequestNewLink: () => void;
  readonly onBackToSignIn: () => void;
}) {
  return (
    <>
      <header className="auth-header">
        <h1 className="auth-title">Set new password</h1>
        <p className="auth-subtitle">
          Paste the reset code from your email and choose a new password.
        </p>
      </header>

      {errorMsg ? <AuthAlert kind="error" message={errorMsg} /> : null}

      <form className="auth-form" onSubmit={onSubmit}>
        <div className="auth-field">
          <label className="auth-label" htmlFor="reset-token">
            Reset code
          </label>
          <input
            id="reset-token"
            className="auth-input auth-input-mono"
            type="text"
            placeholder="Paste code from your email"
            required
            value={resetToken}
            onChange={(e) => onResetTokenChange(e.target.value)}
          />
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="reset-password">
            New password
          </label>
          <PasswordInput
            id="reset-password"
            autoComplete="new-password"
            placeholder="Choose a new password"
            minLength={10}
            ariaDescribedBy="reset-password-hint"
            value={password}
            onChange={onPasswordChange}
          />
          <PasswordRequirementHint
            id="reset-password-hint"
            password={password}
            showInvalid={errorMsg !== null}
          />
        </div>

        <button className="auth-btn-primary" type="submit" disabled={submitting}>
          {submitting ? <AuthButtonSpinner /> : null}
          <span>{submitting ? 'Updating password...' : 'Update password'}</span>
        </button>
      </form>

      <div className="auth-footer-stack">
        <button className="auth-link" type="button" onClick={onRequestNewLink}>
          Need a new code? Resend reset link
        </button>
        <button className="auth-link-muted" type="button" onClick={onBackToSignIn}>
          Back to Sign In
        </button>
      </div>
    </>
  );
}
