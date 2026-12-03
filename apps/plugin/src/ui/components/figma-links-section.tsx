// figma-links-section.tsx – render Figma references, navigate/relink/remove, and add new links (FIG-2..5,7, N-28, PRJ-2).

import { useState } from 'react';
import type { FigmaLinkItem, SelectionNodeItem } from '../api/decision-types.js';
import { sendToMain } from '../plugin-bridge.js';
import { NodeTypeIcon } from './node-type-icon.js';
import { SelectionPicker } from './selection-picker.js';

type Props = {
  links: FigmaLinkItem[];
  selectedNodes: SelectionNodeItem[];
  isDifferentFile: boolean;
  busy: boolean;
  missingLinkIds: Record<string, boolean>;
  onNavigateLink: (link: FigmaLinkItem) => void;
  onAddLinks: (nodes: SelectionNodeItem[]) => void;
  onRelinkLink: (linkId: string) => void;
  onRemoveLink: (linkId: string) => void;
};

export function FigmaLinksSection({
  links,
  selectedNodes,
  isDifferentFile,
  busy,
  missingLinkIds,
  onNavigateLink,
  onAddLinks,
  onRelinkLink,
  onRemoveLink,
}: Props) {
  const [confirmRelinkId, setConfirmRelinkId] = useState<string | null>(null);

  return (
    <>
      <hr className="plugin-divider" />
      <span className="plugin-label">Figma references ({links.length})</span>

      {links.map((link) => {
        const matchedNode = selectedNodes.find((n) => n.pageId === link.pageId);
        const pageLabel = matchedNode?.pageName ?? `Page ${link.pageId}`;
        const isMissing = missingLinkIds[link.id] === true;

        return (
          <div key={link.id} className="plugin-card">
            <button
              type="button"
              className="plugin-btn-link plugin-row"
              onClick={() => {
                onNavigateLink(link);
                sendToMain({ type: 'link:navigate', pageId: link.pageId, nodeId: link.nodeId });
              }}
            >
              <NodeTypeIcon nodeType={link.nodeType} />
              <span>{link.nodeName}</span>
              <span className="plugin-caption">({pageLabel})</span>
            </button>
            {isMissing && <span className="plugin-badge-warn">Node not found</span>}

            {confirmRelinkId === link.id ? (
              <div className="plugin-row">
                <span className="plugin-caption">
                  Relink to {selectedNodes[0]?.nodeName ?? 'selected node'}?
                </span>
                <button
                  type="button"
                  className="plugin-btn-primary"
                  disabled={busy || selectedNodes.length === 0}
                  onClick={() => {
                    onRelinkLink(link.id);
                    setConfirmRelinkId(null);
                  }}
                >
                  Confirm relink
                </button>
                <button
                  type="button"
                  className="plugin-btn-link"
                  onClick={() => setConfirmRelinkId(null)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="plugin-row">
                {!isDifferentFile && (
                  <button
                    type="button"
                    className="plugin-btn-link"
                    disabled={busy || selectedNodes.length === 0}
                    onClick={() => setConfirmRelinkId(link.id)}
                  >
                    Relink
                  </button>
                )}
                <button
                  type="button"
                  className="plugin-btn-link-danger"
                  disabled={busy}
                  onClick={() => onRemoveLink(link.id)}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        );
      })}

      <SelectionPicker
        isDifferentFile={isDifferentFile}
        disabled={busy}
        actionLabel="Add selected nodes"
        onAttachSelection={onAddLinks}
      />
    </>
  );
}
