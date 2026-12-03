// revision-history-section.tsx – render decision revisions newest first (STA-4).

import type { DecisionRevisionItem } from '../api/decision-types.js';

export function RevisionHistorySection({ revisions }: { revisions: DecisionRevisionItem[] }) {
  return (
    <>
      <hr className="plugin-divider" />
      <span className="plugin-label">Revision history ({revisions.length})</span>
      {revisions.map((rev) => (
        <div key={rev.id} className="plugin-card">
          <div className="plugin-row">
            <span className="plugin-label">{rev.type}</span>
            <span className="plugin-caption">{rev.createdAt.slice(0, 19).replace('T', ' ')}</span>
          </div>
          {rev.reason && <p className="plugin-caption">Reason: {rev.reason}</p>}
          {Array.isArray(rev.changes) &&
            rev.changes.map((c, idx) => (
              <p key={`${rev.id}-${c.field}-${idx}`} className="plugin-caption">
                {c.field}: {String(c.from ?? 'empty')} &rarr; {String(c.to ?? 'empty')}
              </p>
            ))}
        </div>
      ))}
    </>
  );
}
