type BoxTuple = readonly [
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  fill: string,
  stroke?: string,
  strokeWidth?: number,
  dash?: string,
  opacity?: number,
];

const C = {
  white: 'var(--primitives-neutral-color-group-neutral-100)',
  n70: 'var(--primitives-neutral-color-group-neutral-70)',
  n80: 'var(--primitives-neutral-color-group-neutral-80)',
  p70: 'var(--primitives-primary-color-group-primary-70)',
  p80: 'var(--primitives-primary-color-group-primary-80)',
  p90: 'var(--primitives-primary-color-group-primary-90)',
  p95: 'var(--primitives-primary-color-group-primary-95)',
  s70: 'var(--primitives-secondary-color-group-secondary-70)',
  s90: 'var(--primitives-secondary-color-group-secondary-90)',
  t70: 'var(--primitives-tertiary-color-group-tertiary-70)',
  t80: 'var(--primitives-tertiary-color-group-tertiary-80)',
  t90: 'var(--primitives-tertiary-color-group-tertiary-90)',
  primary: 'var(--color-roles-primary)',
  onPrimary: 'var(--color-roles-on-primary)',
  primaryBox: 'var(--color-roles-primary-container)',
  onPrimaryBox: 'var(--color-roles-on-primary-container)',
  secondary: 'var(--color-roles-secondary)',
  secondaryBox: 'var(--color-roles-secondary-container)',
  onSecondaryBox: 'var(--color-roles-on-secondary-container)',
  tertiary: 'var(--color-roles-tertiary)',
  tertiaryBox: 'var(--color-roles-tertiary-container)',
  onTertiaryBox: 'var(--color-roles-on-tertiary-container)',
  success: 'var(--color-roles-success)',
  onSuccess: 'var(--color-roles-on-success)',
  successBox: 'var(--color-roles-success-container)',
  onSurface: 'var(--color-roles-on-surface)',
  surfaceLow: 'var(--color-roles-surface-container-low)',
  outlineVar: 'var(--color-roles-outline-variant)',
} as const;

const FRAME_HANDLES: readonly (readonly [number, number])[] = [
  [44, 74],
  [258, 74],
  [44, 322],
  [258, 322],
];

const FRAME_BOXES: readonly BoxTuple[] = [
  [58, 88, 214, 248, 12, C.p80, undefined, undefined, undefined, 0.35],
  [48, 78, 214, 248, 10, C.white, C.primary, 2],
  [48, 52, 84, 20, 4, C.primary],
  [58, 60, 44, 4, 2, C.onPrimary, undefined, undefined, undefined, 0.95],
  [64, 96, 182, 22, 5, C.surfaceLow],
  [88, 104, 54, 6, 3, C.n80],
  [206, 103, 30, 8, 4, C.primaryBox],
  [64, 130, 182, 72, 6, C.p95, C.p80, 1.5],
  [78, 144, 92, 8, 4, C.primary],
  [78, 160, 142, 6, 3, C.p70],
  [78, 174, 70, 16, 4, C.primary],
  [64, 214, 86, 54, 6, C.secondaryBox],
  [74, 226, 44, 6, 3, C.secondary],
  [74, 240, 62, 5, 2.5, C.s70],
  [160, 214, 86, 54, 6, C.tertiaryBox, C.tertiary, 1.5, '4 3'],
  [170, 226, 46, 6, 3, C.tertiary],
  [170, 240, 60, 5, 2.5, C.t70],
  [64, 280, 182, 30, 6, C.surfaceLow],
  [76, 292, 88, 6, 3, C.n70],
  [196, 288, 38, 14, 4, C.successBox],
];

const CARD_BOXES: readonly BoxTuple[] = [
  [302, 56, 182, 132, 12, C.p80, undefined, undefined, undefined, 0.3],
  [294, 48, 182, 132, 10, C.white, C.outlineVar, 1.5],
  [310, 64, 74, 22, 11, C.successBox],
  [336, 72, 38, 6, 3, C.success],
  [426, 72, 34, 6, 3, C.n80],
  [310, 98, 142, 8, 4, C.onSurface],
  [310, 114, 150, 6, 3, C.n70],
  [310, 126, 116, 6, 3, C.n80],
  [310, 146, 92, 20, 5, C.primaryBox],
  [318, 152, 8, 8, 2, C.primary],
  [332, 153, 60, 6, 3, C.onPrimaryBox],
  [312, 214, 172, 112, 12, C.t80, undefined, undefined, undefined, 0.3],
  [304, 206, 172, 112, 10, C.white, C.outlineVar, 1.5],
  [320, 222, 74, 20, 10, C.tertiaryBox],
  [340, 229, 44, 6, 3, C.onTertiaryBox],
  [434, 224, 26, 16, 8, C.secondaryBox],
  [441, 230, 12, 4, 2, C.onSecondaryBox],
  [320, 254, 126, 8, 4, C.onSurface],
  [320, 270, 138, 6, 3, C.n70],
  [320, 286, 64, 16, 4, C.secondaryBox],
  [392, 286, 54, 16, 4, C.surfaceLow],
];

function renderBoxes(boxes: readonly BoxTuple[], prefix: string) {
  return boxes.map(([x, y, w, h, rx, fill, stroke, strokeWidth, dash, opacity], i) => (
    <rect
      key={`${prefix}-${i}`}
      x={x}
      y={y}
      width={w}
      height={h}
      rx={rx}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeDasharray={dash}
      opacity={opacity}
    />
  ));
}

function BackdropLayer() {
  return (
    <g>
      <defs>
        <pattern id="ddl-canvas-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.25" fill={C.p80} />
        </pattern>
      </defs>
      <rect
        x="20"
        y="20"
        width="480"
        height="420"
        rx="24"
        fill="url(#ddl-canvas-dots)"
        opacity="0.55"
      />
      <circle cx="118" cy="108" r="76" fill={C.p90} opacity="0.7" />
      <circle cx="412" cy="332" r="84" fill={C.t90} opacity="0.65" />
      <circle cx="388" cy="96" r="52" fill={C.s90} opacity="0.75" />
    </g>
  );
}

function ConnectorLayer() {
  return (
    <g>
      <path
        d="M246 164 C 276 164, 268 112, 294 112"
        fill="none"
        stroke={C.primary}
        strokeWidth="2"
        strokeDasharray="5 4"
      />
      <circle cx="246" cy="164" r="5" fill={C.white} stroke={C.primary} strokeWidth="2" />
      <circle cx="294" cy="112" r="4" fill={C.primary} />
      <path
        d="M246 242 C 274 242, 274 268, 304 268"
        fill="none"
        stroke={C.tertiary}
        strokeWidth="2"
        strokeDasharray="5 4"
      />
      <circle cx="246" cy="242" r="5" fill={C.white} stroke={C.tertiary} strokeWidth="2" />
      <circle cx="304" cy="268" r="4" fill={C.tertiary} />
      <path
        d="M214 252 L220 274 L225 266 L234 265 Z"
        fill={C.primary}
        stroke={C.white}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </g>
  );
}

function RevisionTimelineLayer() {
  return (
    <g>
      <rect
        x="96"
        y="366"
        width="328"
        height="52"
        rx="26"
        fill={C.white}
        stroke={C.outlineVar}
        strokeWidth="1.5"
      />
      <line
        x1="142"
        y1="392"
        x2="378"
        y2="392"
        stroke={C.p80}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="142" cy="392" r="11" fill={C.primaryBox} />
      <circle cx="142" cy="392" r="5" fill={C.primary} />
      <circle cx="260" cy="392" r="11" fill={C.tertiaryBox} />
      <circle cx="260" cy="392" r="5" fill={C.tertiary} />
      <circle cx="378" cy="392" r="12" fill={C.success} />
      <path
        d="M373 392 L377 396 L384 388"
        fill="none"
        stroke={C.onSuccess}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function AuthIllustration() {
  return (
    <svg
      className="auth-illustration"
      viewBox="0 0 520 460"
      fill="none"
      role="img"
      aria-label="Design Decision Log illustration showing Figma frames linked to versioned design decisions"
    >
      <BackdropLayer />
      <g>
        {renderBoxes(FRAME_BOXES, 'frame')}
        <circle cx="118" cy="62" r="3" fill={C.p80} />
        <circle cx="76" cy="107" r="4" fill={C.primary} />
        {FRAME_HANDLES.map(([x, y], i) => (
          <rect
            key={`handle-${i}`}
            x={x}
            y={y}
            width="8"
            height="8"
            rx="1.5"
            fill={C.white}
            stroke={C.primary}
            strokeWidth="2"
          />
        ))}
      </g>
      <ConnectorLayer />
      <g>
        {renderBoxes(CARD_BOXES, 'card')}
        <path
          d="M319 75 L323 79 L330 71"
          fill="none"
          stroke={C.success}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="331" cy="232" r="4" fill={C.tertiary} />
      </g>
      <RevisionTimelineLayer />
    </svg>
  );
}
