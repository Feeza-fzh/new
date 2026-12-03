// decision-status-fields.tsx – title, status, date, status reason, and create-time Figma links (DEC-1, STA-1..2,5, FIG-2).

import { DecisionStatus, type FigmaLinkInput } from '@ddl/shared';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { SelectionPicker } from './selection-picker.js';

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
  isDifferentFile: boolean;
  links: FigmaLinkInput[];
  onAttachNodes: (nodes: SelectionNodeItem[]) => void;
  onRemoveLink: (nodeId: string) => void;
};

export function DecisionStatusFields(props: Props) {
  return (
    <>
      <div className="plugin-field">
        <label htmlFor="decision-title" className="plugin-label">
          Title
        </label>
        <input
          id="decision-title"
          type="text"
          maxLength={120}
          className="plugin-input"
          value={props.title}
          onChange={(e) => props.onTitleChange(e.target.value)}
        />
        {props.fieldErrors['title'] && (
          <span className="plugin-field-error">{props.fieldErrors['title']}</span>
        )}
      </div>

      <div className="plugin-row">
        <div className="plugin-field" style={{ flex: 1 }}>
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
        <div className="plugin-field" style={{ flex: 1 }}>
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
          <SelectionPicker
            isDifferentFile={props.isDifferentFile}
            actionLabel="Link selected nodes"
            onAttachSelection={props.onAttachNodes}
          />
          {props.links.map((l) => (
            <div key={`${l.fileKey}-${l.nodeId}`} className="plugin-row">
              <span className="plugin-caption" style={{ flex: 1 }}>
                {l.nodeName} ({l.nodeType})
              </span>
              <button
                type="button"
                className="plugin-btn-link-danger"
                onClick={() => props.onRemoveLink(l.nodeId)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
