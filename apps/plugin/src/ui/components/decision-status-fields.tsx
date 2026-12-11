// decision-status-fields.tsx – title, status, date, status reason, and automatic canvas frame linking (DEC-1, STA-1..2,5, FIG-2).

import { useEffect, useRef, useState } from 'react';
import { DecisionStatus, type FigmaLinkInput } from '@ddl/shared';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';
import { NodeTypeIcon } from './node-type-icon.js';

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
  const { selectedNodes } = useFigmaFile();
  const [changingNodeId, setChangingNodeId] = useState<string | null>(null);
  const [addingInEdit, setAddingInEdit] = useState(false);

  const selectionSig = selectedNodes.map((n) => n.nodeId).join(',');
  const changeStartSigRef = useRef(selectionSig);
  const addStartSigRef = useRef(selectionSig);

  const linkedNodeIds = props.links.map((l) => l.nodeId);
  const canRemoveLinks = props.isCreate || props.links.length > 1;
  const primaryCanvasFrame = selectedNodes[0] ?? null;

  // In edit mode, selecting a new frame on canvas automatically replaces the frame being changed.
  useEffect(() => {
    if (changingNodeId === null || selectionSig === changeStartSigRef.current) {
      return;
    }
    const nextFrame = selectedNodes.find(
      (n) => n.nodeId !== changingNodeId && !linkedNodeIds.includes(n.nodeId),
    );
    if (nextFrame) {
      props.onReplaceLink(changingNodeId, nextFrame);
      setChangingNodeId(null);
    }
  }, [changingNodeId, selectionSig, selectedNodes, linkedNodeIds, props]);

  // In edit mode, when "Add frame" is active, selecting a frame on canvas automatically links it.
  useEffect(() => {
    if (!addingInEdit || selectionSig === addStartSigRef.current) {
      return;
    }
    const freshFrames = selectedNodes.filter((n) => !linkedNodeIds.includes(n.nodeId));
    if (freshFrames.length > 0) {
      props.onAttachNodes(freshFrames);
      setAddingInEdit(false);
    }
  }, [addingInEdit, selectionSig, selectedNodes, linkedNodeIds, props]);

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
        <div className="plugin-row-between">
          <span className="plugin-label">Linked frame(s)</span>
          {!props.isCreate && (
            <button
              type="button"
              className="plugin-btn-ghost plugin-btn-sm"
              onClick={() => {
                setChangingNodeId(null);
                addStartSigRef.current = selectionSig;
                setAddingInEdit((prev) => !prev);
              }}
            >
              {addingInEdit ? 'Cancel' : '+ Add frame'}
            </button>
          )}
        </div>

        {props.links.length > 0 ? (
          <div className="plugin-link-list">
            {props.links.map((l) => {
              const isChanging = changingNodeId === l.nodeId;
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
                          onClick={() => {
                            setAddingInEdit(false);
                            changeStartSigRef.current = selectionSig;
                            setChangingNodeId(isChanging ? null : l.nodeId);
                          }}
                        >
                          {isChanging ? 'Cancel' : 'Change frame'}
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
                    <div className="plugin-surface-subtle">
                      <p className="plugin-caption">
                        Select a frame on the Figma canvas to replace this frame.
                      </p>
                      {canUseCanvasReplacement && primaryCanvasFrame && (
                        <div>
                          <button
                            type="button"
                            className="plugin-btn-secondary plugin-btn-sm"
                            onClick={() => {
                              props.onReplaceLink(l.nodeId, primaryCanvasFrame);
                              setChangingNodeId(null);
                            }}
                          >
                            Use {primaryCanvasFrame.nodeName || primaryCanvasFrame.nodeId}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="plugin-surface-subtle">
            <p className="plugin-caption">
              Select a frame on the Figma canvas to link it to this decision.
            </p>
          </div>
        )}

        {props.isCreate && props.links.length > 0 && (
          <p className="plugin-caption">
            Select another frame on the canvas to link additional frames.
          </p>
        )}

        {!props.isCreate && addingInEdit && (
          <div className="plugin-surface-subtle">
            <p className="plugin-caption">Select a frame on the Figma canvas to link it.</p>
          </div>
        )}

        {props.fieldErrors['links'] && (
          <span className="plugin-field-error">{props.fieldErrors['links']}</span>
        )}
      </div>
    </div>
  );
}
