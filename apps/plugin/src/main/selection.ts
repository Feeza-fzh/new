// selection.ts – track selected Figma nodes and resolve their owning page.
// FIG-1, A-02, PRD 7.2: main thread owns the Figma API; walk parents to find PAGE.

import { MainToUiMessage, type MainToUi } from '@ddl/shared';

export type SelectionNodeInfo = {
  nodeId: string;
  nodeName: string;
  nodeType: string;
  pageId: string;
  pageName: string;
};

let activeSelectionListener: (() => void) | null = null;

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

/** Snapshot currently selected nodes with their owning page metadata. */
export function readCurrentSelection(): SelectionNodeInfo[] {
  const nodes: SelectionNodeInfo[] = [];
  for (const node of figma.currentPage.selection) {
    const page = getPageForNode(node);
    if (page === null) {
      continue;
    }
    nodes.push({
      nodeId: node.id,
      nodeName: node.name,
      nodeType: node.type,
      pageId: page.id,
      pageName: page.name,
    });
  }
  return nodes;
}

/** Register a single selectionchange listener that validates and forwards snapshots to the UI. */
export function subscribeToSelectionChanges(post: (msg: MainToUi) => void): void {
  if (activeSelectionListener !== null) {
    return;
  }
  activeSelectionListener = () => {
    const payload = MainToUiMessage.parse({
      type: 'selection:changed',
      nodes: readCurrentSelection(),
    });
    post(payload);
  };
  figma.on('selectionchange', activeSelectionListener);
}

/** Remove any active listener (used for test cleanup). */
export function resetSelectionSubscription(): void {
  if (activeSelectionListener !== null && typeof figma.off === 'function') {
    figma.off('selectionchange', activeSelectionListener);
  }
  activeSelectionListener = null;
}
