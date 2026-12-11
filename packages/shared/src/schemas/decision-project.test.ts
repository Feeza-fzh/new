import { describe, expect, it } from 'vitest';
import {
  DecisionCreate,
  DecisionListQuery,
  DecisionUpdate,
  EvidenceLink,
  ProjectCreate,
  ProjectListQuery,
  SupersedeInput,
} from '../index.js';

describe('shared project and decision Zod schemas (N-24, N-25, N-30)', () => {
  it('N-30: validates project name and decision title limits', () => {
    expect(ProjectCreate.safeParse({ name: '   ' }).success).toBe(false);
    expect(ProjectCreate.safeParse({ name: 'a'.repeat(81) }).success).toBe(false);
    expect(ProjectCreate.parse({ name: 'Checkout Redesign' }).type).toBe('OTHER');

    const sampleFrame = {
      fileKey: 'file-1',
      pageId: '0:1',
      nodeId: '10:1',
      nodeName: 'Checkout Form',
      nodeType: 'FRAME' as const,
    };
    expect(DecisionCreate.safeParse({ title: '', links: [sampleFrame] }).success).toBe(false);
    expect(DecisionCreate.safeParse({ title: 'x'.repeat(121), links: [sampleFrame] }).success).toBe(
      false,
    );
    // Every new decision must link to >= 1 valid frame (no unassigned / file-level decisions).
    expect(DecisionCreate.safeParse({ title: 'No frame' }).success).toBe(false);
    expect(DecisionCreate.safeParse({ title: 'Empty links', links: [] }).success).toBe(false);
    expect(
      DecisionCreate.safeParse({
        title: 'Invalid node type',
        links: [{ ...sampleFrame, nodeType: 'TEXT' }],
      }).success,
    ).toBe(false);

    const minimal = DecisionCreate.parse({
      title: 'Use single column form',
      links: [sampleFrame],
    });
    expect(minimal.status).toBe('PROPOSED');
    expect(minimal.links).toStrictEqual([sampleFrame]);
    expect(minimal.evidenceLinks).toStrictEqual([]);
    for (const validType of ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'SECTION'] as const) {
      expect(
        DecisionCreate.safeParse({
          title: `Valid ${validType}`,
          links: [{ ...sampleFrame, nodeType: validType }],
        }).success,
      ).toBe(true);
    }
  });

  it('N-30: enforces http/https only on EvidenceLink and max 10 items', () => {
    expect(EvidenceLink.safeParse({ url: 'javascript:alert(1)' }).success).toBe(false);
    expect(
      EvidenceLink.safeParse({ url: 'https://example.com/study', label: 'US-1' }).success,
    ).toBe(true);

    const eleven = Array.from({ length: 11 }, (_, i) => ({ url: `https://example.com/${i}` }));
    expect(
      DecisionCreate.safeParse({
        title: 'T',
        evidenceLinks: eleven,
        links: [
          {
            fileKey: 'file-1',
            pageId: '0:1',
            nodeId: '1:1',
            nodeName: 'Frame',
            nodeType: 'FRAME',
          },
        ],
      }).success,
    ).toBe(false);
  });

  it('N-24, N-25: DecisionUpdate omits links/replacedByDecisionId and does not inject defaults on omitted keys', () => {
    const partialOnly = DecisionUpdate.parse({ title: 'Only title' });
    expect(partialOnly.status).toBeUndefined();
    expect(partialOnly.evidenceLinks).toBeUndefined();

    // statusReason < 5 passes Zod (service checks N-24).
    const parsed = DecisionUpdate.parse({ status: 'REVISITED', statusReason: 'ok' });
    expect(parsed.statusReason).toBe('ok');
    expect('links' in parsed).toBe(false);
    expect('replacedByDecisionId' in parsed).toBe(false);

    const stripped = DecisionUpdate.parse({
      title: 'Updated',
      links: [{ fileKey: 'f', pageId: 'p', nodeId: 'n', nodeName: 'x', nodeType: 'FRAME' }],
      replacedByDecisionId: 'other',
    } as Record<string, unknown>);
    expect('links' in stripped).toBe(false);
    expect('replacedByDecisionId' in stripped).toBe(false);
  });

  it('parses DecisionListQuery defaults, scope/nodeId filters, ProjectListQuery, and SupersedeInput', () => {
    const query = DecisionListQuery.parse({});
    expect(query.order).toBe('desc');
    expect(query.limit).toBe(25);
    expect(query.scope).toBe('all');
    expect(query.nodeId).toBeUndefined();

    const frameQuery = DecisionListQuery.parse({ scope: 'frame', nodeId: '10:20' });
    expect(frameQuery.scope).toBe('frame');
    expect(frameQuery.nodeId).toBe('10:20');
    expect(DecisionListQuery.safeParse({ scope: 'file' }).success).toBe(false);
    expect(DecisionListQuery.safeParse({ scope: 'invalid' }).success).toBe(false);

    expect(ProjectListQuery.parse({ fileKey: 'file-abc' }).fileKey).toBe('file-abc');
    expect(ProjectListQuery.safeParse({ fileKey: '' }).success).toBe(false);

    expect(SupersedeInput.parse({ replacedByDecisionId: null }).replacedByDecisionId).toBeNull();
  });
});
