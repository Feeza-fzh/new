/**
 * Decision service mutations & queries (DEC-1..DEC-4, STA-1..STA-5, DET-1, EDT-1, EDT-2, BIL-1).
 *
 * Rules enforced (A-06):
 * - N-01, N-02: free decision limit (total across all projects) read from config() & user row locked.
 * - N-07: editing and deleting stay allowed even above free limits.
 * - N-11: every query scoped to signed-in userId; 404 for another user's resource.
 * - N-18: UsageEvent holds user, project, type, time only.
 * - N-23: DecisionRevision row written in the same transaction as every create/edit/status change.
 * - N-24: 5+ char reason required only when changing status to REVISITED or SUPERSEDED.
 * - N-25: free status movement; replacement set only via supersedeDecision; leaving SUPERSEDED clears replacedById.
 * - N-26: deleting a replacing decision sets older one to REVISITED with reason 'replacement deleted'.
 * - N-27: real deletes only.
 */
import type { DecisionStatus, Prisma } from '@prisma/client';
import {
  AppError,
  type DecisionCreate,
  type DecisionUpdate,
  type SupersedeInput,
} from '@ddl/shared';
import { config } from '../config';
import { db } from '../db';
import { logger } from '../logger';
import { computeDecisionFieldChanges } from './revision-diff';

const DECISION_DETAIL_INCLUDE = {
  links: { orderBy: { createdAt: 'asc' as const } },
  replacedBy: { select: { id: true, title: true } },
  replaces: { select: { id: true, title: true } },
  revisions: { orderBy: { createdAt: 'desc' as const } },
};

function assertValidInitialLinks(links: DecisionCreate['links']): void {
  // PO-approved override of DEC-1/N-30: every new decision must link to >= 1 specific frame.
  if (links.length === 0) {
    throw new AppError('VALIDATION', 'A decision must be linked to at least one frame', {
      links: 'Select at least one frame from this Figma file',
    });
  }
  const seen = new Set<string>();
  for (const link of links) {
    const key = `${link.fileKey}\0${link.nodeId}`;
    if (seen.has(key)) {
      throw new AppError('CONFLICT', 'Duplicate Figma node link in decision');
    }
    seen.add(key);
  }
}

export async function createDecision(options: {
  userId: string;
  projectId: string;
  input: DecisionCreate;
}) {
  assertValidInitialLinks(options.input.links);

  try {
    return await db.$transaction(async (tx) => {
      // BIL-1, N-02: lock User row before counting across all user projects.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${options.userId} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: options.userId } });

      // N-11: verify project belongs to user.
      const project = await tx.project.findFirst({
        where: { id: options.projectId, userId: options.userId },
      });
      if (!project) {
        throw new AppError('NOT_FOUND', 'Project not found');
      }

      if (project.figmaFileKey !== null) {
        const hasCrossFileLink = options.input.links.some(
          (l) => l.fileKey !== project.figmaFileKey,
        );
        if (hasCrossFileLink) {
          throw new AppError('VALIDATION', 'Linked frame must belong to the current Figma file', {
            links: 'Frames must belong to this Figma file',
          });
        }
      }

      if (user.plan === 'FREE') {
        const count = await tx.decision.count({ where: { userId: options.userId } });
        if (count >= config().FREE_TIER_MAX_DECISIONS) {
          throw new AppError('PLAN_LIMIT', 'Free plan decision limit reached');
        }
      }

      const created = await tx.decision.create({
        data: {
          projectId: project.id,
          userId: options.userId,
          title: options.input.title,
          context: options.input.context ?? null,
          decisionMade: options.input.decisionMade ?? null,
          rationale: options.input.rationale ?? null,
          alternatives: options.input.alternatives ?? null,
          rejectionReason: options.input.rejectionReason ?? null,
          evidence: options.input.evidence ?? null,
          evidenceLinks: options.input.evidenceLinks,
          constraints: options.input.constraints ?? null,
          status: options.input.status,
          decidedAt: options.input.decidedAt ? new Date(options.input.decidedAt) : new Date(),
          links: {
            create: options.input.links.map((l) => ({
              fileKey: l.fileKey,
              pageId: l.pageId,
              nodeId: l.nodeId,
              nodeName: l.nodeName,
              nodeType: l.nodeType,
            })),
          },
        },
      });

      // N-23: write initial CREATED revision row in the same transaction.
      await tx.decisionRevision.create({
        data: {
          decisionId: created.id,
          userId: options.userId,
          type: 'CREATED',
          changes: [],
        },
      });

      logger.info({
        userId: options.userId,
        projectId: project.id,
        decisionId: created.id,
        message: 'Decision created',
      });

      return tx.decision.findUniqueOrThrow({
        where: { id: created.id },
        include: DECISION_DETAIL_INCLUDE,
      });
    });
  } catch (error) {
    // Write LIMIT_HIT outside the rolled-back transaction (N-02, N-18).
    if (error instanceof AppError && error.code === 'PLAN_LIMIT') {
      await db.usageEvent.create({
        data: { userId: options.userId, projectId: options.projectId, type: 'LIMIT_HIT' },
      });
    }
    throw error;
  }
}

export async function getDecision(options: { userId: string; decisionId: string }) {
  const decision = await db.decision.findFirst({
    where: { id: options.decisionId, userId: options.userId },
    include: DECISION_DETAIL_INCLUDE,
  });
  if (!decision) {
    throw new AppError('NOT_FOUND', 'Decision not found');
  }

  // PRD 7.12, N-18: record DECISION_VIEWED usage event.
  await db.usageEvent.create({
    data: { userId: options.userId, projectId: decision.projectId, type: 'DECISION_VIEWED' },
  });

  return decision;
}

export async function listDecisionRevisions(options: { userId: string; decisionId: string }) {
  const decision = await db.decision.findFirst({
    where: { id: options.decisionId, userId: options.userId },
    select: { id: true },
  });
  if (!decision) {
    throw new AppError('NOT_FOUND', 'Decision not found');
  }

  // STA-4: revision history newest first.
  return db.decisionRevision.findMany({
    where: { decisionId: decision.id, userId: options.userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}

function validateStatusReasonOnTransition(options: {
  fromStatus: DecisionStatus;
  toStatus: DecisionStatus;
  statusReason?: string;
}): void {
  const statusChanged = options.fromStatus !== options.toStatus;
  if (!statusChanged) {
    return;
  }
  if (options.toStatus !== 'REVISITED' && options.toStatus !== 'SUPERSEDED') {
    return;
  }
  const trimmed = (options.statusReason ?? '').trim();
  // STA-2, N-24: 5+ char reason required when changing status to REVISITED or SUPERSEDED.
  if (trimmed.length < 5) {
    throw new AppError('VALIDATION', 'A reason of at least 5 characters is required', {
      statusReason: 'Status reason must be at least 5 characters',
    });
  }
}

export async function updateDecision(options: {
  userId: string;
  decisionId: string;
  input: DecisionUpdate;
}) {
  return db.$transaction(async (tx) => {
    const existing = await tx.decision.findFirst({
      where: { id: options.decisionId, userId: options.userId },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Decision not found');
    }

    const nextStatus = options.input.status ?? existing.status;
    const statusChanged = nextStatus !== existing.status;
    validateStatusReasonOnTransition({
      fromStatus: existing.status,
      toStatus: nextStatus,
      statusReason: options.input.statusReason,
    });

    const fieldChanges = computeDecisionFieldChanges(existing, options.input);
    if (!statusChanged && fieldChanges.length === 0) {
      return tx.decision.findUniqueOrThrow({
        where: { id: existing.id },
        include: DECISION_DETAIL_INCLUDE,
      });
    }

    // N-25: leaving SUPERSEDED clears replacedById.
    const clearingReplacement =
      statusChanged && existing.status === 'SUPERSEDED' && existing.replacedById !== null;

    await tx.decision.update({
      where: { id: existing.id },
      data: {
        ...(options.input.title !== undefined ? { title: options.input.title } : {}),
        ...(options.input.context !== undefined ? { context: options.input.context } : {}),
        ...(options.input.decisionMade !== undefined
          ? { decisionMade: options.input.decisionMade }
          : {}),
        ...(options.input.rationale !== undefined ? { rationale: options.input.rationale } : {}),
        ...(options.input.alternatives !== undefined
          ? { alternatives: options.input.alternatives }
          : {}),
        ...(options.input.rejectionReason !== undefined
          ? { rejectionReason: options.input.rejectionReason }
          : {}),
        ...(options.input.evidence !== undefined ? { evidence: options.input.evidence } : {}),
        ...(options.input.evidenceLinks !== undefined
          ? { evidenceLinks: options.input.evidenceLinks }
          : {}),
        ...(options.input.constraints !== undefined
          ? { constraints: options.input.constraints }
          : {}),
        ...(options.input.decidedAt !== undefined
          ? { decidedAt: new Date(options.input.decidedAt) }
          : {}),
        ...(statusChanged ? { status: nextStatus } : {}),
        ...(clearingReplacement ? { replacedById: null } : {}),
      },
    });

    // N-23: write revision row(s) inside the same transaction.
    if (fieldChanges.length > 0) {
      await tx.decisionRevision.create({
        data: {
          decisionId: existing.id,
          userId: options.userId,
          type: 'EDITED',
          changes: fieldChanges as unknown as Prisma.InputJsonValue,
        },
      });
    }

    if (statusChanged) {
      const statusChanges: Array<{ field: string; from: string | null; to: string | null }> = [
        { field: 'status', from: existing.status, to: nextStatus },
      ];
      if (clearingReplacement) {
        statusChanges.push({
          field: 'replacedById',
          from: existing.replacedById,
          to: null,
        });
      }
      await tx.decisionRevision.create({
        data: {
          decisionId: existing.id,
          userId: options.userId,
          type: 'STATUS_CHANGED',
          changes: statusChanges as unknown as Prisma.InputJsonValue,
          reason: options.input.statusReason?.trim() || null,
        },
      });
    }

    logger.info({
      userId: options.userId,
      projectId: existing.projectId,
      decisionId: existing.id,
      message: 'Decision updated',
    });

    return tx.decision.findUniqueOrThrow({
      where: { id: existing.id },
      include: DECISION_DETAIL_INCLUDE,
    });
  });
}

async function assertNoSupersedeCycle(options: {
  tx: Prisma.TransactionClient;
  userId: string;
  sourceDecisionId: string;
  replacementId: string;
}): Promise<void> {
  const visited = new Set<string>([options.sourceDecisionId]);
  let cursor: string | null = options.replacementId;

  while (cursor !== null) {
    if (visited.has(cursor)) {
      throw new AppError('CONFLICT', 'Supersede cycle detected');
    }
    visited.add(cursor);

    const nextRow: { replacedById: string | null } | null = await options.tx.decision.findFirst({
      where: { id: cursor, userId: options.userId },
      select: { replacedById: true },
    });
    cursor = nextRow?.replacedById ?? null;
  }
}

export async function supersedeDecision(options: {
  userId: string;
  decisionId: string;
  input: SupersedeInput;
}) {
  return db.$transaction(async (tx) => {
    const existing = await tx.decision.findFirst({
      where: { id: options.decisionId, userId: options.userId },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Decision not found');
    }

    // STA-2, N-24: 5+ char reason required when changing status to SUPERSEDED.
    validateStatusReasonOnTransition({
      fromStatus: existing.status,
      toStatus: 'SUPERSEDED',
      statusReason: options.input.statusReason,
    });

    const nextReplacementId = options.input.replacedByDecisionId ?? null;
    if (nextReplacementId !== null) {
      if (nextReplacementId === existing.id) {
        throw new AppError('CONFLICT', 'A decision cannot replace itself');
      }

      const replacement = await tx.decision.findFirst({
        where: { id: nextReplacementId, userId: options.userId },
        select: { id: true, projectId: true },
      });
      if (!replacement) {
        throw new AppError('NOT_FOUND', 'Replacement decision not found');
      }
      // STA-3, N-25: replacement must belong to the same project.
      if (replacement.projectId !== existing.projectId) {
        throw new AppError('CONFLICT', 'Replacement decision must belong to the same project');
      }

      await assertNoSupersedeCycle({
        tx,
        userId: options.userId,
        sourceDecisionId: existing.id,
        replacementId: replacement.id,
      });
    }

    await tx.decision.update({
      where: { id: existing.id },
      data: {
        status: 'SUPERSEDED',
        replacedById: nextReplacementId,
      },
    });

    const changes = [
      { field: 'status', from: existing.status, to: 'SUPERSEDED' },
      { field: 'replacedById', from: existing.replacedById, to: nextReplacementId },
    ];

    // N-23: write revision row in the same transaction.
    await tx.decisionRevision.create({
      data: {
        decisionId: existing.id,
        userId: options.userId,
        type: 'STATUS_CHANGED',
        changes: changes as unknown as Prisma.InputJsonValue,
        reason: options.input.statusReason?.trim() || null,
      },
    });

    logger.info({
      userId: options.userId,
      projectId: existing.projectId,
      decisionId: existing.id,
      message: 'Decision superseded',
    });

    return tx.decision.findUniqueOrThrow({
      where: { id: existing.id },
      include: DECISION_DETAIL_INCLUDE,
    });
  });
}

export async function deleteDecision(options: {
  userId: string;
  decisionId: string;
}): Promise<void> {
  await db.$transaction(async (tx) => {
    const existing = await tx.decision.findFirst({
      where: { id: options.decisionId, userId: options.userId },
      include: {
        replaces: {
          where: { userId: options.userId },
          select: { id: true, status: true },
        },
      },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Decision not found');
    }

    // EDT-2, N-26: deleting a decision that replaced older decision(s) sets them to REVISITED.
    for (const older of existing.replaces) {
      await tx.decision.update({
        where: { id: older.id },
        data: { status: 'REVISITED', replacedById: null },
      });
      await tx.decisionRevision.create({
        data: {
          decisionId: older.id,
          userId: options.userId,
          type: 'STATUS_CHANGED',
          changes: [{ field: 'status', from: older.status, to: 'REVISITED' }],
          reason: 'replacement deleted',
        },
      });
    }

    // N-27: real delete; schema cascades links and revisions.
    await tx.decision.delete({ where: { id: existing.id } });
    logger.info({
      userId: options.userId,
      projectId: existing.projectId,
      decisionId: existing.id,
      message: 'Decision deleted',
    });
  });
}
