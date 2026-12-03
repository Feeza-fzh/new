// Error codes from PRD 7.5, 7.6. Phase 2 AI codes (AI_QUOTA, AI_UNAVAILABLE) are not included.
import { z } from 'zod';

export const ApiErrorCode = z.enum([
  'VALIDATION',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'PLAN_LIMIT',
  'RATE_LIMITED',
  'UPGRADE_REQUIRED',
  'INTERNAL',
]);

export type ApiErrorCode = z.infer<typeof ApiErrorCode>;

// HTTP status map — single source of truth (PRD 7.6)
export const HTTP_STATUS: Record<ApiErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  PLAN_LIMIT: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UPGRADE_REQUIRED: 426,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

// Shared response body shape (PRD 7.5 ApiError schema)
export const ApiErrorBody = z.object({
  error: z.object({
    code: ApiErrorCode,
    message: z.string(),
    requestId: z.string().optional(),
    fields: z.record(z.string(), z.string()).optional(),
  }),
});

export type ApiErrorBody = z.infer<typeof ApiErrorBody>;

/**
 * Typed application error. Throw this anywhere in services or routes.
 * Routes catch it and convert it to an ApiErrorBody response.
 * Never carry a stack trace past the route boundary (N-22).
 */
export class AppError extends Error {
  readonly code: ApiErrorCode;
  /** Zod field errors, only for VALIDATION */
  readonly fields?: Record<string, string>;

  constructor(code: ApiErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.fields = fields;
  }
}
