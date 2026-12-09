// spinner.tsx – token-only loading status indicator with crisp inline SVG spinner.

type Props = { label?: string };

export function Spinner({ label = 'Loading...' }: Props) {
  return (
    <p role="status" aria-live="polite" className="plugin-subtitle plugin-spinner">
      <svg
        className="plugin-spinner-svg"
        width="14"
        height="14"
        viewBox="0 0 14 14"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="7"
          cy="7"
          r="5.25"
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="1.75"
        />
        <path
          d="M12.25 7A5.25 5.25 0 0 0 7 1.75"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
      <span>{label}</span>
    </p>
  );
}
