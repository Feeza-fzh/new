// navigation.ts – navigate to a linked Figma node using async dynamic-page APIs.
// FIG-4, L-04, N-28: use getNodeByIdAsync and setCurrentPageAsync; never delete missing links.

import type { MainToUi } from '@ddl/shared';
import { getPageForNode } from './selection.js';

export async function navigateToLinkedNode(msg: {
  pageId: string;
  nodeId: string;
}): Promise<MainToUi> {
  // L-04: documentAccess is dynamic-page, so async lookup is required.
  const node = await figma.getNodeByIdAsync(msg.nodeId);

  if (node === null) {
    // N-28, FIG-4: node is gone; report missing without modifying stored link data.
    return { type: 'navigate:result', result: 'missing' };
  }

  const page = getPageForNode(node);
  if (page !== null && figma.currentPage.id !== page.id) {
    await figma.setCurrentPageAsync(page);
  }

  if (node.type !== 'PAGE' && node.type !== 'DOCUMENT') {
    const sceneNode = node as SceneNode;
    figma.currentPage.selection = [sceneNode];
    figma.viewport.scrollAndZoomIntoView([sceneNode]);
  }

  return { type: 'navigate:result', result: 'ok' };
}
