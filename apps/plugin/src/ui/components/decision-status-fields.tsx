// decision-status-fields.tsx – title, status, date, status reason, and frame vs. overall-file scope (DEC-1, STA-1..2,5, FIG-2).

import { DecisionStatus, type FigmaLinkInput } from '@ddl/shared';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { NodeTypeIcon } from './node-type-icon.js';
import { SelectionPicker } from './selection-picker.js';

export type DecisionTarget = 'frame' | 'file';

const STATUS_OPTIONS: Array<{ value: DecisionStatus; label: string }> = [
  { value: 'PROPOSED', label: 'Proposed' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REVISITED', label: 'Revisited' },
  { value: 'SUPERSEDED', label: 'Superseded' },
];

type Props = {
  isCreate: boolean;
  originalStatus: DecisionStatus;
  target: DecisionTarget;
  onTargetChange: (target: DecisionTarget) => void;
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
  links: FigmaLinkInput[];
  onAttachNodes: (nodes: SelectionNodeItem[]) => void;
  onRemoveLink: (nodeId: string) => void;
};

export function DecisionStatusFields(props: Props) {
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

      {props.isCreate && (
        <div className="plugin-field">
          <span className="plugin-label">Applies to</span>
          <div className="plugin-target-toggle" role="group" aria-label="Decision target">
            <button
              type="button"
              aria-pressed={props.target === 'frame'}
              className={
                props.target === 'frame'
                  ? 'plugin-scope-tab plugin-scope-tab-active'
                  : 'plugin-scope-tab'
              }
              onClick={() => props.onTargetChange('frame')}
            >
              Selected frame(s)
            </button>
            <button
              type="button"
              aria-pressed={props.target === 'file'}
              className={
                props.target === 'file'
                  ? 'plugin-scope-tab plugin-scope-tab-active'
                  : 'plugin-scope-tab'
              }
              onClick={() => props.onTargetChange('file')}
            >
              Overall Figma file
            </button>
          </div>

          {props.target === 'file' ? (
            <p className="plugin-caption">
              Saved at the Figma file level without linking a specific frame.
            </p>
          ) : (
            <>
              <SelectionPicker
                actionLabel="Link selected nodes"
                onAttachSelection={props.onAttachNodes}
              />
              {props.links.length > 0 && (
                <div className="plugin-link-list">
                  {props.links.map((l) => (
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
                        <button
                          type="button"
                          className="plugin-btn-ghost-danger plugin-btn-sm"
                          onClick={() => props.onRemoveLink(l.nodeId)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
