// decisions.ts – decision, link, and supersede API wrappers inside apps/plugin/src/ui/api (A-01).

import type {
  DecisionCreate,
  DecisionScope,
  DecisionStatus,
  DecisionUpdate,
  EvidenceLink,
  FigmaLinkInput,
  LinkRelinkInput,
  SupersedeInput,
} from '@ddl/shared';
import { apiDelete, apiGet, apiPatch, apiPost, type ApiResult } from './client.js';
import type { DecisionDetailItem, DecisionListResponse, FigmaLinkItem } from './decision-types.js';

export function buildDecisionQueryString(opts: {
  q?: string;
  statuses?: DecisionStatus[];
  scope?: DecisionScope;
  nodeId?: string;
  from?: string;
  to?: string;
  order?: 'asc' | 'desc';
  cursor?: string | null;
  limit?: number;
}): string {
  const params = new URLSearchParams();
  params.set('order', opts.order ?? 'desc');
  params.set('limit', String(opts.limit ?? 25));
  if (opts.q && opts.q.trim().length > 0) params.set('q', opts.q.trim());
  if (opts.statuses && opts.statuses.length > 0) params.set('status', opts.statuses.join(','));
  if (opts.scope && opts.scope !== 'all') params.set('scope', opts.scope);
  if (opts.nodeId) params.set('nodeId', opts.nodeId);
  if (opts.from) params.set('from', `${opts.from}T00:00:00.000Z`);
  if (opts.to) params.set('to', `${opts.to}T23:59:59.999Z`);
  if (opts.cursor) params.set('cursor', opts.cursor);
  return params.toString();
}

export function listDecisions(
  projectId: string,
  queryString: string,
  token: string,
): Promise<ApiResult<DecisionListResponse>> {
  return apiGet<DecisionListResponse>(
    `/api/v1/projects/${projectId}/decisions?${queryString}`,
    token,
  );
}

export function getDecision(
  decisionId: string,
  token: string,
): Promise<ApiResult<DecisionDetailItem>> {
  return apiGet<DecisionDetailItem>(`/api/v1/decisions/${decisionId}`, token);
}

export function createDecision(
  projectId: string,
  input: DecisionCreate,
  token: string,
): Promise<ApiResult<DecisionDetailItem>> {
  return apiPost<DecisionDetailItem>(`/api/v1/projects/${projectId}/decisions`, input, token);
}

export function updateDecision(
  decisionId: string,
  input: DecisionUpdate,
  token: string,
): Promise<ApiResult<DecisionDetailItem>> {
  return apiPatch<DecisionDetailItem>(`/api/v1/decisions/${decisionId}`, input, token);
}

export function deleteDecision(decisionId: string, token: string): Promise<ApiResult<void>> {
  return apiDelete<void>(`/api/v1/decisions/${decisionId}`, token);
}

export function supersedeDecision(
  decisionId: string,
  input: SupersedeInput,
  token: string,
): Promise<ApiResult<DecisionDetailItem>> {
  return apiPost<DecisionDetailItem>(`/api/v1/decisions/${decisionId}/supersede`, input, token);
}

export function addDecisionLinks(
  decisionId: string,
  links: FigmaLinkInput[],
  token: string,
): Promise<ApiResult<{ items: FigmaLinkItem[] }>> {
  return apiPost<{ items: FigmaLinkItem[] }>(
    `/api/v1/decisions/${decisionId}/links`,
    { links },
    token,
  );
}

export function relinkFigmaLink(
  linkId: string,
  input: LinkRelinkInput,
  token: string,
): Promise<ApiResult<FigmaLinkItem>> {
  return apiPatch<FigmaLinkItem>(`/api/v1/links/${linkId}`, input, token);
}

export function removeFigmaLink(linkId: string, token: string): Promise<ApiResult<void>> {
  return apiDelete<void>(`/api/v1/links/${linkId}`, token);
}

export type DecisionFormValues = {
  title: string;
  context: string;
  decisionMade: string;
  rationale: string;
  alternatives: string;
  rejectionReason: string;
  evidence: string;
  constraints: string;
  status: DecisionStatus;
  decidedAtDate: string;
  evidenceLinks: EvidenceLink[];
  links: FigmaLinkInput[];
  statusReason?: string;
};

export function toCreatePayload(values: DecisionFormValues): Record<string, unknown> {
  const decidedAt = new Date(`${values.decidedAtDate}T12:00:00.000Z`).toISOString();
  return {
    title: values.title,
    ...(values.context ? { context: values.context } : {}),
    ...(values.decisionMade ? { decisionMade: values.decisionMade } : {}),
    ...(values.rationale ? { rationale: values.rationale } : {}),
    ...(values.alternatives ? { alternatives: values.alternatives } : {}),
    ...(values.rejectionReason ? { rejectionReason: values.rejectionReason } : {}),
    ...(values.evidence ? { evidence: values.evidence } : {}),
    ...(values.constraints ? { constraints: values.constraints } : {}),
    evidenceLinks: values.evidenceLinks,
    decidedAt,
    status: values.status,
    links: values.links,
  };
}

export function toUpdatePayload(
  values: DecisionFormValues,
  includeReason: boolean,
): Record<string, unknown> {
  const decidedAt = new Date(`${values.decidedAtDate}T12:00:00.000Z`).toISOString();
  return {
    title: values.title,
    context: values.context || null,
    decisionMade: values.decisionMade || null,
    rationale: values.rationale || null,
    alternatives: values.alternatives || null,
    rejectionReason: values.rejectionReason || null,
    evidence: values.evidence || null,
    constraints: values.constraints || null,
    evidenceLinks: values.evidenceLinks,
    decidedAt,
    status: values.status,
    ...(includeReason && values.statusReason ? { statusReason: values.statusReason.trim() } : {}),
  };
}
