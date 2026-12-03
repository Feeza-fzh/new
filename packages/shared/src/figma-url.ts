/**
 * Build a Figma design URL for a linked node.
 *
 * Rule N-29: this is the ONE place in the codebase that constructs a Figma URL.
 * Never build one anywhere else — in routes, services, or the plugin UI.
 *
 * Format per PRD 7.5:
 *   https://www.figma.com/design/{fileKey}/?node-id={nodeId}
 * where ':' in the node ID is replaced with '-'.
 */
export function buildFigmaUrl(fileKey: string, nodeId: string): string {
  const safeNodeId = nodeId.replace(/:/g, '-');
  return `https://www.figma.com/design/${fileKey}/?node-id=${safeNodeId}`;
}
