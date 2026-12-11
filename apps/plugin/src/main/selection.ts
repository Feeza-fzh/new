// selection.ts – track selected Figma frames and enumerate frames in the open Figma file.
// FIG-1, A-02, L-04, PRD 7.2: main thread owns the Figma API; resolve enclosing frames & walk parents for PAGE.

import { FrameNodeType, MainToUiMessage, type MainToUi } from '@ddl/shared';

export type SelectionNodeInfo = {
  nodeId: string;
  nodeName: string;
  nodeType: FrameNodeType;
  pageId: string;
  pageName: string;
};

const MAX_LISTED_FRAMES = 500;

let activeSelectionListener: (() => void) | null = null;
let activePageListener: (() => void) | null = null;
let activeActivityCallback: (() => void) | null = null;

/** Walk up parent pointers until reaching the owning PageNode (PRD 7.2). */
export function getPageForNode(node: BaseNode): PageNode | null {
  let current: BaseNode | null = node;
  while (current !== null) {
    if (current.type === 'PAGE') {
      return current as PageNode;
    }
    current = current.parent;
  }
  return null;
}

/** Resolve a selected node (or one of its ancestors) to a valid selectable frame type. */
export function resolveEnclosingFrame(
  node: BaseNode,
): { node: BaseNode; nodeType: FrameNodeType } | null {
  let current: BaseNode | null = node;
  while (current !== null && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    const parsed = FrameNodeType.safeParse(current.type);
    if (parsed.success) {
      return { node: current, nodeType: parsed.data };
    }
    current = current.parent;
  }
  return null;
}

/** Snapshot currently selected frames (auto-resolving nested layers to their enclosing frame). */
export function readCurrentSelection(): SelectionNodeInfo[] {
  const nodes: SelectionNodeInfo[] = [];
  const seen = new Set<string>();
  for (const selected of figma.currentPage.selection) {
    const resolved = resolveEnclosingFrame(selected);
    if (resolved === null || seen.has(resolved.node.id)) {
      continue;
    }
    const page = getPageForNode(resolved.node);
    if (page === null) {
      continue;
    }
    seen.add(resolved.node.id);
    nodes.push({
      nodeId: resolved.node.id,
      nodeName: resolved.node.name,
      nodeType: resolved.nodeType,
      pageId: page.id,
      pageName: page.name,
    });
  }
  return nodes;
}

type NodeWithChildren = BaseNode & { children?: readonly SceneNode[] };

function collectFramesFromChildren(
  children: readonly SceneNode[] | undefined,
  page: PageNode,
  out: SelectionNodeInfo[],
  seen: Set<string>,
): void {
  if (!children) {
    return;
  }
  for (const child of children) {
    if (out.length >= MAX_LISTED_FRAMES) {
      return;
    }
    const parsed = FrameNodeType.safeParse(child.type);
    if (parsed.success && !seen.has(child.id)) {
      seen.add(child.id);
      out.push({
        nodeId: child.id,
        nodeName: child.name,
        nodeType: parsed.data,
        pageId: page.id,
        pageName: page.name,
      });
    }
    // Sections commonly group screen frames in Figma; descend into nested sections.
    if (child.type === 'SECTION') {
      const container = child as NodeWithChildren;
      collectFramesFromChildren(container.children, page, out, seen);
    }
  }
}

/** Enumerate selectable frames in the open Figma file using dynamic-page async APIs (L-04). */
export async function readAvailableFrames(): Promise<SelectionNodeInfo[]> {
  const pages: PageNode[] = [];
  const currentPage = figma.currentPage;
  if (currentPage) {
    pages.push(currentPage);
  }
  const rootChildren = figma.root?.children;
  if (Array.isArray(rootChildren)) {
    for (const page of rootChildren) {
      if (page.type === 'PAGE' && page.id !== currentPage?.id) {
        pages.push(page);
      }
    }
  }

  const frames: SelectionNodeInfo[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (frames.length >= MAX_LISTED_FRAMES) {
      break;
    }
    if (page !== currentPage && typeof page.loadAsync === 'function') {
      await page.loadAsync();
    }
    collectFramesFromChildren(page.children, page, frames, seen);
  }
  return frames;
}

/** Register listeners for selectionchange and currentpagechange (zero polling). */
export function subscribeToSelectionChanges(
  post: (msg: MainToUi) => void,
  onActivity?: () => void,
): void {
  if (onActivity) {
    activeActivityCallback = onActivity;
  }
  if (activeSelectionListener !== null) {
    return;
  }
  activeSelectionListener = () => {
    const payload = MainToUiMessage.parse({
      type: 'selection:changed',
      nodes: readCurrentSelection(),
    });
    post(payload);
    activeActivityCallback?.();
  };
  activePageListener = () => {
    const payload = MainToUiMessage.parse({
      type: 'selection:changed',
      nodes: readCurrentSelection(),
    });
    post(payload);
    activeActivityCallback?.();
  };
  figma.on('selectionchange', activeSelectionListener);
  figma.on('currentpagechange', activePageListener);
}

/** Remove any active listeners (used for test cleanup). */
export function resetSelectionSubscription(): void {
  if (activeSelectionListener !== null && typeof figma.off === 'function') {
    figma.off('selectionchange', activeSelectionListener);
  }
  if (activePageListener !== null && typeof figma.off === 'function') {
    figma.off('currentpagechange', activePageListener);
  }
  activeSelectionListener = null;
  activePageListener = null;
  activeActivityCallback = null;
}
