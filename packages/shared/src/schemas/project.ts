// PRJ-1..PRJ-5, N-30, PRD 7.5: Shared Zod schemas for projects.
import { z } from 'zod';

export const ProjectType = z.enum([
  'WEB_APP',
  'MOBILE_APP',
  'DESIGN_SYSTEM',
  'MARKETING_SITE',
  'OTHER',
]);
export type ProjectType = z.infer<typeof ProjectType>;

export const ProjectCreate = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(80),
  description: z.string().max(500).optional(),
  type: ProjectType.default('OTHER'),
  figmaFileKey: z.string().min(1).optional(),
  figmaFileName: z.string().max(200).optional(),
});
export type ProjectCreate = z.infer<typeof ProjectCreate>;

export const ProjectUpdate = ProjectCreate.partial().extend({
  description: z.string().max(500).nullable().optional(),
  type: ProjectType.optional(),
  figmaFileKey: z.string().min(1).nullable().optional(),
  figmaFileName: z.string().max(200).nullable().optional(),
});
export type ProjectUpdate = z.infer<typeof ProjectUpdate>;

export const ProjectListQuery = z.object({
  fileKey: z.string().trim().min(1).max(200).optional(),
});
export type ProjectListQuery = z.infer<typeof ProjectListQuery>;

export const ProjectSummary = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  type: ProjectType,
  figmaFileKey: z.string().nullable(),
  figmaFileName: z.string().nullable(),
  decisionCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ProjectSummary = z.infer<typeof ProjectSummary>;
