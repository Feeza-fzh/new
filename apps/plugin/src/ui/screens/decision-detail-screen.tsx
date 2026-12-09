// decision-detail-screen.tsx – view decision fields, Figma links, revisions, and delete (DET-1, STA-3,4, EDT-2, N-28, N-40).

import { useCallback, useEffect, useState } from 'react';
import type { ProjectSummary } from '@ddl/shared';
import { useRouter } from '../App.js';
import { formatApiError } from '../api/client.js';
import type { DecisionDetailItem, SelectionNodeItem } from '../api/decision-types.js';
import {
  addDecisionLinks,
  deleteDecision,
  getDecision,
  relinkFigmaLink,
  removeFigmaLink,
} from '../api/decisions.js';
import { getProject } from '../api/projects.js';
import { DecisionDetailBody } from '../components/decision-detail-body.js';
import { ErrorBanner } from '../components/error-banner.js';
import { FigmaLinksSection } from '../components/figma-links-section.js';
import { RevisionHistorySection } from '../components/revision-history-section.js';
import { Spinner } from '../components/spinner.js';
import { ChevronLeftIcon } from '../components/ui-icons.js';
import { useAuth } from '../hooks/use-auth.js';
import { usePluginMessage } from '../hooks/use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

export function DecisionDetailScreen({
  projectId,
  decisionId,
}: {
  projectId: string;
  decisionId: string;
}) {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [decision, setDecision] = useState<DecisionDetailItem | null>(null);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [currentFileKey, setCurrentFileKey] = useState<string | null>(null);
  const [selectedNodes, setSelectedNodes] = useState<SelectionNodeItem[]>([]);
  const [pendingNavLinkId, setPendingNavLinkId] = useState<string | null>(null);
  const [missingLinkIds, setMissingLinkIds] = useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    if (token === null) return;
    setLoading(true);
    setError(null);
    const [decRes, projRes] = await Promise.all([
      getDecision(decisionId, token),
      getProject(projectId, token),
    ]);
    setLoading(false);
    if (!decRes.ok) {
      setError(decRes.code === 'NOT_FOUND' ? 'Decision no longer exists.' : formatApiError(decRes));
      return;
    }
    setDecision(decRes.data);
    if (projRes.ok) setProject(projRes.data);
  }, [token, decisionId, projectId]);

  useEffect(() => {
    sendToMain({ type: 'file:info' });
    sendToMain({ type: 'selection:subscribe' });
    void loadDetail();
  }, [loadDetail]);

  usePluginMessage(
    'file:info',
    useCallback((msg) => setCurrentFileKey(msg.fileKey), []),
  );
  usePluginMessage(
    'selection:changed',
    useCallback((msg) => setSelectedNodes(msg.nodes), []),
  );
  usePluginMessage(
    'navigate:result',
    useCallback(
      (msg) => {
        if (pendingNavLinkId === null) return;
        // N-28, FIG-4: show "Node not found" on missing while keeping link intact.
        setMissingLinkIds((prev) => ({ ...prev, [pendingNavLinkId]: msg.result === 'missing' }));
        setPendingNavLinkId(null);
      },
      [pendingNavLinkId],
    ),
  );

  const isDifferentFile =
    currentFileKey !== null &&
    project !== null &&
    project.figmaFileKey !== null &&
    project.figmaFileKey !== currentFileKey;

  const handleAddLinks = async (nodes: SelectionNodeItem[]) => {
    if (token === null || !currentFileKey || busy) return;
    setActionError(null);
    setBusy(true);
    const res = await addDecisionLinks(
      decisionId,
      nodes.map((n) => ({
        fileKey: currentFileKey,
        pageId: n.pageId,
        nodeId: n.nodeId,
        nodeName: n.nodeName.slice(0, 200),
        nodeType: n.nodeType.slice(0, 40),
      })),
      token,
    );
    setBusy(false);
    if (!res.ok) return setActionError(formatApiError(res));
    void loadDetail();
  };

  const handleRelinkLink = async (linkId: string) => {
    const first = selectedNodes[0];
    if (token === null || !currentFileKey || !first || busy) return;
    setActionError(null);
    setBusy(true);
    const res = await relinkFigmaLink(
      linkId,
      {
        fileKey: currentFileKey,
        pageId: first.pageId,
        nodeId: first.nodeId,
        nodeName: first.nodeName.slice(0, 200),
        nodeType: first.nodeType.slice(0, 40),
      },
      token,
    );
    setBusy(false);
    if (!res.ok) return setActionError(formatApiError(res));
    setMissingLinkIds((prev) => ({ ...prev, [linkId]: false }));
    void loadDetail();
  };

  const handleRemoveLink = async (linkId: string) => {
    if (token === null || busy) return;
    setActionError(null);
    setBusy(true);
    const res = await removeFigmaLink(linkId, token);
    setBusy(false);
    if (!res.ok) return setActionError(formatApiError(res));
    void loadDetail();
  };

  const handleDeleteDecision = async () => {
    if (token === null || busy) return;
    setBusy(true);
    const res = await deleteDecision(decisionId, token);
    setBusy(false);
    setConfirmDelete(false);
    if (!res.ok) return setActionError(formatApiError(res));
    navigate({ name: 'decision-list', projectId });
  };

  if (loading) {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <Spinner label="Loading decision..." />
        </div>
      </main>
    );
  }

  if (error !== null || decision === null) {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <ErrorBanner message={error ?? 'Decision not found.'} />
          <div className="plugin-row">
            <button
              type="button"
              className="plugin-btn-secondary"
              onClick={() => navigate({ name: 'decision-list', projectId })}
            >
              Back to log
            </button>
            <button type="button" className="plugin-btn-primary" onClick={() => void loadDetail()}>
              Retry
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="plugin-shell">
      <header className="plugin-header">
        <div className="plugin-header-left">
          <button
            type="button"
            className="plugin-btn-ghost plugin-back-btn"
            onClick={() => navigate({ name: 'decision-list', projectId })}
          >
            <ChevronLeftIcon />
            Back
          </button>
        </div>
        <div className="plugin-header-actions">
          <button
            type="button"
            className="plugin-btn-secondary plugin-btn-sm"
            onClick={() => navigate({ name: 'decision-edit', projectId, decisionId })}
          >
            Edit
          </button>
          <button
            type="button"
            className="plugin-btn-secondary plugin-btn-sm"
            onClick={() => navigate({ name: 'decision-supersede', projectId, decisionId })}
          >
            Supersede
          </button>
          <button
            type="button"
            className="plugin-btn-ghost-danger plugin-btn-sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </button>
        </div>
      </header>

      <section className="plugin-body">
        {actionError !== null && <ErrorBanner message={actionError} />}

        <DecisionDetailBody
          decision={decision}
          onOpenDecision={(id) => navigate({ name: 'decision-detail', projectId, decisionId: id })}
        />

        <FigmaLinksSection
          links={decision.links}
          selectedNodes={selectedNodes}
          isDifferentFile={isDifferentFile}
          busy={busy}
          missingLinkIds={missingLinkIds}
          onNavigateLink={(link) => setPendingNavLinkId(link.id)}
          onAddLinks={(nodes) => void handleAddLinks(nodes)}
          onRelinkLink={(linkId) => void handleRelinkLink(linkId)}
          onRemoveLink={(linkId) => void handleRemoveLink(linkId)}
        />

        <RevisionHistorySection revisions={decision.revisions} />
      </section>

      {confirmDelete && (
        <div
          className="plugin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Delete decision"
        >
          <div className="plugin-modal-card">
            <h2 className="plugin-title">Delete decision</h2>
            <p className="plugin-subtitle">
              Delete <strong>{decision.title}</strong>? Any decision it replaced will be marked
              Revisited.
            </p>
            <div className="plugin-modal-actions">
              <button
                type="button"
                className="plugin-btn-secondary"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="plugin-btn-danger"
                disabled={busy}
                onClick={() => void handleDeleteDecision()}
              >
                {busy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
