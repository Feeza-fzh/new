import { describe, expect, it } from 'vitest';
import { convertTokensToCss, toCssVariableName } from '../scripts/tokens-to-css-core.ts';

describe('tokens-to-css converter (UI-1, C-04, N-20)', () => {
  it('builds kebab-case CSS custom property names from path segments', () => {
    expect(toCssVariableName(['color roles', 'on primary container'])).toBe(
      '--color-roles-on-primary-container',
    );
    expect(toCssVariableName(['primitives', 'secondary color group', 'secondary10'])).toBe(
      '--primitives-secondary-color-group-secondary10',
    );
  });

  it('converts all supported token types and resolves aliases to var(--...)', () => {
    const sample = {
      effect: {
        'soft shadow': {
          type: 'custom-shadow',
          value: {
            shadowType: 'dropShadow',
            offsetX: 2,
            offsetY: 2,
            radius: 20,
            spread: 0,
            color: '#0000001f',
          },
        },
        'inner glow': {
          type: 'custom-shadow',
          value: {
            shadowType: 'innerShadow',
            offsetX: 0,
            offsetY: 1,
            radius: 4,
            spread: 0,
            color: '#ffffffff',
          },
        },
      },
      'plugin typography': {
        'font family ui': { type: 'fontFamily', value: 'Inter, sans-serif' },
        'font size body': { type: 'dimension', value: '11px' },
        'font weight strong': { type: 'fontWeight', value: 600 },
        'line height body': { type: 'number', value: 1.4 },
      },
      primitives: {
        primary: { type: 'color', value: '#3b3fa8ff' },
      },
      'color roles': {
        primary: { type: 'color', value: '{primitives.primary}' },
      },
      'spacing system': {
        'base spacing': { type: 'dimension', value: 16 },
        'no spacing': { type: 'dimension', value: 0 },
      },
    };

    const css = convertTokensToCss(sample);
    expect(css).toContain(':root {');
    expect(css).toContain('--effect-soft-shadow: 2px 2px 20px 0px #0000001f;');
    expect(css).toContain('--effect-inner-glow: inset 0px 1px 4px 0px #ffffffff;');
    expect(css).toContain('--plugin-typography-font-family-ui: Inter, sans-serif;');
    expect(css).toContain('--plugin-typography-font-size-body: 11px;');
    expect(css).toContain('--plugin-typography-font-weight-strong: 600;');
    expect(css).toContain('--plugin-typography-line-height-body: 1.4;');
    expect(css).toContain('--primitives-primary: #3b3fa8ff;');
    expect(css).toContain('--color-roles-primary: var(--primitives-primary);');
    expect(css).toContain('--spacing-system-base-spacing: 16px;');
    expect(css).toContain('--spacing-system-no-spacing: 0px;');
  });

  it('rejects unresolved aliases, cycles, collisions, and invalid shapes', () => {
    expect(() =>
      convertTokensToCss({
        roles: { a: { type: 'color', value: '{missing.token}' } },
      }),
    ).toThrow(/Unresolved token alias/);

    expect(() =>
      convertTokensToCss({
        roles: {
          a: { type: 'color', value: '{roles.b}' },
          b: { type: 'color', value: '{roles.a}' },
        },
      }),
    ).toThrow(/Circular token alias/);

    expect(() =>
      convertTokensToCss({
        group: {
          'a b': { type: 'number', value: 1 },
          'a-b': { type: 'number', value: 2 },
        },
      }),
    ).toThrow(/collision/i);

    expect(() => convertTokensToCss({ bad: { type: 'unknown', value: 1 } })).toThrow();
  });
});
