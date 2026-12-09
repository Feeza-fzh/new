// revision-history-section.tsx – render decision revisions newest first (STA-4).

import type { DecisionRevisionItem } from '../api/decision-types.js';

export function RevisionHistorySection({ revisions }: { revisions: DecisionRevisionItem[] }) {
  return (
    <div className="plugin-detail-section">
      <hr className="plugin-divider" />
      <span className="plugin-section-heading">Revision history ({revisions.length})</span>
      {revisions.length > 0 && (
        <div className="plugin-timeline">
          {revisions.map((rev) => (
            <div key={rev.id} className="plugin-timeline-item">
              <div className="plugin-row-between">
                <span className="plugin-rev-badge">{rev.type}</span>
                <span className="plugin-caption">
                  {rev.createdAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
              {rev.reason && <p className="plugin-caption">Reason: {rev.reason}</p>}
              {Array.isArray(rev.changes) &&
                rev.changes.map((c, idx) => (
                  <p key={`${rev.id}-${c.field}-${idx}`} className="plugin-diff-line">
                    {c.field}: {String(c.from ?? 'empty')} &rarr; {String(c.to ?? 'empty')}
                  </p>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
