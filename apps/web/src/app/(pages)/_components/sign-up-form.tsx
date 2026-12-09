'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postAuthJson } from './auth-api';
import { useAuthFlow } from './auth-flow-context';
import { AuthIllustration } from './auth-illustration';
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
    <main className="auth-split">
      <section className="auth-split-visual">
        <AuthIllustration />
      </section>
      <section className="auth-split-form">
        <div className="auth-plain">
          <h1 className="auth-title auth-title-center">Create account</h1>
          <form className="auth-form" onSubmit={handleSubmit}>
            {formError ? <p className="auth-error">{formError}</p> : null}
            <div className="auth-field">
              <label className="auth-label" htmlFor="signup-email">
                Email
              </label>
              <input
                id="signup-email"
                className="auth-input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {fields['email'] ? <span className="auth-field-error">{fields['email']}</span> : null}
            </div>
            <div className="auth-field">
              <label className="auth-label" htmlFor="signup-password">
                Password
              </label>
              <PasswordInput
                id="signup-password"
                autoComplete="new-password"
                minLength={10}
                value={password}
                onChange={setPassword}
              />
              {fields['password'] ? (
                <span className="auth-field-error">{fields['password']}</span>
              ) : null}
            </div>
            <button className="auth-btn-primary" type="submit" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>
          <div className="auth-links auth-links-center">
            <Link className="auth-link" href={signInHref}>
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
