import { describe, expect, it } from 'vitest';
import { MainToUiMessage, UiToMainMessage } from '../index.js';

describe('plugin message schemas (A-01, N-20, PRD 7.2)', () => {
  it('A-01, N-20: UiToMainMessage rejects invalid and untyped payloads', () => {
    const invalids = [
      null,
      undefined,
      'hello',
      42,
      {},
      { type: 'create-shapes' },
      { type: 'link:navigate', pageId: '', nodeId: '1:2' },
      { type: 'open:external', url: 'not-a-url' },
      { type: 'open:external', url: 'javascript:alert(1)' },
      { type: 'ui:resize', width: 319 },
      { type: 'ui:resize', width: 561 },
      { type: 'ui:resize', width: 400.5 },
    ];
    for (const invalid of invalids) {
      const result = UiToMainMessage.safeParse(invalid);
      expect(result.success).toBe(false);
    }
  });

  it('PRD 7.2, UI-1: UiToMainMessage accepts valid payloads including ui:resize', () => {
    expect(UiToMainMessage.safeParse({ type: 'selection:subscribe' }).success).toBe(true);
    expect(UiToMainMessage.safeParse({ type: 'frames:list' }).success).toBe(true);
    expect(
      UiToMainMessage.safeParse({ type: 'link:navigate', pageId: '0:1', nodeId: '1:2' }).success,
    ).toBe(true);
    expect(
      UiToMainMessage.safeParse({ type: 'open:external', url: 'https://example.com/device' })
        .success,
    ).toBe(true);
    expect(UiToMainMessage.safeParse({ type: 'ui:resize', width: 320 }).success).toBe(true);
    expect(UiToMainMessage.safeParse({ type: 'ui:resize', width: 560 }).success).toBe(true);
  });

  it('A-01, N-20: MainToUiMessage rejects invalid and untyped payloads', () => {
    const invalids = [
      null,
      undefined,
      [],
      {},
      { type: 'unknown' },
      { type: 'navigate:result' },
      {
        type: 'frames:list',
        frames: [
          { nodeId: '1:1', nodeName: 'Label', nodeType: 'TEXT', pageId: '0:1', pageName: 'P1' },
        ],
      },
      {
        type: 'selection:changed',
        nodes: [
          { nodeId: '1:1', nodeName: 'Group', nodeType: 'GROUP', pageId: '0:1', pageName: 'P1' },
        ],
      },
    ];
    for (const invalid of invalids) {
      const result = MainToUiMessage.safeParse(invalid);
      expect(result.success).toBe(false);
    }
  });

  it('PRD 7.2: MainToUiMessage accepts valid PRD 7.2 payloads', () => {
    expect(MainToUiMessage.safeParse({ type: 'navigate:result', result: 'missing' }).success).toBe(
      true,
    );
    expect(
      MainToUiMessage.safeParse({ type: 'file:info', fileKey: null, fileName: 'Untitled' }).success,
    ).toBe(true);
    expect(
      MainToUiMessage.safeParse({
        type: 'frames:list',
        frames: [
          {
            nodeId: '10:1',
            nodeName: 'Checkout',
            nodeType: 'FRAME',
            pageId: '0:1',
            pageName: 'Flows',
          },
        ],
      }).success,
    ).toBe(true);
  });
});
