// decision-status-fields.tsx – title, status, date, status reason, and required Figma frame association (DEC-1, STA-1..2,5, FIG-2).

import { useState } from 'react';
import { DecisionStatus, type FigmaLinkInput } from '@ddl/shared';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';
import { NodeTypeIcon } from './node-type-icon.js';
import { SelectionPicker } from './selection-picker.js';

export type EditableFrameLink = FigmaLinkInput & {
  existingLinkId?: string;
};

const STATUS_OPTIONS: Array<{ value: DecisionStatus; label: string }> = [
  { value: 'PROPOSED', label: 'Proposed' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REVISITED', label: 'Revisited' },
  { value: 'SUPERSEDED', label: 'Superseded' },
];

type Props = {
  isCreate: boolean;
  originalStatus: DecisionStatus;
  title: string;
  onTitleChange: (val: string) => void;
  status: DecisionStatus;
  onStatusChange: (val: DecisionStatus) => void;
  decidedAtDate: string;
  onDateChange: (val: string) => void;
  needsStatusReason: boolean;
  statusReason: string;
  onStatusReasonChange: (val: string) => void;
  fieldErrors: Record<string, string>;
  links: EditableFrameLink[];
  onAttachNodes: (nodes: SelectionNodeItem[]) => void;
  onReplaceLink: (nodeId: string, replacement: SelectionNodeItem) => void;
  onRemoveLink: (nodeId: string) => void;
};

export function DecisionStatusFields(props: Props) {
  const { selectedNodes, availableFrames } = useFigmaFile();
  const [changingNodeId, setChangingNodeId] = useState<string | null>(null);

  const linkedNodeIds = props.links.map((l) => l.nodeId);
  const canRemoveLinks = props.isCreate || props.links.length > 1;
  const primaryCanvasFrame = selectedNodes[0] ?? null;

  return (
    <div className="plugin-form-section">
      <div className="plugin-field">
        <label htmlFor="decision-title" className="plugin-label">
          Title
        </label>
        <input
          id="decision-title"
          type="text"
          maxLength={120}
          className="plugin-input"
          placeholder="e.g. Use bottom sheet for mobile filters"
          value={props.title}
          onChange={(e) => props.onTitleChange(e.target.value)}
        />
        {props.fieldErrors['title'] && (
          <span className="plugin-field-error">{props.fieldErrors['title']}</span>
        )}
      </div>

      <div className="plugin-date-grid">
        <div className="plugin-field">
          <label htmlFor="decision-status" className="plugin-label">
            Status
          </label>
          <select
            id="decision-status"
            className="plugin-select"
            value={props.status}
            onChange={(e) => props.onStatusChange(DecisionStatus.parse(e.target.value))}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="plugin-field">
          <label htmlFor="decision-date" className="plugin-label">
            Date
          </label>
          <input
            id="decision-date"
            type="date"
            className="plugin-input"
            value={props.decidedAtDate}
            onChange={(e) => props.onDateChange(e.target.value)}
          />
        </div>
      </div>

      {!props.isCreate &&
        props.originalStatus === 'SUPERSEDED' &&
        props.status !== 'SUPERSEDED' && (
          <p className="plugin-caption">Leaving Superseded clears the replacement link.</p>
        )}

      {props.needsStatusReason && (
        <div className="plugin-field">
          <label htmlFor="status-reason" className="plugin-label">
            Reason for status change (5+ characters)
          </label>
          <textarea
            id="status-reason"
            rows={2}
            maxLength={1000}
            className="plugin-textarea"
            placeholder="Explain why the status is changing..."
            value={props.statusReason}
            onChange={(e) => props.onStatusReasonChange(e.target.value)}
          />
          {props.fieldErrors['statusReason'] && (
            <span className="plugin-field-error">{props.fieldErrors['statusReason']}</span>
          )}
        </div>
      )}

      <div className="plugin-field">
        <span className="plugin-label">Linked frame(s)</span>

        {props.links.length > 0 ? (
          <div className="plugin-link-list">
            {props.links.map((l) => {
              const isChanging = changingNodeId === l.nodeId;
              const replacementOptions = availableFrames.filter(
                (f) => f.nodeId === l.nodeId || !linkedNodeIds.includes(f.nodeId),
              );
              const canUseCanvasReplacement =
                primaryCanvasFrame !== null &&
                primaryCanvasFrame.nodeId !== l.nodeId &&
                !linkedNodeIds.includes(primaryCanvasFrame.nodeId);

              return (
                <div key={`${l.fileKey}-${l.nodeId}`} className="plugin-link-row">
                  <div className="plugin-row-between">
                    <span
                      className="plugin-caption"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 'var(--spacing-system-extra-small-spacing)',
                        minWidth: 0,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      <NodeTypeIcon nodeType={l.nodeType} />
                      <span>
                        {l.nodeName} ({l.nodeType})
                      </span>
                    </span>
                    <div className="plugin-item-actions">
                      {!props.isCreate && (
                        <button
                          type="button"
                          className="plugin-btn-ghost plugin-btn-sm"
                          onClick={() => setChangingNodeId(isChanging ? null : l.nodeId)}
                        >
                          {isChanging ? 'Done' : 'Change frame'}
                        </button>
                      )}
                      {canRemoveLinks && (
                        <button
                          type="button"
                          className="plugin-btn-ghost-danger plugin-btn-sm"
                          onClick={() => props.onRemoveLink(l.nodeId)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {isChanging && (
                    <div className="plugin-field">
                      {replacementOptions.length > 0 && (
                        <select
                          aria-label={`Replace frame ${l.nodeName}`}
                          className="plugin-select"
                          value={l.nodeId}
                          onChange={(e) => {
                            const nextFrame = replacementOptions.find(
                              (f) => f.nodeId === e.target.value,
                            );
                            if (nextFrame && nextFrame.nodeId !== l.nodeId) {
                              props.onReplaceLink(l.nodeId, nextFrame);
                              setChangingNodeId(null);
                            }
                          }}
                        >
                          {replacementOptions.map((frame) => (
                            <option key={frame.nodeId} value={frame.nodeId}>
                              {frame.nodeName || frame.nodeId} ({frame.pageName})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        className="plugin-btn-secondary plugin-btn-sm"
                        disabled={!canUseCanvasReplacement}
                        onClick={() => {
                          if (primaryCanvasFrame && canUseCanvasReplacement) {
                            props.onReplaceLink(l.nodeId, primaryCanvasFrame);
                            setChangingNodeId(null);
                          }
                        }}
                      >
                        {primaryCanvasFrame
                          ? `Use selected: ${primaryCanvasFrame.nodeName || primaryCanvasFrame.nodeId}`
                          : 'Select a frame on canvas to replace'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="plugin-caption">
            Required: select at least one frame from this Figma file.
          </p>
        )}

        <SelectionPicker
          actionLabel={props.isCreate ? 'Link selected frame(s)' : 'Add selected frame(s)'}
          excludeNodeIds={linkedNodeIds}
          onAttachSelection={props.onAttachNodes}
        />

        {props.fieldErrors['links'] && (
          <span className="plugin-field-error">{props.fieldErrors['links']}</span>
        )}
      </div>
    </div>
  );
}
