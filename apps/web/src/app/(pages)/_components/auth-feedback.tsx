'use client';

export function AuthAlert({
  kind,
  message,
}: {
  readonly kind: 'error' | 'success';
  readonly message: string;
}) {
  const isError = kind === 'error';
  return (
    <div
      className={isError ? 'auth-alert auth-alert-error' : 'auth-alert auth-alert-success'}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <span className="auth-alert-icon" aria-hidden="true">
        {isError ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 4.75V8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="8" cy="11" r="0.85" fill="currentColor" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.4" />
            <path
              d="M5.5 8.15L7.2 9.85L10.65 6.3"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <span className="auth-alert-text">{message}</span>
    </div>
  );
}

export function PasswordRequirementHint({
  id,
  password,
  showInvalid,
}: {
  readonly id: string;
  readonly password: string;
  readonly showInvalid?: boolean;
}) {
  const met = password.length >= 10;
  let stateClass = 'auth-hint';
  if (met) {
    stateClass = 'auth-hint auth-hint-valid';
  } else if (showInvalid && password.length > 0) {
    stateClass = 'auth-hint auth-hint-invalid';
  }

  return (
    <p id={id} className={stateClass}>
      <span className="auth-hint-icon" aria-hidden="true">
        {met ? (
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
            <path
              d="M3.5 8.2L6.5 11.2L12.5 5.2"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="2.5" fill="currentColor" />
          </svg>
        )}
      </span>
      <span>At least 10 characters</span>
    </p>
  );
}

export function AuthButtonSpinner() {
  return (
    <svg
      className="auth-spinner"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2" />
      <path d="M14 8A6 6 0 0 0 8 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
