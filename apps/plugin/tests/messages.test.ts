import { MainToUiMessage } from '@ddl/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handleUiMessage,
  processUiMessage,
  registerMessageHandler,
  resetFileInfoState,
} from '../src/main/messages.js';
import { resetSelectionSubscription } from '../src/main/selection.js';

type MockNode = {
  id: string;
  name: string;
  type: string;
  parent: MockNode | null;
  children?: MockNode[];
  loadAsync?: ReturnType<typeof vi.fn>;
};

function createMockFigma() {
  const storage = new Map<string, unknown>();
  const listeners = new Map<string, Set<() => void>>();

  const pageA: MockNode = {
    id: '0:1',
    name: 'Page 1',
    type: 'PAGE',
    parent: null,
    children: [],
    loadAsync: vi.fn(async () => {}),
  };
  const pageB: MockNode = {
    id: '0:2',
    name: 'Page 2',
    type: 'PAGE',
    parent: null,
    children: [],
    loadAsync: vi.fn(async () => {}),
  };
  const frame1: MockNode = { id: '1:10', name: 'Hero Frame', type: 'FRAME', parent: pageA };
  const group1: MockNode = { id: '1:11', name: 'Inner Group', type: 'GROUP', parent: frame1 };
  const section1: MockNode = {
    id: '1:20',
    name: 'Checkout Section',
    type: 'SECTION',
    parent: pageA,
    children: [],
  };
  const nestedScreen: MockNode = {
    id: '1:21',
    name: 'Payment Screen',
    type: 'FRAME',
    parent: section1,
  };
  section1.children = [nestedScreen];
  pageA.children = [frame1, section1];

  const componentB: MockNode = {
    id: '2:10',
    name: 'Primary Button',
    type: 'COMPONENT',
    parent: pageB,
  };
  const button2: MockNode = { id: '2:20', name: 'CTA Button', type: 'INSTANCE', parent: pageB };
  pageB.children = [componentB, button2];

  const nodeMap = new Map<string, MockNode>([
    [pageA.id, pageA],
    [pageB.id, pageB],
    [frame1.id, frame1],
    [group1.id, group1],
    [section1.id, section1],
    [nestedScreen.id, nestedScreen],
    [componentB.id, componentB],
    [button2.id, button2],
  ]);

  const pluginData = new Map<string, string>();
  const mockFigma = {
    fileKey: 'file-key-123' as string | undefined,
    root: {
      name: 'Checkout Redesign',
      children: [pageA, pageB],
      getPluginData: vi.fn((key: string) => pluginData.get(key) ?? ''),
      setPluginData: vi.fn((key: string, value: string) => {
        pluginData.set(key, value);
      }),
    },
    currentPage: {
      id: pageA.id,
      name: pageA.name,
      type: 'PAGE',
      children: pageA.children,
      selection: [group1] as MockNode[],
    },
    ui: {
      postMessage: vi.fn(),
      resize: vi.fn(),
      onmessage: null as ((msg: unknown) => void) | null,
    },
    viewport: {
      scrollAndZoomIntoView: vi.fn(),
    },
    clientStorage: {
      getAsync: vi.fn(async (key: string) => storage.get(key)),
      setAsync: vi.fn(async (key: string, value: unknown) => {
        storage.set(key, value);
      }),
      deleteAsync: vi.fn(async (key: string) => {
        storage.delete(key);
      }),
      keysAsync: vi.fn(async () => Array.from(storage.keys())),
    },
    getNodeByIdAsync: vi.fn(async (id: string) => nodeMap.get(id) ?? null),
    setCurrentPageAsync: vi.fn(async (page: MockNode) => {
      mockFigma.currentPage.id = page.id;
      mockFigma.currentPage.name = page.name;
    }),
    openExternal: vi.fn(),
    on: vi.fn((event: string, cb: () => void) => {
      const set = listeners.get(event) ?? new Set();
      set.add(cb);
      listeners.set(event, set);
    }),
    off: vi.fn((event: string, cb: () => void) => {
      listeners.get(event)?.delete(cb);
    }),
    emit(event: string) {
      for (const cb of listeners.get(event) ?? []) {
        cb();
      }
    },
    storage,
    pluginData,
    nodes: { pageA, pageB, frame1, group1, button2 },
  };

  return mockFigma;
}

describe('main thread message handlers (A-01, A-02, L-04, N-15, N-20, N-28, T-08)', () => {
  let mockFigma: ReturnType<typeof createMockFigma>;

  beforeEach(() => {
    mockFigma = createMockFigma();
    vi.stubGlobal('figma', mockFigma);
  });

  afterEach(() => {
    resetSelectionSubscription();
    resetFileInfoState();
    vi.unstubAllGlobals();
  });

  it('A-01, N-20, T-08: handleUiMessage drops invalid messages without throwing or posting', () => {
    for (const invalid of [
      null,
      undefined,
      {},
      { type: 'create-shapes', count: 5 },
      { type: 'ui:resize', width: 200 },
      { type: 'open:external', url: 'javascript:alert(1)' },
    ]) {
      let accepted = true;
      expect(() => {
        accepted = handleUiMessage(invalid);
      }).not.toThrow();
      expect(accepted).toBe(false);
    }
    expect(mockFigma.ui.postMessage).not.toHaveBeenCalled();
  });

  it('A-01, N-20, T-08: registerMessageHandler wires figma.ui.onmessage to drop invalid messages', () => {
    registerMessageHandler();
    expect(typeof mockFigma.ui.onmessage).toBe('function');

    expect(() => mockFigma.ui.onmessage?.({ type: 'invalid' })).not.toThrow();
    expect(mockFigma.ui.postMessage).not.toHaveBeenCalled();
  });

  it('FIG-1, PRD 7.2: selection:subscribe resolves nested layers to enclosing frame and ignores non-frame canvas nodes', async () => {
    const ok = await processUiMessage({ type: 'selection:subscribe' });
    expect(ok).toBe(true);

    expect(mockFigma.ui.postMessage).toHaveBeenCalledTimes(1);
    const firstPayload = MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[0]?.[0]);
    // Selecting Inner Group (GROUP) inside Hero Frame (FRAME) resolves to Hero Frame.
    expect(firstPayload).toEqual({
      type: 'selection:changed',
      nodes: [
        {
          nodeId: '1:10',
          nodeName: 'Hero Frame',
          nodeType: 'FRAME',
          pageId: '0:1',
          pageName: 'Page 1',
        },
      ],
    });

    // Selecting a loose INSTANCE directly on a page (no enclosing frame) emits an empty list.
    mockFigma.currentPage.selection = [mockFigma.nodes.button2];
    mockFigma.emit('selectionchange');
    expect(mockFigma.ui.postMessage).toHaveBeenCalledTimes(2);
    const secondPayload = MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[1]?.[0]);
    expect(secondPayload).toEqual({ type: 'selection:changed', nodes: [] });
  });

  it('FIG-1, L-04: frames:list loads other pages asynchronously and returns valid frame types only', async () => {
    const ok = await processUiMessage({ type: 'frames:list' });
    expect(ok).toBe(true);
    expect(mockFigma.nodes.pageB.loadAsync).toHaveBeenCalledTimes(1);

    const payload = MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[0]?.[0]);
    expect(payload).toEqual({
      type: 'frames:list',
      frames: [
        {
          nodeId: '1:10',
          nodeName: 'Hero Frame',
          nodeType: 'FRAME',
          pageId: '0:1',
          pageName: 'Page 1',
        },
        {
          nodeId: '1:20',
          nodeName: 'Checkout Section',
          nodeType: 'SECTION',
          pageId: '0:1',
          pageName: 'Page 1',
        },
        {
          nodeId: '1:21',
          nodeName: 'Payment Screen',
          nodeType: 'FRAME',
          pageId: '0:1',
          pageName: 'Page 1',
        },
        {
          nodeId: '2:10',
          nodeName: 'Primary Button',
          nodeType: 'COMPONENT',
          pageId: '0:2',
          pageName: 'Page 2',
        },
      ],
    });
  });

  it('A5: file:info returns figma.fileKey when present, or stable per-document pluginData UUID fallback, and pushes live figma.root.name updates on activity', async () => {
    await processUiMessage({ type: 'file:info' });
    const withKey = MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[0]?.[0]);
    expect(withKey).toEqual({
      type: 'file:info',
      fileKey: 'file-key-123',
      fileName: 'Checkout Redesign',
    });

    // Subscribe to selection/page activity: unchanged document name sends no extra file:info.
    await processUiMessage({ type: 'selection:subscribe' });
    const countAfterSub = mockFigma.ui.postMessage.mock.calls.length;
    mockFigma.emit('selectionchange');
    expect(mockFigma.ui.postMessage.mock.calls.length).toBe(countAfterSub + 1); // selection:changed only

    // Renaming figma.root.name emits an updated read-only file:info on the next canvas/page activity.
    mockFigma.root.name = 'Checkout Redesign v2';
    mockFigma.emit('currentpagechange');
    await vi.waitFor(() => {
      const payloads = mockFigma.ui.postMessage.mock.calls.map((c) => MainToUiMessage.parse(c[0]));
      expect(payloads).toContainEqual({
        type: 'file:info',
        fileKey: 'file-key-123',
        fileName: 'Checkout Redesign v2',
      });
    });

    // When figma.fileKey is unavailable, fallback UUID is stored per-document in figma.root pluginData.
    mockFigma.fileKey = undefined;
    mockFigma.ui.postMessage.mockClear();
    await processUiMessage({ type: 'file:info' });
    const fallback1 = MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[0]?.[0]);
    expect(fallback1.type).toBe('file:info');
    if (fallback1.type === 'file:info') {
      expect(fallback1.fileKey).toMatch(/^[0-9a-f-]{36}$/);
      expect(mockFigma.pluginData.get('ddl:fileId')).toBe(fallback1.fileKey);
      await processUiMessage({ type: 'file:info' });
      const fallback2 = MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[1]?.[0]);
      expect(fallback2).toEqual(fallback1);
    }
  });

  it('FIG-4, L-04, N-28: link:navigate switches page and selects node, or posts missing without altering storage', async () => {
    mockFigma.storage.set('token:u1', 'tok');

    await processUiMessage({ type: 'link:navigate', pageId: '0:2', nodeId: '2:20' });
    expect(mockFigma.getNodeByIdAsync).toHaveBeenCalledWith('2:20');
    expect(mockFigma.setCurrentPageAsync).toHaveBeenCalledWith(mockFigma.nodes.pageB);
    expect(mockFigma.currentPage.selection).toEqual([mockFigma.nodes.button2]);
    expect(mockFigma.viewport.scrollAndZoomIntoView).toHaveBeenCalledWith([
      mockFigma.nodes.button2,
    ]);
    expect(MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[0]?.[0])).toEqual({
      type: 'navigate:result',
      result: 'ok',
    });

    await processUiMessage({ type: 'link:navigate', pageId: '0:2', nodeId: '999:999' });
    expect(MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[1]?.[0])).toEqual({
      type: 'navigate:result',
      result: 'missing',
    });
    expect(mockFigma.storage.get('token:u1')).toBe('tok');
  });

  it('DEC-3, AUTH-3, N-15: storage:set and storage:get persist drafts and clearing token deletes user drafts', async () => {
    await processUiMessage({ type: 'storage:set', key: 'token:u1', value: 'raw-tok' });
    await processUiMessage({
      type: 'storage:set',
      key: 'draft:u1:proj1',
      value: { title: 'Keep padding' },
    });
    await processUiMessage({
      type: 'storage:set',
      key: 'draft:u2:proj2',
      value: { title: 'Other user draft' },
    });

    await processUiMessage({ type: 'storage:get', key: 'draft:u1:proj1' });
    expect(MainToUiMessage.parse(mockFigma.ui.postMessage.mock.calls[0]?.[0])).toEqual({
      type: 'storage:value',
      key: 'draft:u1:proj1',
      value: { title: 'Keep padding' },
    });

    // Clearing u1's token deletes token:u1 and draft:u1:* while leaving u2 untouched.
    await processUiMessage({ type: 'storage:set', key: 'token:u1', value: null });
    expect(mockFigma.storage.has('token:u1')).toBe(false);
    expect(mockFigma.storage.has('draft:u1:proj1')).toBe(false);
    expect(mockFigma.storage.has('draft:u2:proj2')).toBe(true);
  });

  it('AUTH-2, UI-1: open:external and ui:resize forward validated requests to Figma', async () => {
    await processUiMessage({ type: 'open:external', url: 'https://example.com/device?code=ABCD' });
    expect(mockFigma.openExternal).toHaveBeenCalledWith('https://example.com/device?code=ABCD');

    await processUiMessage({ type: 'ui:resize', width: 320 });
    expect(mockFigma.ui.resize).toHaveBeenCalledWith(320, 560);
  });
});
