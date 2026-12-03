/**
 * Single diff helper for DecisionRevision rows (A-09, EDT-1, N-23).
 */
import type { Decision } from '@prisma/client';
import type { DecisionUpdate } from '@ddl/shared';

export type RevisionFieldChange = {
  readonly field: string;
  readonly from: unknown;
  readonly to: unknown;
};

const TEXT_FIELDS = [
  'title',
  'context',
  'decisionMade',
  'rationale',
  'alternatives',
  'rejectionReason',
  'evidence',
  'constraints',
] as const;

export function computeDecisionFieldChanges(
  existing: Decision,
  input: DecisionUpdate,
): RevisionFieldChange[] {
  const changes: RevisionFieldChange[] = [];

  for (const field of TEXT_FIELDS) {
    const nextValue = input[field];
    if (nextValue === undefined) {
      continue;
    }
    const prevValue = existing[field];
    if (nextValue !== prevValue) {
      changes.push({ field, from: prevValue, to: nextValue });
    }
  }

  if (input.evidenceLinks !== undefined) {
    const prevJson = JSON.stringify(existing.evidenceLinks);
    const nextJson = JSON.stringify(input.evidenceLinks);
    if (prevJson !== nextJson) {
      changes.push({
        field: 'evidenceLinks',
        from: existing.evidenceLinks,
        to: input.evidenceLinks,
      });
    }
  }

  if (input.decidedAt !== undefined) {
    const nextDate = new Date(input.decidedAt);
    if (nextDate.getTime() !== existing.decidedAt.getTime()) {
      changes.push({
        field: 'decidedAt',
        from: existing.decidedAt.toISOString(),
        to: nextDate.toISOString(),
      });
    }
  }

  return changes;
}
