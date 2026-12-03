// BIL-1, N-01, N-07, L-09: Plan limits & usage summary returned by GET /api/v1/billing/plan.
import { z } from 'zod';

export const BillingPlanStatus = z.object({
  plan: z.enum(['FREE', 'PRO']),
  limits: z.object({
    projects: z.number().int().positive(),
    decisions: z.number().int().positive(),
  }),
  usage: z.object({
    projects: z.number().int().nonnegative(),
    decisions: z.number().int().nonnegative(),
  }),
  canCreateProject: z.boolean(),
  canCreateDecision: z.boolean(),
  emailVerified: z.boolean(),
});

export type BillingPlanStatus = z.infer<typeof BillingPlanStatus>;
