import { describe, expect, it } from 'vitest';
import { buildFigmaUrl } from '../figma-url.js';

// N-29: buildFigmaUrl is the single function that constructs Figma URLs.
describe('buildFigmaUrl (N-29)', () => {
  it('builds the correct URL from a file key and node id', () => {
    expect(buildFigmaUrl('abc123', '1:23')).toBe(
      'https://www.figma.com/design/abc123/?node-id=1-23',
    );
  });

  it('replaces colons in node ids with hyphens', () => {
    const url = buildFigmaUrl('xyz', '10:20:30');
    expect(url).toBe('https://www.figma.com/design/xyz/?node-id=10-20-30');
    expect(new URL(url).searchParams.get('node-id')).toBe('10-20-30');
  });

  it('handles node ids that have no colon', () => {
    expect(buildFigmaUrl('key', 'I1234')).toBe('https://www.figma.com/design/key/?node-id=I1234');
  });
});
