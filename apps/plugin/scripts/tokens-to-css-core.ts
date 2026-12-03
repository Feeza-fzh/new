// UI-1, C-04, N-20: Pure design-token parser and CSS custom-property emitter.
// Narrowed strictly with Zod (no `any`). Zero Node/DOM imports so tests and Node CLI share it.
import { z } from 'zod';

const ShadowValueSchema = z.object({
  shadowType: z.enum(['dropShadow', 'innerShadow']).default('dropShadow'),
  offsetX: z.number(),
  offsetY: z.number(),
  radius: z.number(),
  spread: z.number(),
  color: z.string().min(1),
});

const CustomShadowTokenSchema = z.object({
  type: z.literal('custom-shadow'),
  value: ShadowValueSchema,
  description: z.string().nullable().optional(),
});

const DimensionTokenSchema = z.object({
  type: z.literal('dimension'),
  value: z.union([z.string().min(1), z.number()]),
});

const ColorTokenSchema = z.object({
  type: z.literal('color'),
  value: z.string().min(1),
});

const FontFamilyTokenSchema = z.object({
  type: z.literal('fontFamily'),
  value: z.string().min(1),
});

const FontWeightTokenSchema = z.object({
  type: z.literal('fontWeight'),
  value: z.union([z.number(), z.string().min(1)]),
});

const NumberTokenSchema = z.object({
  type: z.literal('number'),
  value: z.number(),
});

const LeafTokenSchema = z.discriminatedUnion('type', [
  CustomShadowTokenSchema,
  DimensionTokenSchema,
  ColorTokenSchema,
  FontFamilyTokenSchema,
  FontWeightTokenSchema,
  NumberTokenSchema,
]);

type LeafToken = z.infer<typeof LeafTokenSchema>;

interface TokenGroup {
  [key: string]: LeafToken | TokenGroup;
}

const TokenNodeSchema: z.ZodType<LeafToken | TokenGroup> = z.lazy(() =>
  z.union([LeafTokenSchema, z.record(z.string(), TokenNodeSchema)]),
);

export const DesignTokensFileSchema = z.record(z.string(), TokenNodeSchema);

type CollectedToken = {
  readonly pathKey: string;
  readonly group: string;
  readonly cssName: string;
  readonly token: LeafToken;
};

const ALIAS_PATTERN = /^\{([^{}]+)\}$/;

/** Convert a token path segment to kebab-case for CSS custom properties. */
function toKebabSegment(segment: string): string {
  return segment
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Build a `--group-...-name` CSS custom property name from path segments. */
export function toCssVariableName(pathSegments: readonly string[]): string {
  const parts = pathSegments.map(toKebabSegment).filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new Error('Cannot derive CSS variable name from an empty token path');
  }
  return `--${parts.join('-')}`;
}

function collectTokens(
  node: TokenGroup,
  pathSegments: readonly string[],
  out: CollectedToken[],
): void {
  for (const [key, child] of Object.entries(node)) {
    const nextPath = [...pathSegments, key];
    const leaf = LeafTokenSchema.safeParse(child);
    if (leaf.success) {
      out.push({
        pathKey: nextPath.join('.'),
        group: nextPath[0] ?? 'tokens',
        cssName: toCssVariableName(nextPath),
        token: leaf.data,
      });
      continue;
    }
    collectTokens(child as TokenGroup, nextPath, out);
  }
}

function formatPx(value: number): string {
  return value === 0 ? '0px' : `${value}px`;
}

function resolveAliasCssVar(
  rawAlias: string,
  byPath: ReadonlyMap<string, CollectedToken>,
  stack: ReadonlySet<string>,
): string {
  const match = ALIAS_PATTERN.exec(rawAlias.trim());
  if (!match?.[1]) {
    return rawAlias;
  }
  const targetKey = match[1];
  if (stack.has(targetKey)) {
    throw new Error(`Circular token alias detected: ${[...stack, targetKey].join(' -> ')}`);
  }
  const target = byPath.get(targetKey);
  if (!target) {
    throw new Error(`Unresolved token alias: {${targetKey}}`);
  }
  // Ensure chained aliases also resolve without cycles before emitting var(--...).
  if (target.token.type === 'color' && ALIAS_PATTERN.test(target.token.value.trim())) {
    const nextStack = new Set(stack);
    nextStack.add(targetKey);
    resolveAliasCssVar(target.token.value, byPath, nextStack);
  }
  return `var(${target.cssName})`;
}

function formatTokenValue(
  entry: CollectedToken,
  byPath: ReadonlyMap<string, CollectedToken>,
): string {
  const { token } = entry;
  switch (token.type) {
    case 'custom-shadow': {
      const { shadowType, offsetX, offsetY, radius, spread, color } = token.value;
      const prefix = shadowType === 'innerShadow' ? 'inset ' : '';
      return `${prefix}${formatPx(offsetX)} ${formatPx(offsetY)} ${formatPx(radius)} ${formatPx(spread)} ${color}`;
    }
    case 'dimension':
      return typeof token.value === 'number' ? formatPx(token.value) : token.value;
    case 'color': {
      const trimmed = token.value.trim();
      if (!ALIAS_PATTERN.test(trimmed)) {
        return trimmed;
      }
      return resolveAliasCssVar(trimmed, byPath, new Set([entry.pathKey]));
    }
    case 'fontFamily':
      return token.value;
    case 'fontWeight':
    case 'number':
      return String(token.value);
  }
}

/**
 * Parse raw JSON tokens (validated via Zod) and format them as CSS custom
 * properties inside a `:root` block.
 */
export function convertTokensToCss(rawInput: unknown): string {
  const parsed = DesignTokensFileSchema.parse(rawInput);
  const collected: CollectedToken[] = [];
  collectTokens(parsed as TokenGroup, [], collected);

  const byPath = new Map<string, CollectedToken>();
  const seenCssNames = new Map<string, string>();
  for (const item of collected) {
    const existingPath = seenCssNames.get(item.cssName);
    if (existingPath !== undefined) {
      throw new Error(
        `CSS variable collision for ${item.cssName}: "${existingPath}" vs "${item.pathKey}"`,
      );
    }
    seenCssNames.set(item.cssName, item.pathKey);
    byPath.set(item.pathKey, item);
  }

  const lines: string[] = [
    '/* Generated from design-tokens.tokens.json via apps/plugin/scripts/tokens-to-css.ts. Do not edit by hand. */',
    ':root {',
  ];

  let currentGroup: string | undefined;
  for (const entry of collected) {
    if (entry.group !== currentGroup) {
      if (currentGroup !== undefined) {
        lines.push('');
      }
      currentGroup = entry.group;
      lines.push(`  /* ${currentGroup} */`);
    }
    lines.push(`  ${entry.cssName}: ${formatTokenValue(entry, byPath)};`);
  }

  lines.push('}', '');
  return lines.join('\n');
}
