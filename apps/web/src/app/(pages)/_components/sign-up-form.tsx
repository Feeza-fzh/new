'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postAuthJson } from './auth-api';
import { AuthAlert, AuthButtonSpinner, PasswordRequirementHint } from './auth-feedback';
import { useAuthFlow } from './auth-flow-context';
import { AuthShell } from './auth-shell';
import { resolveSafeNextPath } from './next-path';
import { PasswordInput } from './password-input';

export function SignUpForm({ nextPath }: { readonly nextPath?: string }) {
  const router = useRouter();
  const { email, setEmail } = useAuthFlow();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const signInHref = nextPath
    ? `/sign-in?next=${encodeURIComponent(resolveSafeNextPath(nextPath, '/device'))}`
    : '/sign-in';

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFields({});

    const result = await postAuthJson<{ user: { email: string } }>('/api/v1/auth/signup', {
      email,
      password,
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }

    // Keep email in shared auth flow state and send user to Sign In before redirecting to plugin.
    setEmail(result.data.user.email);
    const target = nextPath
      ? `/sign-in?registered=1&next=${encodeURIComponent(resolveSafeNextPath(nextPath, '/device'))}`
      : '/sign-in?registered=1';
    router.push(target);
  }

  return (
    <AuthShell>
      <header className="auth-header">
        <h1 className="auth-title">Create account</h1>
        <p className="auth-subtitle">
          Start documenting design decisions linked directly to your Figma frames.
        </p>
      </header>

      {formError ? <AuthAlert kind="error" message={formError} /> : null}

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label className="auth-label" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            className={fields['email'] ? 'auth-input auth-input-error' : 'auth-input'}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            aria-invalid={fields['email'] ? true : undefined}
            aria-describedby={fields['email'] ? 'signup-email-error' : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fields['email']) {
                setFields((prev) => {
                  const next = { ...prev };
                  delete next['email'];
                  return next;
                });
              }
            }}
          />
          {fields['email'] ? (
            <span id="signup-email-error" className="auth-field-error">
              {fields['email']}
            </span>
          ) : null}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="signup-password">
            Password
          </label>
          <PasswordInput
            id="signup-password"
            autoComplete="new-password"
            placeholder="Create a password"
            minLength={10}
            invalid={Boolean(fields['password'])}
            ariaDescribedBy={
              fields['password']
                ? 'signup-password-error signup-password-hint'
                : 'signup-password-hint'
            }
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (fields['password']) {
                setFields((prev) => {
                  const next = { ...prev };
                  delete next['password'];
                  return next;
                });
              }
            }}
          />
          <PasswordRequirementHint
            id="signup-password-hint"
            password={password}
            showInvalid={Boolean(fields['password'])}
          />
          {fields['password'] ? (
            <span id="signup-password-error" className="auth-field-error">
              {fields['password']}
            </span>
          ) : null}
        </div>

        <button className="auth-btn-primary" type="submit" disabled={submitting}>
          {submitting ? <AuthButtonSpinner /> : null}
          <span>{submitting ? 'Creating account...' : 'Create account'}</span>
        </button>
      </form>

      <p className="auth-footer-text">
        Already have an account?{' '}
        <Link className="auth-link" href={signInHref}>
          Sign In
        </Link>
      </p>
    </AuthShell>
  );
}
