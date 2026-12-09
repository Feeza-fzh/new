// error-banner.tsx – inline error message styled strictly with design tokens.
// N-22: never render a stack trace.

import { AlertIcon } from './ui-icons.js';

type Props = { message: string };

export function ErrorBanner({ message }: Props) {
  return (
    <div role="alert" className="plugin-error-banner">
      <AlertIcon />
      <span>{message}</span>
    </div>
  );
}
