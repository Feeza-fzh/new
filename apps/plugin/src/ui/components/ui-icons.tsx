// ui-icons.tsx – minimal monochrome inline SVG icons for plugin UI chrome (UI-1, A-10).

export function ChevronLeftIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M7.5 2.5L4 6L7.5 9.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <circle cx="5.25" cy="5.25" r="3.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 8L10.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function SortIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M4 2.5V9.5M4 9.5L2.25 7.75M4 9.5L5.75 7.75M8 9.5V2.5M8 2.5L6.25 4.25M8 2.5L9.75 4.25"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FilterIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M1.75 3H10.25M3.25 6H8.75M4.75 9H7.25"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.5 6.25L4.75 8.5L9.5 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FolderEmptyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.25 4.5C2.25 3.81 2.81 3.25 3.5 3.25H6.25L7.6 4.75H12.5C13.19 4.75 13.75 5.31 13.75 6V11.5C13.75 12.19 13.19 12.75 12.5 12.75H3.5C2.81 12.75 2.25 12.19 2.25 11.5V4.5Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DocumentEmptyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4 2.25H9.5L12.75 5.5V13.25C12.75 13.53 12.53 13.75 12.25 13.75H4C3.45 13.75 3 13.3 3 12.75V3.25C3 2.7 3.45 2.25 4 2.25Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 8H10.5M5.5 10.5H8.75"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BrandMarkIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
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
  );
}

export function AlertIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, marginTop: '1px' }}
    >
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.35" />
      <path d="M7 4.25V7.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <circle cx="7" cy="9.75" r="0.75" fill="currentColor" />
    </svg>
  );
}

export function ExternalLinkIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M4.5 2.5H9.5V7.5M9.25 2.75L3.25 8.75"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FileDocumentIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M3.5 1.75H8.25L11 4.5V11.75C11 12.03 10.78 12.25 10.5 12.25H3.5C3.22 12.25 3 12.03 3 11.75V2.25C3 1.97 3.22 1.75 3.5 1.75Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M8 1.75V4.75H11" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}
