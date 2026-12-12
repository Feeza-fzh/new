'use client';

import type { ReactNode } from 'react';

function BrandMark() {
  return (
    <span className="auth-brand-mark" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="2" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M5.25 8.1L7.1 9.95L10.9 6.05"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function AuthShell({ children }: { readonly children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-plain">
        <div className="auth-brand">
          <BrandMark />
          <span className="auth-brand-name">Design Decision Log</span>
        </div>
        {children}
      </div>
    </main>
  );
}
