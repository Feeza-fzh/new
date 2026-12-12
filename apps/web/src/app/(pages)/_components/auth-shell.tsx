'use client';

import type { ReactNode } from 'react';
import { AuthIllustration } from './auth-illustration';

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
    <main className="auth-split">
      <section className="auth-split-visual" aria-label="Design Decision Log overview">
        <div className="auth-visual-brand">
          <BrandMark />
          <span className="auth-visual-brand-name">Design Decision Log</span>
        </div>
        <div className="auth-visual-center">
          <AuthIllustration />
          <p className="auth-visual-caption">
            Document why design choices were made, linked directly to your Figma frames.
          </p>
        </div>
      </section>
      <section className="auth-split-form">
        <div className="auth-plain">
          <div className="auth-mobile-brand">
            <BrandMark />
            <span className="auth-visual-brand-name">Design Decision Log</span>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
