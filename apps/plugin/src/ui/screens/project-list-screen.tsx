// project-list-screen.tsx – list, edit, relink, and delete projects (PRJ-2, PRJ-3, PRJ-5, UI-1).
// N-40: deleting a project requires typing its exact name.
// AUTH-3, N-15: sign out revokes token and clears local storage + drafts.

import { useCallback, useEffect, useState } from 'react';
import type { ProjectSummary, ProjectType } from '@ddl/shared';
import { useRouter } from '../App.js';
import { apiDelete, apiGet, formatApiError } from '../api/client.js';
import { ErrorBanner } from '../components/error-banner.js';
import { Spinner } from '../components/spinner.js';
import { FolderEmptyIcon } from '../components/ui-icons.js';
import { ViewToggle, type ProjectViewMode } from '../components/view-toggle.js';
import { useAuth } from '../hooks/use-auth.js';
import { usePluginMessage } from '../hooks/use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  WEB_APP: 'Web app',
  MOBILE_APP: 'Mobile app',
  DESIGN_SYSTEM: 'Design system',
  MARKETING_SITE: 'Marketing site',
  OTHER: 'Other',
};

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; projects: ProjectSummary[] };

type ConfirmDelete = { projectId: string; projectName: string; input: string };

export function ProjectListScreen() {
  const { token, signOut } = useAuth();
  const { navigate } = useRouter();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [viewMode, setViewMode] = useState<ProjectViewMode>('list');
  const [currentFileKey, setCurrentFileKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDelete | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    if (token === null) {
      return;
    }
    setState({ kind: 'loading' });
    const result = await apiGet<{ items: ProjectSummary[] }>('/api/v1/projects', token);
    if (!result.ok) {
      setState({ kind: 'error', message: formatApiError(result) });
      return;
    }
    setState({ kind: 'loaded', projects: result.data.items });
  }, [token]);

  useEffect(() => {
    void loadProjects();
    sendToMain({ type: 'file:info' });
  }, [loadProjects]);

  usePluginMessage(
    'file:info',
    useCallback((msg) => {
      setCurrentFileKey(msg.fileKey);
    }, []),
  );

  const handleConfirmDelete = async () => {
    if (confirmDelete === null || token === null) {
      return;
    }
    if (confirmDelete.input !== confirmDelete.projectName) {
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    const res = await apiDelete<void>(`/api/v1/projects/${confirmDelete.projectId}`, token);
    setDeleting(false);

    if (!res.ok) {
      setDeleteError(formatApiError(res));
      return;
    }

    setConfirmDelete(null);
    void loadProjects();
  };

  if (state.kind === 'loading') {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <Spinner label="Loading projects..." />
        </div>
      </main>
    );
  }

  if (state.kind === 'error') {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <ErrorBanner message={state.message} />
          <div className="plugin-row">
            <button
              type="button"
              className="plugin-btn-primary"
              onClick={() => void loadProjects()}
            >
              Retry
            </button>
            <button type="button" className="plugin-btn-secondary" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="plugin-shell">
      <header className="plugin-header">
        <h1 className="plugin-title">Projects</h1>
        <div className="plugin-header-actions">
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <button type="button" className="plugin-btn-secondary" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </header>

      <section
        className={
          state.projects.length > 0 && viewMode === 'list'
            ? 'plugin-body plugin-body-flush'
            : 'plugin-body'
        }
        aria-label="Projects list"
      >
        {state.projects.length === 0 ? (
          <div
            className={
              viewMode === 'grid' ? 'plugin-projects-empty-grid' : 'plugin-projects-empty-list'
            }
          >
            <span className="plugin-empty-icon">
              <FolderEmptyIcon />
            </span>
            <p className="plugin-subtitle">No projects yet</p>
            <button
              type="button"
              className="plugin-btn-primary"
              onClick={() => navigate({ name: 'project-create' })}
            >
              + New Project
            </button>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? 'plugin-projects-grid' : 'plugin-projects-list'}>
            {state.projects.map((project) => {
              const isDifferentFile =
                currentFileKey !== null &&
                project.figmaFileKey !== null &&
                project.figmaFileKey !== currentFileKey;

              return (
                <article
                  key={project.id}
                  className={viewMode === 'grid' ? 'plugin-card' : 'plugin-list-item'}
                >
                  <div className="plugin-item-meta">
                    <button
                      type="button"
                      className="plugin-item-title-btn"
                      onClick={() => navigate({ name: 'decision-list', projectId: project.id })}
                    >
                      {project.name}
                    </button>
                    {isDifferentFile && <span className="plugin-badge-warn">Different file</span>}
                  </div>
                  <p className="plugin-caption">
                    {PROJECT_TYPE_LABELS[project.type]} &middot; {project.decisionCount}{' '}
                    {project.decisionCount === 1 ? 'decision' : 'decisions'}
                  </p>
                  {project.description && <p className="plugin-subtitle">{project.description}</p>}
                  <div className="plugin-item-actions">
                    <button
                      type="button"
                      className="plugin-btn-secondary plugin-btn-sm"
                      onClick={() => navigate({ name: 'decision-list', projectId: project.id })}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="plugin-btn-ghost plugin-btn-sm"
                      onClick={() => navigate({ name: 'project-edit', projectId: project.id })}
                    >
                      Edit
                    </button>
                    {isDifferentFile && (
                      <button
                        type="button"
                        className="plugin-btn-ghost plugin-btn-sm"
                        onClick={() => navigate({ name: 'project-relink', projectId: project.id })}
                      >
                        Relink
                      </button>
                    )}
                    <button
                      type="button"
                      className="plugin-btn-ghost-danger plugin-btn-sm"
                      onClick={() => {
                        setDeleteError(null);
                        setConfirmDelete({
                          projectId: project.id,
                          projectName: project.name,
                          input: '',
                        });
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
            {viewMode === 'grid' ? (
              <button
                type="button"
                className="plugin-new-project-grid-btn"
                onClick={() => navigate({ name: 'project-create' })}
              >
                + New Project
              </button>
            ) : (
              <div className="plugin-projects-list-footer">
                <button
                  type="button"
                  className="plugin-btn-primary plugin-full-width"
                  onClick={() => navigate({ name: 'project-create' })}
                >
                  + New Project
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {confirmDelete !== null && (
        <div
          className="plugin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Delete project"
        >
          <div className="plugin-modal-card">
            <h2 className="plugin-title">Delete project</h2>
            <p className="plugin-subtitle">
              Type <strong>{confirmDelete.projectName}</strong> to confirm deletion. This deletes
              all decisions, links, and revisions in this project.
            </p>
            {deleteError !== null && <ErrorBanner message={deleteError} />}
            <input
              type="text"
              className="plugin-input"
              aria-label="Confirm project name"
              value={confirmDelete.input}
              onChange={(e) => setConfirmDelete({ ...confirmDelete, input: e.target.value })}
              placeholder={confirmDelete.projectName}
            />
            <div className="plugin-modal-actions">
              <button
                type="button"
                className="plugin-btn-secondary"
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="plugin-btn-danger"
                disabled={confirmDelete.input !== confirmDelete.projectName || deleting}
                onClick={() => void handleConfirmDelete()}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
