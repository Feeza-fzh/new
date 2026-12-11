// decision-form-screen.tsx – create/edit decision for selected frame(s) or overall Figma file (DEC-1..4, STA-1..2,5, EDT-1, BIL-1).

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  DecisionCreate,
  DecisionUpdate,
  type DecisionStatus,
  type EvidenceLink,
  type FigmaLinkInput,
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
import { DecisionStatusFields, type DecisionTarget } from '../components/decision-status-fields.js';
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
import { useFigmaFile } from '../hooks/use-figma-file.js';

type Props =
  | {
      mode: 'create';
      initialTarget?: DecisionTarget;
      isFirstDecision?: boolean;
      decisionId?: undefined;
    }
  | {
      mode: 'edit';
      decisionId: string;
      initialTarget?: undefined;
      isFirstDecision?: undefined;
    };

function toFigmaLinks(fileKey: string, nodes: SelectionNodeItem[]): FigmaLinkInput[] {
  const result: FigmaLinkInput[] = [];
  const seen = new Set<string>();
  for (const n of nodes) {
    if (result.length >= 20) break;
    if (seen.has(n.nodeId)) continue;
    seen.add(n.nodeId);
    result.push({
      fileKey,
      pageId: n.pageId,
      nodeId: n.nodeId,
      nodeName: n.nodeName.slice(0, 200),
      nodeType: n.nodeType.slice(0, 40),
    });
  }
  return result;
}

export function DecisionFormScreen(props: Props) {
  const { token, userId } = useAuth();
  const { fileKey, selectedNodes, ensureWorkspace, markFileHasDecisions } = useFigmaFile();
  const { navigate } = useRouter();
  const isCreate = props.mode === 'create';

  const [loading, setLoading] = useState(!isCreate);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [originalStatus, setOriginalStatus] = useState<DecisionStatus>('PROPOSED');
  const [target, setTarget] = useState<DecisionTarget>(() => {
    if (props.mode === 'create' && props.initialTarget) {
      return props.initialTarget;
    }
    return selectedNodes.length > 0 ? 'frame' : 'file';
  });

  const [title, setTitle] = useState('');
  const [textValues, setTextValues] = useState<Record<TextFieldKey, string>>(INITIAL_TEXT_VALUES);
  const [status, setStatus] = useState<DecisionStatus>('PROPOSED');
  const [statusReason, setStatusReason] = useState('');
  const [decidedAtDate, setDecidedAtDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evidenceLinks, setEvidenceLinks] = useState<EvidenceLink[]>([]);
  const [links, setLinks] = useState<FigmaLinkInput[]>([]);

  const autoLinkedRef = useRef(false);

  const handleRestoreDraft = useCallback((d: DecisionDraftData) => {
    autoLinkedRef.current = true;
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
    setTarget(d.links.length > 0 ? 'frame' : 'file');
  }, []);

  const { draftLoaded, draftRestored, saveDraft, clearDraft } = useDecisionDraft({
    enabled: isCreate,
    userId,
    fileKey,
    onRestore: handleRestoreDraft,
  });

  // Auto-prepopulate selected frame(s) on create when opening with an active canvas selection.
  useEffect(() => {
    if (!isCreate || !draftLoaded || autoLinkedRef.current) return;
    if (target === 'frame' && fileKey && selectedNodes.length > 0 && links.length === 0) {
      autoLinkedRef.current = true;
      setLinks(toFigmaLinks(fileKey, selectedNodes));
    }
  }, [isCreate, draftLoaded, target, fileKey, selectedNodes, links.length]);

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
    if (token === null || props.mode !== 'edit') return;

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
  }, [token, props.mode, props.decisionId]);

  const needsStatusReason =
    !isCreate && status !== originalStatus && (status === 'REVISITED' || status === 'SUPERSEDED');

  const handleTargetChange = (nextTarget: DecisionTarget) => {
    autoLinkedRef.current = true;
    setTarget(nextTarget);
    if (nextTarget === 'file') {
      setLinks([]);
    } else if (fileKey && selectedNodes.length > 0 && links.length === 0) {
      setLinks(toFigmaLinks(fileKey, selectedNodes));
    }
  };

  const handleAttachNodes = (nodes: SelectionNodeItem[]) => {
    if (!fileKey) return;
    autoLinkedRef.current = true;
    setTarget('frame');
    setLinks((prev) => {
      const next = [...prev];
      const existing = new Set(prev.map((l) => `${l.fileKey}\0${l.nodeId}`));
      for (const n of nodes) {
        if (next.length >= 20) break;
        const key = `${fileKey}\0${n.nodeId}`;
        if (existing.has(key)) continue;
        existing.add(key);
        next.push({
          fileKey,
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
    setTarget(selectedNodes.length > 0 ? 'frame' : 'file');
  };

  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    if (token === null || submitting) return;
    setFormError(null);
    setFieldErrors({});

    if (needsStatusReason && statusReason.trim().length < 5) {
      return setFieldErrors({ statusReason: 'Enter a reason of at least 5 characters.' });
    }

    const effectiveLinks = target === 'file' ? [] : links;
    const values = {
      title,
      ...textValues,
      status,
      decidedAtDate,
      evidenceLinks,
      links: effectiveLinks,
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
    let res;
    if (props.mode === 'create') {
      const ws = await ensureWorkspace();
      if (!ws.ok) {
        setSubmitting(false);
        setFormError(ws.error);
        return;
      }
      res = await createDecision(ws.workspaceId, parsed.data as DecisionCreate, token);
    } else {
      res = await updateDecision(props.decisionId, parsed.data as DecisionUpdate, token);
    }
    setSubmitting(false);

    if (!res.ok) {
      if (res.code === 'VALIDATION' && res.fields) setFieldErrors(res.fields);
      else setFormError(formatApiError(res));
      return;
    }
    if (isCreate) {
      clearDraft();
      markFileHasDecisions();
    }
    if (props.mode === 'create' && props.isFirstDecision) {
      navigate({ name: 'decision-list' });
      return;
    }
    navigate({ name: 'decision-detail', decisionId: res.data.id });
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
            onClick={() => navigate({ name: 'decision-list' })}
          >
            Back to log
          </button>
        </div>
      </main>
    );
  }

  let backTarget:
    | { readonly name: 'decision-detail'; readonly decisionId: string }
    | { readonly name: 'first-decision' }
    | { readonly name: 'decision-list' } = { name: 'decision-list' };
  if (props.mode === 'edit') {
    backTarget = { name: 'decision-detail', decisionId: props.decisionId };
  } else if (props.isFirstDecision) {
    backTarget = { name: 'first-decision' };
  }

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
          target={target}
          onTargetChange={handleTargetChange}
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
