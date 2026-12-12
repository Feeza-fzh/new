'use client';

import { useState } from 'react';

type Props = {
  readonly id: string;
  readonly autoComplete: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly minLength?: number;
  readonly placeholder?: string;
  readonly invalid?: boolean;
  readonly ariaDescribedBy?: string;
};

export function PasswordInput({
  id,
  autoComplete,
  value,
  onChange,
  minLength,
  placeholder,
  invalid = false,
  ariaDescribedBy,
}: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-password-wrap">
      <input
        id={id}
        className={
          invalid
            ? 'auth-input auth-input-password auth-input-error'
            : 'auth-input auth-input-password'
        }
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        minLength={minLength}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="auth-password-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((prev) => !prev)}
      >
        {visible ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3 3L21 21M10.58 10.58A2 2 0 0013.42 13.42M9.88 5.09A9.77 9.77 0 0112 4.88c5 0 9.27 3.11 11 7.5a11.8 11.8 0 01-4.08 5.19M6.61 6.61A11.77 11.77 0 001 12.38c1.73 4.39 6 7.5 11 7.5 1.55 0 3.04-.3 4.39-.84"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M1 12C2.73 7.61 7 4.5 12 4.5s9.27 3.11 11 7.5c-1.73 4.39-6 7.5-11 7.5S2.73 16.39 1 12z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
          </svg>
        )}
      </button>
    </div>
  );
}
