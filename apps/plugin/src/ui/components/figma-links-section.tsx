// figma-links-section.tsx – render linked Figma frames, navigate/relink/add, and prevent removing the last link (FIG-2..5,7, N-28).

import { useState } from 'react';
import type { FigmaLinkItem, SelectionNodeItem } from '../api/decision-types.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';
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
  onRelinkLink: (linkId: string, replacement: SelectionNodeItem) => void;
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
  const { availableFrames } = useFigmaFile();
  const [confirmRelinkId, setConfirmRelinkId] = useState<string | null>(null);
  const [pickedFrameId, setPickedFrameId] = useState<string>('');

  const linkedNodeIds = links.map((l) => l.nodeId);
  const canRemoveLink = links.length > 1;
  const primarySelection = selectedNodes[0] ?? null;

  return (
    <div className="plugin-detail-section">
      <hr className="plugin-divider" />
      <span className="plugin-section-heading">Linked frames ({links.length})</span>

      {links.length === 0 ? (
        <p className="plugin-caption">
          No frame linked yet. Choose a frame from this Figma file below to associate this legacy
          decision.
        </p>
      ) : (
        <div className="plugin-link-list">
          {links.map((link) => {
            const matchedNode =
              selectedNodes.find((n) => n.pageId === link.pageId) ??
              availableFrames.find((f) => f.pageId === link.pageId);
            const pageLabel = matchedNode?.pageName ?? `Page ${link.pageId}`;
            const isMissing = missingLinkIds[link.id] === true;
            const replacementOptions = availableFrames.filter(
              (f) => f.nodeId !== link.nodeId && !linkedNodeIds.includes(f.nodeId),
            );
            const selectedReplacement =
              replacementOptions.find((f) => f.nodeId === pickedFrameId) ?? primarySelection;
            const canStartRelink = primarySelection !== null || replacementOptions.length > 0;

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
                  <div className="plugin-field">
                    {replacementOptions.length > 0 && (
                      <select
                        aria-label={`Relink ${link.nodeName} to frame`}
                        className="plugin-select"
                        value={pickedFrameId}
                        onChange={(e) => setPickedFrameId(e.target.value)}
                      >
                        <option value="">
                          {primarySelection
                            ? `Selected on canvas: ${primarySelection.nodeName || primarySelection.nodeId}`
                            : 'Choose replacement frame...'}
                        </option>
                        {replacementOptions.map((frame) => (
                          <option key={frame.nodeId} value={frame.nodeId}>
                            {frame.nodeName || frame.nodeId} ({frame.pageName})
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="plugin-row">
                      <span className="plugin-caption">
                        Relink to {selectedReplacement?.nodeName ?? 'selected frame'}?
                      </span>
                      <button
                        type="button"
                        className="plugin-btn-primary plugin-btn-sm"
                        disabled={busy || selectedReplacement === null}
                        onClick={() => {
                          if (selectedReplacement) {
                            onRelinkLink(link.id, selectedReplacement);
                            setConfirmRelinkId(null);
                            setPickedFrameId('');
                          }
                        }}
                      >
                        Confirm relink
                      </button>
                      <button
                        type="button"
                        className="plugin-btn-ghost plugin-btn-sm"
                        onClick={() => {
                          setConfirmRelinkId(null);
                          setPickedFrameId('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="plugin-item-actions">
                    <button
                      type="button"
                      className="plugin-btn-ghost plugin-btn-sm"
                      disabled={busy || !canStartRelink}
                      onClick={() => {
                        setPickedFrameId('');
                        setConfirmRelinkId(link.id);
                      }}
                    >
                      Relink
                    </button>
                    {canRemoveLink && (
                      <button
                        type="button"
                        className="plugin-btn-ghost-danger plugin-btn-sm"
                        disabled={busy}
                        onClick={() => onRemoveLink(link.id)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <SelectionPicker
        disabled={busy}
        actionLabel="Add selected frame(s)"
        excludeNodeIds={linkedNodeIds}
        onAttachSelection={onAddLinks}
      />
    </div>
  );
}
