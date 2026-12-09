// decision-list-screen.tsx – searchable, filterable decision log with cursor pagination (LOG-1..LOG-6, PRJ-2).

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { DecisionStatus, ProjectSummary } from '@ddl/shared';
import { useRouter } from '../App.js';
import { apiGet, formatApiError } from '../api/client.js';
import type { DecisionListResponse, DecisionSummaryItem } from '../api/decision-types.js';
import { DecisionFilterBar } from '../components/decision-filter-bar.js';
import { ErrorBanner } from '../components/error-banner.js';
import { Spinner } from '../components/spinner.js';
import { StatusBadge } from '../components/status-badge.js';
import { ChevronLeftIcon, DocumentEmptyIcon } from '../components/ui-icons.js';
import { useAuth } from '../hooks/use-auth.js';
import { usePluginMessage } from '../hooks/use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; items: DecisionSummaryItem[]; totalCount: number; nextCursor: string | null };

function buildDecisionQuery(opts: {
  q: string;
  statuses: DecisionStatus[];
  from: string;
  to: string;
  order: 'asc' | 'desc';
  cursor?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set('order', opts.order);
  params.set('limit', '25');
  if (opts.q.trim().length > 0) params.set('q', opts.q.trim());
  if (opts.statuses.length > 0) params.set('status', opts.statuses.join(','));
  if (opts.from) params.set('from', `${opts.from}T00:00:00.000Z`);
  if (opts.to) params.set('to', `${opts.to}T23:59:59.999Z`);
  if (opts.cursor) params.set('cursor', opts.cursor);
  return params.toString();
}

export function DecisionListScreen({ projectId }: { projectId: string }) {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [currentFileKey, setCurrentFileKey] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [statuses, setStatuses] = useState<DecisionStatus[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [loadingMore, setLoadingMore] = useState(false);

  const hasFilters =
    appliedQuery.trim().length > 0 || statuses.length > 0 || fromDate !== '' || toDate !== '';

  const fetchDecisions = useCallback(
    async (cursor?: string | null) => {
      if (token === null) return;
      if (cursor) setLoadingMore(true);
      else setState({ kind: 'loading' });

      const qs = buildDecisionQuery({
        q: appliedQuery,
        statuses,
        from: fromDate,
        to: toDate,
        order,
        cursor,
      });
      const res = await apiGet<DecisionListResponse>(
        `/api/v1/projects/${projectId}/decisions?${qs}`,
        token,
      );
      if (cursor) setLoadingMore(false);

      if (!res.ok) {
        if (!cursor) setState({ kind: 'error', message: formatApiError(res) });
        return;
      }

      if (cursor) {
        setState((prev) =>
          prev.kind === 'loaded'
            ? {
                kind: 'loaded',
                items: [...prev.items, ...res.data.items],
                totalCount: res.data.totalCount,
                nextCursor: res.data.nextCursor,
              }
            : prev,
        );
      } else {
        setState({
          kind: 'loaded',
          items: res.data.items,
          totalCount: res.data.totalCount,
          nextCursor: res.data.nextCursor,
        });
      }
    },
    [token, projectId, appliedQuery, statuses, fromDate, toDate, order],
  );

  useEffect(() => {
    if (token === null) return;
    sendToMain({ type: 'file:info' });
    void apiGet<ProjectSummary>(`/api/v1/projects/${projectId}`, token).then((res) => {
      if (res.ok) setProject(res.data);
    });
  }, [token, projectId]);

  useEffect(() => {
    void fetchDecisions();
  }, [fetchDecisions]);

  usePluginMessage(
    'file:info',
    useCallback((msg) => setCurrentFileKey(msg.fileKey), []),
  );

  const toggleStatus = (target: DecisionStatus) => {
    setStatuses((prev) =>
      prev.includes(target) ? prev.filter((s) => s !== target) : [...prev, target],
    );
  };

  const clearFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setStatuses([]);
    setFromDate('');
    setToDate('');
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedQuery(searchInput);
  };

  const isDifferentFile =
    currentFileKey !== null &&
    project !== null &&
    project.figmaFileKey !== null &&
    project.figmaFileKey !== currentFileKey;

  return (
    <main className="plugin-shell">
      <header className="plugin-header">
        <div className="plugin-header-left">
          <button
            type="button"
            className="plugin-btn-ghost plugin-back-btn"
            onClick={() => navigate({ name: 'project-list' })}
          >
            <ChevronLeftIcon />
            Projects
          </button>
          <h1 className="plugin-title">{project?.name ?? 'Decision log'}</h1>
        </div>
        <button
          type="button"
          className="plugin-btn-primary"
          onClick={() => navigate({ name: 'decision-create', projectId })}
        >
          New decision
        </button>
      </header>

      <DecisionFilterBar
        isDifferentFile={isDifferentFile}
        onRelinkProject={() => navigate({ name: 'project-relink', projectId })}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        statuses={statuses}
        onToggleStatus={toggleStatus}
        fromDate={fromDate}
        onFromDateChange={setFromDate}
        toDate={toDate}
        onToDateChange={setToDate}
        order={order}
        onToggleOrder={() => setOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
        totalCount={state.kind === 'loaded' ? state.totalCount : null}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
      />

      <section
        className={
          state.kind === 'loaded' && state.items.length > 0
            ? 'plugin-body plugin-body-flush'
            : 'plugin-body'
        }
        aria-label="Decision results"
      >
        {state.kind === 'loading' && (
          <div className="plugin-centered">
            <Spinner label="Loading decisions..." />
          </div>
        )}

        {state.kind === 'error' && (
          <div className="plugin-centered">
            <ErrorBanner message={state.message} />
            <button
              type="button"
              className="plugin-btn-primary"
              onClick={() => void fetchDecisions()}
            >
              Retry
            </button>
          </div>
        )}

        {state.kind === 'loaded' && state.items.length === 0 && (
          <div className="plugin-centered">
            <span className="plugin-empty-icon">
              <DocumentEmptyIcon />
            </span>
            {hasFilters ? (
              <>
                <p className="plugin-subtitle">No decisions match these filters.</p>
                <button type="button" className="plugin-btn-secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <p className="plugin-subtitle">Record your first decision</p>
                <button
                  type="button"
                  className="plugin-btn-primary"
                  onClick={() => navigate({ name: 'decision-create', projectId })}
                >
                  Record decision
                </button>
              </>
            )}
          </div>
        )}

        {state.kind === 'loaded' && state.items.length > 0 && (
          <div className="plugin-list">
            {state.items.map((item) => (
              <article key={item.id} className="plugin-list-item">
                <div className="plugin-item-meta">
                  <StatusBadge status={item.status} />
                  <span className="plugin-caption">
                    {item.decidedAt.slice(0, 10)} &middot; {item.links.length}{' '}
                    {item.links.length === 1 ? 'link' : 'links'}
                  </span>
                </div>
                <button
                  type="button"
                  className="plugin-item-title-btn"
                  onClick={() =>
                    navigate({ name: 'decision-detail', projectId, decisionId: item.id })
                  }
                >
                  {item.title}
                </button>
                {item.replacedBy && (
                  <p className="plugin-caption">
                    Superseded by{' '}
                    <button
                      type="button"
                      className="plugin-btn-link"
                      onClick={() =>
                        navigate({
                          name: 'decision-detail',
                          projectId,
                          decisionId: item.replacedBy?.id ?? item.id,
                        })
                      }
                    >
                      {item.replacedBy.title}
                    </button>
                  </p>
                )}
              </article>
            ))}

            {state.nextCursor !== null && (
              <div className="plugin-projects-list-footer">
                <button
                  type="button"
                  className="plugin-btn-secondary plugin-full-width"
                  disabled={loadingMore}
                  onClick={() => void fetchDecisions(state.nextCursor)}
                >
                  {loadingMore ? 'Loading...' : 'Load more'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
