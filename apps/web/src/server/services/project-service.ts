/**
 * Project service mutations and queries (PRJ-1..PRJ-5, BIL-1).
 *
 * Rules enforced (A-06):
 * - N-01, N-02: free project limit read from config() and locked inside user transaction.
 * - N-07: editing and deleting stay allowed even above free limits.
 * - N-11: every query scoped to signed-in userId; 404 for another user's project.
 * - N-18: LIMIT_HIT usage event holds user/type/time only.
 * - N-27: hard deletes cascade cleanly.
 */
import type { Project } from '@prisma/client';
import { AppError, type ProjectCreate, type ProjectSummary, type ProjectUpdate } from '@ddl/shared';
import { config } from '../config';
import { db } from '../db';
import { logger } from '../logger';

function toProjectSummary(project: Project & { _count: { decisions: number } }): ProjectSummary {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    type: project.type,
    figmaFileKey: project.figmaFileKey,
    figmaFileName: project.figmaFileName,
    decisionCount: project._count.decisions,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export async function listProjects(options: {
  userId: string;
  fileKey?: string;
}): Promise<ProjectSummary[]> {
  if (options.fileKey) {
    const direct = await db.project.findMany({
      where: { userId: options.userId, figmaFileKey: options.fileKey },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      include: { _count: { select: { decisions: true } } },
    });
    if (direct.length > 0) {
      return direct.map(toProjectSummary);
    }
    // Preserve legacy records whose Project had no figmaFileKey but has linked decisions for this file.
    const legacyByLink = await db.project.findMany({
      where: {
        userId: options.userId,
        figmaFileKey: null,
        decisions: { some: { links: { some: { fileKey: options.fileKey } } } },
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      include: { _count: { select: { decisions: true } } },
    });
    return legacyByLink.map(toProjectSummary);
  }

  const rows = await db.project.findMany({
    where: { userId: options.userId },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    include: { _count: { select: { decisions: true } } },
  });
  return rows.map(toProjectSummary);
}

export async function getProject(options: {
  userId: string;
  projectId: string;
}): Promise<ProjectSummary> {
  // N-11: scope by userId and return 404 for another user's project.
  const project = await db.project.findFirst({
    where: { id: options.projectId, userId: options.userId },
    include: { _count: { select: { decisions: true } } },
  });
  if (!project) {
    throw new AppError('NOT_FOUND', 'Project not found');
  }
  return toProjectSummary(project);
}

export async function createProject(options: {
  userId: string;
  input: ProjectCreate;
}): Promise<ProjectSummary> {
  try {
    return await db.$transaction(async (tx) => {
      // BIL-1, N-02: lock user row before counting projects so concurrent creates cannot exceed limit.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${options.userId} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: options.userId } });

      // Idempotent 1-to-1 file container resolution for a given (userId, figmaFileKey).
      if (options.input.figmaFileKey) {
        const existingForFile = await tx.project.findFirst({
          where: { userId: options.userId, figmaFileKey: options.input.figmaFileKey },
          orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
          include: { _count: { select: { decisions: true } } },
        });
        if (existingForFile) {
          return toProjectSummary(existingForFile);
        }
      }

      if (user.plan === 'FREE') {
        const count = await tx.project.count({ where: { userId: options.userId } });
        if (count >= config().FREE_TIER_MAX_PROJECTS) {
          throw new AppError('PLAN_LIMIT', 'Free plan project limit reached');
        }
      }

      const created = await tx.project.create({
        data: {
          userId: options.userId,
          name: options.input.name,
          description: options.input.description ?? null,
          type: options.input.type,
          figmaFileKey: options.input.figmaFileKey ?? null,
          figmaFileName: options.input.figmaFileName ?? null,
        },
        include: { _count: { select: { decisions: true } } },
      });

      logger.info({
        userId: options.userId,
        projectId: created.id,
        message: 'Project created',
      });
      return toProjectSummary(created);
    });
  } catch (error) {
    // Write LIMIT_HIT outside the rolled-back transaction (N-02, N-18).
    if (error instanceof AppError && error.code === 'PLAN_LIMIT') {
      await db.usageEvent.create({
        data: { userId: options.userId, type: 'LIMIT_HIT' },
      });
    }
    throw error;
  }
}

export async function updateProject(options: {
  userId: string;
  projectId: string;
  input: ProjectUpdate;
}): Promise<ProjectSummary> {
  return db.$transaction(async (tx) => {
    const existing = await tx.project.findFirst({
      where: { id: options.projectId, userId: options.userId },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Project not found');
    }

    const updated = await tx.project.update({
      where: { id: existing.id },
      data: {
        ...(options.input.name !== undefined ? { name: options.input.name } : {}),
        ...(options.input.description !== undefined
          ? { description: options.input.description }
          : {}),
        ...(options.input.type !== undefined ? { type: options.input.type } : {}),
        ...(options.input.figmaFileKey !== undefined
          ? { figmaFileKey: options.input.figmaFileKey }
          : {}),
        ...(options.input.figmaFileName !== undefined
          ? { figmaFileName: options.input.figmaFileName }
          : {}),
      },
      include: { _count: { select: { decisions: true } } },
    });

    logger.info({ userId: options.userId, projectId: updated.id, message: 'Project updated' });
    return toProjectSummary(updated);
  });
}

export async function deleteProject(options: { userId: string; projectId: string }): Promise<void> {
  await db.$transaction(async (tx) => {
    const existing = await tx.project.findFirst({
      where: { id: options.projectId, userId: options.userId },
    });
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Project not found');
    }

    // N-27, PRJ-3: real delete; cascades to decisions, links, and revisions.
    await tx.project.delete({ where: { id: existing.id } });
    logger.info({ userId: options.userId, projectId: existing.id, message: 'Project deleted' });
  });
}
