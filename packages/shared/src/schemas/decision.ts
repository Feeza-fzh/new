// DEC-1..DEC-4, FIG-1..FIG-5, FIG-7, STA-1..STA-5, LOG-1..LOG-5, DET-1, EDT-1, EDT-2, N-24, N-25, N-30, PRD 7.5.
import { z } from 'zod';

export const DecisionStatus = z.enum(['PROPOSED', 'ACCEPTED', 'REVISITED', 'SUPERSEDED']);
export type DecisionStatus = z.infer<typeof DecisionStatus>;

export const RevisionType = z.enum([
  'CREATED',
  'EDITED',
  'STATUS_CHANGED',
  'LINK_ADDED',
  'LINK_REMOVED',
  'LINK_RELINKED',
]);
export type RevisionType = z.infer<typeof RevisionType>;

const text = z.string().max(5000);

export const FrameNodeType = z.enum(['FRAME', 'COMPONENT', 'COMPONENT_SET', 'SECTION']);
export type FrameNodeType = z.infer<typeof FrameNodeType>;

export const FigmaLinkInput = z.object({
  fileKey: z.string().min(1),
  pageId: z.string().min(1),
  nodeId: z.string().min(1),
  nodeName: z.string().max(200),
  nodeType: FrameNodeType,
});
export type FigmaLinkInput = z.infer<typeof FigmaLinkInput>;

export const EvidenceLink = z.object({
  url: z
    .string()
    .url()
    .refine((u) => /^https?:\/\//.test(u), 'URL must start with http:// or https://'),
  label: z.string().max(100).optional(),
});
export type EvidenceLink = z.infer<typeof EvidenceLink>;

export const DecisionCreate = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  context: text.optional(),
  decisionMade: text.optional(),
  rationale: text.optional(),
  alternatives: text.optional(),
  rejectionReason: text.optional(),
  evidence: text.optional(),
  evidenceLinks: z.array(EvidenceLink).max(10).default([]),
  constraints: text.optional(),
  decidedAt: z.string().datetime().optional(),
  status: DecisionStatus.default('PROPOSED'),
  // PO-approved override of DEC-1/N-30: every new decision must link to >= 1 specific frame.
  links: z.array(FigmaLinkInput).min(1, 'Select at least one frame from this Figma file').max(20),
});
export type DecisionCreate = z.infer<typeof DecisionCreate>;

// N-24: statusReason length (>= 5 when changing to REVISITED or SUPERSEDED) is checked
// in the service layer, never in this Zod schema.
// N-25: Never include links or replacedByDecisionId in DecisionUpdate.
export const DecisionUpdate = DecisionCreate.omit({ links: true })
  .partial()
  .extend({
    context: text.nullable().optional(),
    decisionMade: text.nullable().optional(),
    rationale: text.nullable().optional(),
    alternatives: text.nullable().optional(),
    rejectionReason: text.nullable().optional(),
    evidence: text.nullable().optional(),
    evidenceLinks: z.array(EvidenceLink).max(10).optional(),
    constraints: text.nullable().optional(),
    status: DecisionStatus.optional(),
    statusReason: z.string().trim().max(1000).optional(),
  });
export type DecisionUpdate = z.infer<typeof DecisionUpdate>;

export const DecisionScope = z.enum(['all', 'frame']);
export type DecisionScope = z.infer<typeof DecisionScope>;

export const DecisionListQuery = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.array(DecisionStatus).optional(),
  scope: DecisionScope.default('all'),
  nodeId: z.string().trim().min(1).max(200).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});
export type DecisionListQuery = z.infer<typeof DecisionListQuery>;

export const LinksAddInput = z.object({
  links: z.array(FigmaLinkInput).min(1).max(20),
});
export type LinksAddInput = z.infer<typeof LinksAddInput>;

export const LinkRelinkInput = FigmaLinkInput;
export type LinkRelinkInput = z.infer<typeof LinkRelinkInput>;

export const SupersedeInput = z.object({
  replacedByDecisionId: z.string().min(1).nullable().optional(),
  statusReason: z.string().trim().max(1000).optional(),
});
export type SupersedeInput = z.infer<typeof SupersedeInput>;
