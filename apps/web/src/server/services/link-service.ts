/**
 * Figma link mutations (FIG-2, FIG-5, FIG-7).
 *
 * Rules enforced (A-06):
 * - N-11: scoped via parent Decision.userId; 404 for another user's resource.
 * - N-23: writes DecisionRevision row (LINK_ADDED, LINK_RELINKED, LINK_REMOVED) in same transaction.
 * - N-28: max 20 links per decision; unique (decisionId, fileKey, nodeId); relink & remove are explicit only.
 */
import type { Prisma } from '@prisma/client';
import { AppError, type FigmaLinkInput, type LinkRelinkInput } from '@ddl/shared';
import { db } from '../db';
import { logger } from '../logger';

const MAX_LINKS_PER_DECISION = 20;

export async function addDecisionLinks(options: {
  userId: string;
  decisionId: string;
  links: readonly FigmaLinkInput[];
}) {
  return db.$transaction(async (tx) => {
    const decision = await tx.decision.findFirst({
      where: { id: options.decisionId, userId: options.userId },
      include: {
        links: true,
        project: { select: { figmaFileKey: true } },
      },
    });
    if (!decision) {
      throw new AppError('NOT_FOUND', 'Decision not found');
    }

    if (decision.project.figmaFileKey !== null) {
      const hasCrossFileLink = options.links.some(
        (l) => l.fileKey !== decision.project.figmaFileKey,
      );
      if (hasCrossFileLink) {
        throw new AppError('VALIDATION', 'Linked frame must belong to the current Figma file', {
          links: 'Frames must belong to this Figma file',
        });
      }
    }

    if (decision.links.length + options.links.length > MAX_LINKS_PER_DECISION) {
      throw new AppError('VALIDATION', 'A decision holds at most 20 Figma links', {
        links: 'Maximum 20 links per decision',
      });
    }

    const existingKeys = new Set(decision.links.map((l) => `${l.fileKey}\0${l.nodeId}`));
    for (const incoming of options.links) {
      const key = `${incoming.fileKey}\0${incoming.nodeId}`;
      if (existingKeys.has(key)) {
        throw new AppError('CONFLICT', 'Figma node is already linked to this decision');
      }
      existingKeys.add(key);
    }

    const createdLinks = [];
    for (const incoming of options.links) {
      const created = await tx.figmaLink.create({
        data: {
          decisionId: decision.id,
          fileKey: incoming.fileKey,
          pageId: incoming.pageId,
          nodeId: incoming.nodeId,
          nodeName: incoming.nodeName,
          nodeType: incoming.nodeType,
        },
      });
      createdLinks.push(created);
    }

    // N-23: record LINK_ADDED revision in the same transaction.
    await tx.decisionRevision.create({
      data: {
        decisionId: decision.id,
        userId: options.userId,
        type: 'LINK_ADDED',
        changes: options.links as unknown as Prisma.InputJsonValue,
      },
    });

    logger.info({
      userId: options.userId,
      projectId: decision.projectId,
      decisionId: decision.id,
      message: 'Figma links added',
    });

    return createdLinks;
  });
}

export async function relinkFigmaLink(options: {
  userId: string;
  linkId: string;
  input: LinkRelinkInput;
}) {
  return db.$transaction(async (tx) => {
    const existing = await tx.figmaLink.findFirst({
      where: { id: options.linkId, decision: { userId: options.userId } },
      include: {
        decision: {
          select: {
            id: true,
            projectId: true,
            project: { select: { figmaFileKey: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Link not found');
    }

    if (
      existing.decision.project.figmaFileKey !== null &&
      options.input.fileKey !== existing.decision.project.figmaFileKey
    ) {
      throw new AppError('VALIDATION', 'Linked frame must belong to the current Figma file', {
        fileKey: 'Frame must belong to this Figma file',
      });
    }

    const duplicate = await tx.figmaLink.findFirst({
      where: {
        decisionId: existing.decisionId,
        fileKey: options.input.fileKey,
        nodeId: options.input.nodeId,
        id: { not: existing.id },
      },
    });
    if (duplicate) {
      throw new AppError('CONFLICT', 'Target Figma node is already linked to this decision');
    }

    const updated = await tx.figmaLink.update({
      where: { id: existing.id },
      data: {
        fileKey: options.input.fileKey,
        pageId: options.input.pageId,
        nodeId: options.input.nodeId,
        nodeName: options.input.nodeName,
        nodeType: options.input.nodeType,
      },
    });

    // N-23, FIG-5: record LINK_RELINKED revision in the same transaction.
    await tx.decisionRevision.create({
      data: {
        decisionId: existing.decisionId,
        userId: options.userId,
        type: 'LINK_RELINKED',
        changes: [
          {
            field: 'link',
            from: {
              fileKey: existing.fileKey,
              pageId: existing.pageId,
              nodeId: existing.nodeId,
              nodeName: existing.nodeName,
              nodeType: existing.nodeType,
            },
            to: options.input,
          },
        ] as unknown as Prisma.InputJsonValue,
      },
    });

    logger.info({
      userId: options.userId,
      projectId: existing.decision.projectId,
      decisionId: existing.decisionId,
      message: 'Figma link relinked',
    });

    return updated;
  });
}

export async function removeFigmaLink(options: { userId: string; linkId: string }): Promise<void> {
  await db.$transaction(async (tx) => {
    const existing = await tx.figmaLink.findFirst({
      where: { id: options.linkId, decision: { userId: options.userId } },
      include: { decision: { select: { id: true, projectId: true } } },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Link not found');
    }

    // PO-approved override of FIG-7: lock Decision row and block removing the last remaining frame link.
    await tx.$queryRaw`SELECT id FROM "Decision" WHERE id = ${existing.decisionId} FOR UPDATE`;
    const remainingCount = await tx.figmaLink.count({
      where: { decisionId: existing.decisionId },
    });
    if (remainingCount <= 1) {
      throw new AppError(
        'VALIDATION',
        'A decision must stay linked to at least one frame. Relink it to another frame instead.',
      );
    }

    await tx.figmaLink.delete({ where: { id: existing.id } });

    // N-23, FIG-7: record LINK_REMOVED revision in the same transaction.
    await tx.decisionRevision.create({
      data: {
        decisionId: existing.decisionId,
        userId: options.userId,
        type: 'LINK_REMOVED',
        changes: [
          {
            fileKey: existing.fileKey,
            pageId: existing.pageId,
            nodeId: existing.nodeId,
            nodeName: existing.nodeName,
            nodeType: existing.nodeType,
          },
        ] as unknown as Prisma.InputJsonValue,
      },
    });

    logger.info({
      userId: options.userId,
      projectId: existing.decision.projectId,
      decisionId: existing.decisionId,
      message: 'Figma link removed',
    });
  });
}
