/**
 * Single PostgreSQL-backed fixed-window rate limiter module (A-09, N-19, PRD 7.7).
 * Uses one upsert statement per request against RateLimitBucket.
 */
import { AppError } from '@ddl/shared';
import { db } from '../db';

export const RATE_LIMIT_SCOPES = {
  auth_ip: { limit: 10, windowSeconds: 60 },
  api_user: { limit: 120, windowSeconds: 60 },
  export_user: { limit: 5, windowSeconds: 60 },
  device_poll: { limit: 1, windowSeconds: 2 },
} as const;

export type RateLimitScope = keyof typeof RATE_LIMIT_SCOPES;

export class RateLimitExceededError extends AppError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super('RATE_LIMITED', 'Too many requests. Please try again later.');
    this.name = 'RateLimitExceededError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first && first.length > 0) {
      return first;
    }
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp && realIp.length > 0 ? realIp : '127.0.0.1';
}

/**
 * Increment the fixed-window counter in PostgreSQL with one upsert statement.
 * Throws RateLimitExceededError (HTTP 429 + Retry-After) when count exceeds limit.
 */
export async function enforceRateLimit(options: {
  scope: RateLimitScope;
  identifier: string;
  now?: Date;
}): Promise<void> {
  const rule = RATE_LIMIT_SCOPES[options.scope];
  const nowMs = (options.now ?? new Date()).getTime();
  const windowMs = rule.windowSeconds * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const windowStart = new Date(windowStartMs);
  const bucketKey = `${options.scope}:${options.identifier}`;

  // N-19, PRD 7.7: single upsert statement per request.
  const rows = await db.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "RateLimitBucket" ("key", "windowStart", "count")
    VALUES (${bucketKey}, ${windowStart}, 1)
    ON CONFLICT ("key", "windowStart")
    DO UPDATE SET "count" = "RateLimitBucket"."count" + 1
    RETURNING "count"
  `;

  const currentCount = rows[0]?.count ?? 1;
  if (currentCount > rule.limit) {
    const windowEndMs = windowStartMs + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowEndMs - nowMs) / 1000));
    throw new RateLimitExceededError(retryAfterSeconds);
  }
}
