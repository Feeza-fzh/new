// supersede-screen.tsx – mark a decision Superseded with an optional replacement from this Figma file (STA-2, STA-3, N-24, N-25).

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { SupersedeInput } from '@ddl/shared';
import { useRouter } from '../App.js';
import { formatApiError } from '../api/client.js';
import type { DecisionSummaryItem } from '../api/decision-types.js';
import { listDecisions, supersedeDecision } from '../api/decisions.js';
import { ErrorBanner } from '../components/error-banner.js';
import { Spinner } from '../components/spinner.js';
import { ChevronLeftIcon } from '../components/ui-icons.js';
import { useAuth } from '../hooks/use-auth.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';

export function SupersedeScreen({ decisionId }: { decisionId: string }) {
  const { token } = useAuth();
  const { workspaceId, workspaceReady } = useFigmaFile();
  const { navigate } = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<DecisionSummaryItem[]>([]);
  const [replacementId, setReplacementId] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCandidates = useCallback(async () => {
    if (token === null || !workspaceReady) {
      return;
    }
    if (workspaceId === null) {
      setCandidates([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const res = await listDecisions(workspaceId, 'limit=50', token);
    setLoading(false);
    if (!res.ok) {
      setLoadError(formatApiError(res));
      return;
    }
    // STA-3, N-25: same Figma file only, never the decision itself.
    setCandidates(res.data.items.filter((d) => d.id !== decisionId));
  }, [token, workspaceId, workspaceReady, decisionId]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (token === null || submitting) {
      return;
    }
    setError(null);

    if (statusReason.trim().length < 5) {
      setError('Status reason must be at least 5 characters.');
      return;
    }

    const parsed = SupersedeInput.safeParse({
      replacedByDecisionId: replacementId.length > 0 ? replacementId : null,
      statusReason: statusReason.trim(),
    });
    if (!parsed.success) {
      setError('Invalid supersede input.');
      return;
    }

    setSubmitting(true);
    const res = await supersedeDecision(decisionId, parsed.data, token);
    setSubmitting(false);

    if (!res.ok) {
      setError(formatApiError(res));
      return;
    }

    navigate({ name: 'decision-detail', decisionId });
  };

  if (loading) {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <Spinner label="Loading decisions..." />
        </div>
      </main>
    );
  }

  if (loadError !== null) {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <ErrorBanner message={loadError} />
          <div className="plugin-row">
            <button
              type="button"
              className="plugin-btn-secondary"
              onClick={() => navigate({ name: 'decision-detail', decisionId })}
            >
              Back
            </button>
            <button
              type="button"
              className="plugin-btn-primary"
              onClick={() => void loadCandidates()}
            >
              Retry
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <form className="plugin-shell" onSubmit={(e) => void handleSubmit(e)}>
      <header className="plugin-header">
        <div className="plugin-header-left">
          <button
            type="button"
            className="plugin-btn-ghost plugin-back-btn"
            onClick={() => navigate({ name: 'decision-detail', decisionId })}
          >
            <ChevronLeftIcon />
            Back
          </button>
          <h1 className="plugin-title">Supersede decision</h1>
        </div>
      </header>

      <section className="plugin-body">
        {error !== null && <ErrorBanner message={error} />}

        <div className="plugin-field">
          <label htmlFor="replacement-select" className="plugin-label">
            Replaced by (optional)
          </label>
          <select
            id="replacement-select"
            className="plugin-select"
            value={replacementId}
            onChange={(e) => setReplacementId(e.target.value)}
          >
            <option value="">None (no replacement decision)</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="plugin-field">
          <label htmlFor="supersede-reason" className="plugin-label">
            Reason for superseding (5+ characters)
          </label>
          <textarea
            id="supersede-reason"
            rows={3}
            maxLength={1000}
            className="plugin-textarea"
            placeholder="Explain why this decision is being superseded..."
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
          />
        </div>
      </section>

      <footer className="plugin-footer">
        <button
          type="button"
          className="plugin-btn-secondary"
          disabled={submitting}
          onClick={() => navigate({ name: 'decision-detail', decisionId })}
        >
          Cancel
        </button>
        <button type="submit" className="plugin-btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : 'Mark superseded'}
        </button>
      </footer>
    </form>
  );
}
