/**
 * Plan status and free-limit computation (BIL-1, N-01, N-07, L-09).
 */
import { AppError, type BillingPlanStatus } from '@ddl/shared';
import { config } from '../config';
import { db } from '../db';

export async function getPlanStatus(options: { userId: string }): Promise<BillingPlanStatus> {
  const user = await db.user.findUnique({ where: { id: options.userId } });
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found');
  }

  const [projectsCount, decisionsCount] = await Promise.all([
    db.project.count({ where: { userId: options.userId } }),
    db.decision.count({ where: { userId: options.userId } }),
  ]);

  const cfg = config();
  const projectLimit = cfg.FREE_TIER_MAX_PROJECTS;
  const decisionLimit = cfg.FREE_TIER_MAX_DECISIONS;
  const isPro = user.plan === 'PRO';

  return {
    plan: user.plan,
    limits: {
      projects: projectLimit,
      decisions: decisionLimit,
    },
    usage: {
      projects: projectsCount,
      decisions: decisionsCount,
    },
    canCreateProject: isPro || projectsCount < projectLimit,
    canCreateDecision: isPro || decisionsCount < decisionLimit,
    emailVerified: user.emailVerifiedAt !== null,
  };
}
