// figma-links-section.tsx – render Figma frame/node references, navigate/relink/remove, and add new links (FIG-2..5,7, N-28).

import { useState } from 'react';
import type { FigmaLinkItem, SelectionNodeItem } from '../api/decision-types.js';
import { sendToMain } from '../plugin-bridge.js';
import { NodeTypeIcon } from './node-type-icon.js';
import { SelectionPicker } from './selection-picker.js';

type Props = {
  links: FigmaLinkItem[];
  selectedNodes: SelectionNodeItem[];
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
  busy,
  missingLinkIds,
  onNavigateLink,
  onAddLinks,
  onRelinkLink,
  onRemoveLink,
}: Props) {
  const [confirmRelinkId, setConfirmRelinkId] = useState<string | null>(null);

  return (
    <div className="plugin-detail-section">
      <hr className="plugin-divider" />
      <span className="plugin-section-heading">Figma references ({links.length})</span>

      {links.length === 0 ? (
        <p className="plugin-caption">
          Applies to the overall Figma file. Select a frame on the canvas below to link specific
          frames.
        </p>
      ) : (
        <div className="plugin-link-list">
          {links.map((link) => {
            const matchedNode = selectedNodes.find((n) => n.pageId === link.pageId);
            const pageLabel = matchedNode?.pageName ?? `Page ${link.pageId}`;
            const isMissing = missingLinkIds[link.id] === true;

            return (
              <div key={link.id} className="plugin-link-row">
                <div className="plugin-row-between">
                  <button
                    type="button"
                    className="plugin-item-title-btn plugin-row"
                    style={{ fontSize: 'var(--plugin-typography-font-size-body)', minWidth: 0 }}
                    onClick={() => {
                      onNavigateLink(link);
                      sendToMain({
                        type: 'link:navigate',
                        pageId: link.pageId,
                        nodeId: link.nodeId,
                      });
                    }}
                  >
                    <NodeTypeIcon nodeType={link.nodeType} />
                    <span>{link.nodeName}</span>
                    <span className="plugin-caption">({pageLabel})</span>
                  </button>
                  {isMissing && <span className="plugin-badge-warn">Node not found</span>}
                </div>

                {confirmRelinkId === link.id ? (
                  <div className="plugin-row">
                    <span className="plugin-caption">
                      Relink to {selectedNodes[0]?.nodeName ?? 'selected node'}?
                    </span>
                    <button
                      type="button"
                      className="plugin-btn-primary plugin-btn-sm"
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
                      className="plugin-btn-ghost plugin-btn-sm"
                      onClick={() => setConfirmRelinkId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="plugin-item-actions">
                    <button
                      type="button"
                      className="plugin-btn-ghost plugin-btn-sm"
                      disabled={busy || selectedNodes.length === 0}
                      onClick={() => setConfirmRelinkId(link.id)}
                    >
                      Relink
                    </button>
                    <button
                      type="button"
                      className="plugin-btn-ghost-danger plugin-btn-sm"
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
        </div>
      )}

      <SelectionPicker
        disabled={busy}
        actionLabel="Add selected nodes"
        onAttachSelection={onAddLinks}
      />
    </div>
  );
}
