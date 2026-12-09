// project-form-screen.tsx – create, edit, and relink a project (PRJ-1, PRJ-4, PRJ-5, BIL-1).
// N-01, N-30: server enforces free limits and field rules; UI shows inline errors.
// On PLAN_LIMIT (402): show plain limit message with no upgrade link or price (checkout out of scope).

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ProjectCreate, ProjectType, type ProjectSummary } from '@ddl/shared';
import { useRouter } from '../App.js';
import { formatApiError } from '../api/client.js';
import { createProject, getProject, updateProject } from '../api/projects.js';
import { ErrorBanner } from '../components/error-banner.js';
import { Spinner } from '../components/spinner.js';
import { ChevronLeftIcon } from '../components/ui-icons.js';
import { useAuth } from '../hooks/use-auth.js';
import { usePluginMessage } from '../hooks/use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

type Props =
  { mode: 'create'; projectId?: undefined } | { mode: 'edit' | 'relink'; projectId: string };

const PROJECT_TYPE_OPTIONS: Array<{ value: ProjectType; label: string }> = [
  { value: 'WEB_APP', label: 'Web app' },
  { value: 'MOBILE_APP', label: 'Mobile app' },
  { value: 'DESIGN_SYSTEM', label: 'Design system' },
  { value: 'MARKETING_SITE', label: 'Marketing site' },
  { value: 'OTHER', label: 'Other' },
];

export function ProjectFormScreen(props: Props) {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [loading, setLoading] = useState(props.mode !== 'create');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<ProjectType>('OTHER');
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [fileKey, setFileKey] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');

  const loadProject = useCallback(async () => {
    if (props.mode === 'create' || token === null) return;
    setLoading(true);
    setLoadError(null);
    const res = await getProject(props.projectId, token);
    setLoading(false);
    if (!res.ok) {
      setLoadError(res.code === 'NOT_FOUND' ? 'Project no longer exists.' : formatApiError(res));
      return;
    }
    setProject(res.data);
    setName(res.data.name);
    setDescription(res.data.description ?? '');
    setType(res.data.type);
  }, [props.mode, props.projectId, token]);

  useEffect(() => {
    sendToMain({ type: 'file:info' });
    void loadProject();
  }, [loadProject]);

  usePluginMessage(
    'file:info',
    useCallback((msg) => {
      setFileKey(msg.fileKey);
      setFileName(msg.fileName);
    }, []),
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (token === null || submitting) return;
    setFormError(null);
    setFieldErrors({});

    if (props.mode === 'relink') {
      if (!fileKey) return setFormError('Open Figma file key is not available yet.');
      setSubmitting(true);
      const res = await updateProject(
        props.projectId,
        { figmaFileKey: fileKey, figmaFileName: fileName || undefined },
        token,
      );
      setSubmitting(false);
      if (!res.ok) return setFormError(formatApiError(res));
      navigate({ name: 'project-list' });
      return;
    }

    const parsed = ProjectCreate.safeParse({
      name,
      description: description.length > 0 ? description : undefined,
      type,
      ...(props.mode === 'create' && fileKey
        ? { figmaFileKey: fileKey, figmaFileName: fileName || undefined }
        : {}),
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'name';
        if (!(key in nextErrors)) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    const res =
      props.mode === 'create'
        ? await createProject(parsed.data, token)
        : await updateProject(
            props.projectId,
            { name: parsed.data.name, description: description || null, type: parsed.data.type },
            token,
          );
    setSubmitting(false);

    if (!res.ok) {
      if (res.code === 'VALIDATION' && res.fields) setFieldErrors(res.fields);
      else
        setFormError(res.code === 'NOT_FOUND' ? 'Project no longer exists.' : formatApiError(res));
      return;
    }
    navigate({ name: 'project-list' });
  };

  const heading =
    props.mode === 'create'
      ? 'New project'
      : props.mode === 'edit'
        ? 'Edit project'
        : 'Relink project';

  if (loading) {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <Spinner label="Loading project..." />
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
              onClick={() => navigate({ name: 'project-list' })}
            >
              Back to projects
            </button>
            <button type="button" className="plugin-btn-primary" onClick={() => void loadProject()}>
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
            onClick={() => navigate({ name: 'project-list' })}
          >
            <ChevronLeftIcon />
            Back
          </button>
          <h1 className="plugin-title">{heading}</h1>
        </div>
      </header>

      <section className="plugin-body">
        {formError !== null && <ErrorBanner message={formError} />}

        {props.mode === 'relink' ? (
          <>
            <p className="plugin-subtitle">
              Relink <strong>{project?.name}</strong> to the currently open Figma file. Existing
              links keep their page and node IDs.
            </p>
            <div className="plugin-surface-subtle">
              <div className="plugin-field">
                <span className="plugin-section-heading">Previous file</span>
                <span>{project?.figmaFileName || project?.figmaFileKey || 'None'}</span>
              </div>
              <hr className="plugin-divider" />
              <div className="plugin-field">
                <span className="plugin-section-heading">Open file</span>
                <span>{fileName || fileKey || 'Detecting...'}</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="plugin-field">
              <label htmlFor="project-name" className="plugin-label">
                Project name
              </label>
              <input
                id="project-name"
                type="text"
                maxLength={80}
                placeholder="e.g. Checkout redesign"
                className="plugin-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {fieldErrors['name'] && (
                <span className="plugin-field-error">{fieldErrors['name']}</span>
              )}
            </div>

            <div className="plugin-field">
              <label htmlFor="project-type" className="plugin-label">
                Type
              </label>
              <select
                id="project-type"
                className="plugin-select"
                value={type}
                onChange={(e) => setType(ProjectType.parse(e.target.value))}
              >
                {PROJECT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="plugin-field">
              <label htmlFor="project-description" className="plugin-label">
                Description (optional)
              </label>
              <textarea
                id="project-description"
                rows={3}
                maxLength={500}
                placeholder="Short scope or context for this log"
                className="plugin-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {props.mode === 'create' && (
              <div className="plugin-surface-subtle">
                <span className="plugin-section-heading">Linked Figma file</span>
                <span className="plugin-caption">{fileName || fileKey || 'Detecting...'}</span>
              </div>
            )}
          </>
        )}
      </section>

      <footer className="plugin-footer">
        <button
          type="button"
          className="plugin-btn-secondary"
          disabled={submitting}
          onClick={() => navigate({ name: 'project-list' })}
        >
          Cancel
        </button>
        <button type="submit" className="plugin-btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : props.mode === 'relink' ? 'Confirm relink' : 'Save project'}
        </button>
      </footer>
    </form>
  );
}
