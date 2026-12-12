'use client';

import type { ReactNode } from 'react';

export function MotivBrandMark({ size = 32 }: { readonly size?: number }) {
  return (
    <span className="auth-brand-mark" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          rx="23.5"
          fill="var(--primitives-primary-color-group-primary-80, #b4b5e4)"
        />
        <path
          d="M31.5 29.5H53.8A2.8 2.8 0 0 1 56.6 32.3V40.2A3.4 3.4 0 0 0 60 43.6H66.2A2.8 2.8 0 0 1 69 46.4V68.6A9.8 9.8 0 0 1 59.2 78.4H31.5A9.8 9.8 0 0 1 21.7 68.6V39.3A9.8 9.8 0 0 1 31.5 29.5Z"
          stroke="var(--primitives-primary-color-group-primary-20, #1b1c4b)"
          strokeWidth="6.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M35.4 45.4H43.6"
          stroke="var(--primitives-primary-color-group-primary-20, #1b1c4b)"
          strokeWidth="6.3"
          strokeLinecap="round"
        />
        <path
          d="M35.6 58.6L43.5 64.8L54.4 53.7"
          stroke="var(--color-roles-primary, #3b3fa8)"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M67.4 28.8L70.4 19.2M75.6 32.0L81.9 25.3M78.9 39.6L86.4 36.8"
          stroke="var(--color-roles-primary, #3b3fa8)"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function MotivLogo({ iconSize = 32 }: { readonly iconSize?: number }) {
  return (
    <div className="auth-brand">
      <MotivBrandMark size={iconSize} />
      <span className="auth-brand-name">Motiv</span>
    </div>
  );
}

export function AuthShell({ children }: { readonly children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-plain">
        <MotivLogo />
        {children}
      </div>
    </main>
  );
}
