// decision-detail-body.tsx – display non-empty decision fields, replacement links, and evidence links (DET-1, STA-3, DEC-4).

import type { DecisionDetailItem } from '../api/decision-types.js';
import { sendToMain } from '../plugin-bridge.js';
import { StatusBadge } from './status-badge.js';
import { ExternalLinkIcon } from './ui-icons.js';

const DETAIL_FIELDS: Array<{ key: keyof DecisionDetailItem; label: string }> = [
  { key: 'context', label: 'Context' },
  { key: 'decisionMade', label: 'Decision made' },
  { key: 'rationale', label: 'Rationale' },
  { key: 'alternatives', label: 'Alternatives considered' },
  { key: 'rejectionReason', label: 'Reason for rejection' },
  { key: 'evidence', label: 'Supporting evidence' },
  { key: 'constraints', label: 'Constraints and trade-offs' },
];

export function DecisionDetailBody({
  decision,
  onOpenDecision,
}: {
  decision: DecisionDetailItem;
  onOpenDecision: (decisionId: string) => void;
}) {
  return (
    <>
      <div className="plugin-detail-header">
        <div className="plugin-row-between">
          <StatusBadge status={decision.status} />
          <span className="plugin-caption">{decision.decidedAt.slice(0, 10)}</span>
        </div>
        <h1 className="plugin-title">{decision.title}</h1>

        {decision.replacedBy && (
          <p className="plugin-caption">
            Superseded by{' '}
            <button
              type="button"
              className="plugin-btn-link"
              onClick={() => onOpenDecision(decision.replacedBy?.id ?? decision.id)}
            >
              {decision.replacedBy.title}
            </button>
          </p>
        )}

        {decision.replaces.length > 0 && (
          <p className="plugin-caption">
            Replaces: {decision.replaces.map((r) => r.title).join(', ')}
          </p>
        )}
      </div>

      {DETAIL_FIELDS.map(({ key, label }) => {
        const val = decision[key];
        if (typeof val !== 'string' || val.trim().length === 0) return null;
        return (
          <div key={String(key)} className="plugin-detail-section">
            <span className="plugin-section-heading">{label}</span>
            <p className="plugin-pre">{val}</p>
          </div>
        );
      })}

      {Array.isArray(decision.evidenceLinks) && decision.evidenceLinks.length > 0 && (
        <div className="plugin-detail-section">
          <span className="plugin-section-heading">Evidence links</span>
          <div className="plugin-link-list">
            {decision.evidenceLinks.map((ev, idx) => (
              <div key={`${ev.url}-${idx}`} className="plugin-link-row">
                <button
                  type="button"
                  className="plugin-btn-link plugin-evidence-link-btn"
                  onClick={() => sendToMain({ type: 'open:external', url: ev.url })}
                >
                  <span>{ev.label ? `${ev.label} (${ev.url})` : ev.url}</span>
                  <ExternalLinkIcon />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
