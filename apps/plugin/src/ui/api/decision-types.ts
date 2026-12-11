// decision-types.ts – TypeScript shapes returned by the /api/v1 decision, link, and revision endpoints.
// Inferred/composed from @ddl/shared primitives so plugin UI never imports from apps/web (A-04).

import type { DecisionStatus, EvidenceLink, FrameNodeType, RevisionType } from '@ddl/shared';

export type FigmaLinkItem = {
  id: string;
  decisionId: string;
  fileKey: string;
  pageId: string;
  nodeId: string;
  nodeName: string;
  nodeType: string;
  createdAt: string;
  updatedAt: string;
};

export type RevisionChange = {
  field: string;
  from: unknown;
  to: unknown;
};

export type DecisionRevisionItem = {
  id: string;
  decisionId: string;
  type: RevisionType;
  changes: RevisionChange[];
  reason: string | null;
  createdAt: string;
};

export type DecisionRef = {
  id: string;
  title: string;
};

export type DecisionSummaryItem = {
  id: string;
  projectId: string;
  title: string;
  context: string | null;
  decisionMade: string | null;
  rationale: string | null;
  alternatives: string | null;
  rejectionReason: string | null;
  evidence: string | null;
  evidenceLinks: EvidenceLink[];
  constraints: string | null;
  status: DecisionStatus;
  decidedAt: string;
  replacedById: string | null;
  replacedBy: DecisionRef | null;
  links: FigmaLinkItem[];
  createdAt: string;
  updatedAt: string;
};

export type DecisionDetailItem = DecisionSummaryItem & {
  replaces: DecisionRef[];
  revisions: DecisionRevisionItem[];
};

export type DecisionListResponse = {
  items: DecisionSummaryItem[];
  totalCount: number;
  nextCursor: string | null;
};

export type SelectionNodeItem = {
  nodeId: string;
  nodeName: string;
  nodeType: FrameNodeType;
  pageId: string;
  pageName: string;
};
