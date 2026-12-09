// decision-form-screen.tsx – create/edit decision with 7-day drafts and selection links (DEC-1..4, STA-1..2,5, EDT-1, BIL-1).

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  DecisionCreate,
  DecisionUpdate,
  type DecisionStatus,
  type EvidenceLink,
  type FigmaLinkInput,
  type ProjectSummary,
} from '@ddl/shared';
import { useRouter } from '../App.js';
import { formatApiError } from '../api/client.js';
import type { SelectionNodeItem } from '../api/decision-types.js';
import {
  createDecision,
  getDecision,
  toCreatePayload,
  toUpdatePayload,
  updateDecision,
} from '../api/decisions.js';
import { getProject } from '../api/projects.js';
import { DecisionStatusFields } from '../components/decision-status-fields.js';
import {
  DecisionTextFields,
  INITIAL_TEXT_VALUES,
  type TextFieldKey,
} from '../components/decision-text-fields.js';
import { ErrorBanner } from '../components/error-banner.js';
import { EvidenceLinksEditor } from '../components/evidence-links-editor.js';
import { Spinner } from '../components/spinner.js';
import { ChevronLeftIcon } from '../components/ui-icons.js';
import { useAuth } from '../hooks/use-auth.js';
import { useDecisionDraft, type DecisionDraftData } from '../hooks/use-decision-draft.js';
import { usePluginMessage } from '../hooks/use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

type Props =
  | { mode: 'create'; projectId: string; decisionId?: undefined }
  | { mode: 'edit'; projectId: string; decisionId: string };

export function DecisionFormScreen(props: Props) {
  const { token, userId } = useAuth();
  const { navigate } = useRouter();
  const isCreate = props.mode === 'create';

  const [loading, setLoading] = useState(!isCreate);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [currentFileKey, setCurrentFileKey] = useState<string | null>(null);
  const [originalStatus, setOriginalStatus] = useState<DecisionStatus>('PROPOSED');

  const [title, setTitle] = useState('');
  const [textValues, setTextValues] = useState<Record<TextFieldKey, string>>(INITIAL_TEXT_VALUES);
  const [status, setStatus] = useState<DecisionStatus>('PROPOSED');
  const [statusReason, setStatusReason] = useState('');
  const [decidedAtDate, setDecidedAtDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evidenceLinks, setEvidenceLinks] = useState<EvidenceLink[]>([]);
  const [links, setLinks] = useState<FigmaLinkInput[]>([]);

  const handleRestoreDraft = useCallback((d: DecisionDraftData) => {
    setTitle(d.title);
    setTextValues({
      context: d.context,
      decisionMade: d.decisionMade,
      rationale: d.rationale,
      alternatives: d.alternatives,
      rejectionReason: d.rejectionReason,
      evidence: d.evidence,
      constraints: d.constraints,
    });
    setStatus(d.status);
    setDecidedAtDate(d.decidedAtDate);
    setEvidenceLinks(d.evidenceLinks);
    setLinks(d.links);
  }, []);

  const { draftLoaded, draftRestored, saveDraft, clearDraft } = useDecisionDraft({
    enabled: isCreate,
    userId,
    projectId: props.projectId,
    onRestore: handleRestoreDraft,
  });

  useEffect(() => {
    if (!isCreate || !draftLoaded) return;
    if (
      title.length > 0 ||
      evidenceLinks.length > 0 ||
      links.length > 0 ||
      Object.values(textValues).some((v) => v.length > 0)
    ) {
      saveDraft({ title, ...textValues, status, decidedAtDate, evidenceLinks, links });
    }
  }, [
    isCreate,
    draftLoaded,
    title,
    textValues,
    status,
    decidedAtDate,
    evidenceLinks,
    links,
    saveDraft,
  ]);

  useEffect(() => {
    if (token === null) return;
    sendToMain({ type: 'file:info' });
    void getProject(props.projectId, token).then((res) => {
      if (res.ok) setProject(res.data);
    });
    if (props.mode !== 'edit') return;

    setLoading(true);
    void getDecision(props.decisionId, token).then((res) => {
      setLoading(false);
      if (!res.ok) {
        setLoadError(res.code === 'NOT_FOUND' ? 'Decision no longer exists.' : formatApiError(res));
        return;
      }
      const d = res.data;
      setOriginalStatus(d.status);
      setTitle(d.title);
      setStatus(d.status);
      setDecidedAtDate(d.decidedAt.slice(0, 10));
      setEvidenceLinks(Array.isArray(d.evidenceLinks) ? d.evidenceLinks : []);
      setTextValues({
        context: d.context ?? '',
        decisionMade: d.decisionMade ?? '',
        rationale: d.rationale ?? '',
        alternatives: d.alternatives ?? '',
        rejectionReason: d.rejectionReason ?? '',
        evidence: d.evidence ?? '',
        constraints: d.constraints ?? '',
      });
    });
  }, [token, props.projectId, props.mode, props.decisionId]);

  usePluginMessage(
    'file:info',
    useCallback((msg) => setCurrentFileKey(msg.fileKey), []),
  );

  const isDifferentFile =
    currentFileKey !== null &&
    project !== null &&
    project.figmaFileKey !== null &&
    project.figmaFileKey !== currentFileKey;

  const needsStatusReason =
    !isCreate && status !== originalStatus && (status === 'REVISITED' || status === 'SUPERSEDED');

  const handleAttachNodes = (nodes: SelectionNodeItem[]) => {
    if (!currentFileKey) return;
    setLinks((prev) => {
      const next = [...prev];
      const existing = new Set(prev.map((l) => `${l.fileKey}\0${l.nodeId}`));
      for (const n of nodes) {
        if (next.length >= 20) break;
        const key = `${currentFileKey}\0${n.nodeId}`;
        if (existing.has(key)) continue;
        existing.add(key);
        next.push({
          fileKey: currentFileKey,
          pageId: n.pageId,
          nodeId: n.nodeId,
          nodeName: n.nodeName.slice(0, 200),
          nodeType: n.nodeType.slice(0, 40),
        });
      }
      return next;
    });
  };

  const handleDiscardDraft = () => {
    clearDraft();
    setTitle('');
    setTextValues(INITIAL_TEXT_VALUES);
    setStatus('PROPOSED');
    setEvidenceLinks([]);
    setLinks([]);
  };

  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    if (token === null || submitting) return;
    setFormError(null);
    setFieldErrors({});

    if (needsStatusReason && statusReason.trim().length < 5) {
      return setFieldErrors({ statusReason: 'Enter a reason of at least 5 characters.' });
    }

    const values = {
      title,
      ...textValues,
      status,
      decidedAtDate,
      evidenceLinks,
      links,
      statusReason,
    };
    const parsed = isCreate
      ? DecisionCreate.safeParse(toCreatePayload(values))
      : DecisionUpdate.safeParse(toUpdatePayload(values, needsStatusReason));
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return setFieldErrors({
        [String(first?.path[0] ?? 'title')]: first?.message ?? 'Invalid input',
      });
    }

    setSubmitting(true);
    const res =
      props.mode === 'create'
        ? await createDecision(props.projectId, parsed.data as DecisionCreate, token)
        : await updateDecision(props.decisionId, parsed.data as DecisionUpdate, token);
    setSubmitting(false);

    if (!res.ok) {
      if (res.code === 'VALIDATION' && res.fields) setFieldErrors(res.fields);
      else setFormError(formatApiError(res));
      return;
    }
    if (isCreate) clearDraft();
    navigate({ name: 'decision-detail', projectId: props.projectId, decisionId: res.data.id });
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

  if (loadError !== null) {
    return (
      <main className="plugin-shell">
        <div className="plugin-centered">
          <ErrorBanner message={loadError} />
          <button
            type="button"
            className="plugin-btn-secondary"
            onClick={() => navigate({ name: 'decision-list', projectId: props.projectId })}
          >
            Back to log
          </button>
        </div>
      </main>
    );
  }

  const backTarget =
    props.mode === 'edit'
      ? {
          name: 'decision-detail' as const,
          projectId: props.projectId,
          decisionId: props.decisionId,
        }
      : { name: 'decision-list' as const, projectId: props.projectId };

  return (
    <form className="plugin-shell" onSubmit={(e) => void submitForm(e)}>
      <header className="plugin-header">
        <div className="plugin-header-left">
          <button
            type="button"
            className="plugin-btn-ghost plugin-back-btn"
            onClick={() => navigate(backTarget)}
          >
            <ChevronLeftIcon />
            Back
          </button>
          <h1 className="plugin-title">{isCreate ? 'New decision' : 'Edit decision'}</h1>
        </div>
      </header>

      <section className="plugin-body">
        {formError !== null && <ErrorBanner message={formError} />}
        {isCreate && draftRestored && (
          <div className="plugin-draft-bar">
            <span>Draft restored.</span>
            <button
              type="button"
              className="plugin-btn-ghost-danger plugin-btn-sm"
              onClick={handleDiscardDraft}
            >
              Discard draft
            </button>
          </div>
        )}

        <DecisionStatusFields
          isCreate={isCreate}
          originalStatus={originalStatus}
          title={title}
          onTitleChange={setTitle}
          status={status}
          onStatusChange={setStatus}
          decidedAtDate={decidedAtDate}
          onDateChange={setDecidedAtDate}
          needsStatusReason={needsStatusReason}
          statusReason={statusReason}
          onStatusReasonChange={setStatusReason}
          fieldErrors={fieldErrors}
          isDifferentFile={isDifferentFile}
          links={links}
          onAttachNodes={handleAttachNodes}
          onRemoveLink={(nodeId) => setLinks((prev) => prev.filter((l) => l.nodeId !== nodeId))}
        />

        <DecisionTextFields
          values={textValues}
          onChange={(key, val) => setTextValues((prev) => ({ ...prev, [key]: val }))}
        />

        <EvidenceLinksEditor
          items={evidenceLinks}
          onChange={setEvidenceLinks}
          fieldError={fieldErrors['evidenceLinks']}
        />
      </section>

      <footer className="plugin-footer">
        <button
          type="button"
          className="plugin-btn-secondary"
          disabled={submitting}
          onClick={() => navigate(backTarget)}
        >
          Cancel
        </button>
        <button type="submit" className="plugin-btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : 'Save decision'}
        </button>
      </footer>
    </form>
  );
}
