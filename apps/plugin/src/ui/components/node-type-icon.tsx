// node-type-icon.tsx – inline SVG icon per Figma node type (FIG-3, A-10: no remote icons).

export function NodeTypeIcon({ nodeType }: { nodeType: string }) {
  if (nodeType === 'FRAME' || nodeType === 'SECTION') {
    return (
      <svg width="1em" height="1em" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M3.5 1V11M8.5 1V11M1 3.5H11M1 8.5H11" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }
  if (nodeType === 'COMPONENT' || nodeType === 'COMPONENT_SET') {
    return (
      <svg width="1em" height="1em" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path
          d="M6 1L8 3L6 5L4 3L6 1ZM6 7L8 9L6 11L4 9L6 7ZM1 6L3 4L5 6L3 8L1 6ZM7 6L9 4L11 6L9 8L7 6Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (nodeType === 'INSTANCE') {
    return (
      <svg width="1em" height="1em" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M6 1.5L10.5 6L6 10.5L1.5 6L6 1.5Z" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg width="1em" height="1em" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="8" height="8" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
