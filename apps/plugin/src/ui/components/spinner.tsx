// spinner.tsx – token-only loading status indicator (no hardcoded motion or dimensions).

type Props = { label?: string };

export function Spinner({ label = 'Loading...' }: Props) {
  return (
    <p role="status" aria-live="polite" className="plugin-subtitle">
      {label}
    </p>
  );
}
