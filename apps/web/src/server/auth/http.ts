/**
 * Thin HTTP route adapters (request ID, version check, Zod validation, error mapping).
 * Rules: N-12, N-20, N-22, PRD 7.4, PRD 7.6, add-api-route skill.
 */
import { randomUUID } from 'node:crypto';
import { AppError, HTTP_STATUS, type ApiErrorBody } from '@ddl/shared';
import type { z } from 'zod';
import { config } from '../config';
import { logger } from '../logger';
import { RateLimitExceededError } from '../rate-limit/index';

export function newRequestId(): string {
  return randomUUID();
}

function parseSemver(raw: string): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(raw.trim());
  if (!match) {
    return null;
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareSemver(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
}

/**
 * Check X-Plugin-Version when provided. Reject versions below MIN_PLUGIN_VERSION
 * with 426 UPGRADE_REQUIRED (PRD 7.4, add-api-route step 2).
 */
export function assertPluginVersion(request: Request, options?: { required?: boolean }): void {
  const raw = request.headers.get('x-plugin-version');
  if (raw === null) {
    if (options?.required) {
      throw new AppError('UPGRADE_REQUIRED', 'Please reopen the plugin');
    }
    return;
  }
  const actual = parseSemver(raw);
  const minimum = parseSemver(config().MIN_PLUGIN_VERSION) ?? [1, 0, 0];
  if (!actual || compareSemver(actual, minimum) < 0) {
    throw new AppError('UPGRADE_REQUIRED', 'Please reopen the plugin');
  }
}

function zodErrorToFields(err: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

/**
 * Parse and validate request JSON with a shared Zod schema (N-20).
 */
export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AppError('VALIDATION', 'Invalid JSON body');
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError('VALIDATION', 'Validation failed', zodErrorToFields(parsed.error));
  }
  return parsed.data;
}

export function jsonResponse(
  data: unknown,
  options?: { status?: number; requestId?: string; headers?: HeadersInit },
): Response {
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  if (options?.requestId) {
    headers.set('X-Request-Id', options.requestId);
  }
  return new Response(JSON.stringify(data), {
    status: options?.status ?? 200,
    headers,
  });
}

/**
 * Map AppError or unexpected failures to ApiErrorBody (PRD 7.6, N-22).
 * Never returns a stack trace or leaks sensitive request payloads (N-12).
 */
export function errorResponse(
  error: unknown,
  requestId: string,
  options?: { route?: string; method?: string },
): Response {
  if (error instanceof AppError) {
    const status = HTTP_STATUS[error.code];
    const body: ApiErrorBody = {
      error: {
        code: error.code,
        message: error.message,
        requestId,
        ...(error.fields ? { fields: error.fields } : {}),
      },
    };
    const headers = new Headers({ 'X-Request-Id': requestId });
    if (error instanceof RateLimitExceededError) {
      headers.set('Retry-After', String(error.retryAfterSeconds));
    }
    return jsonResponse(body, { status, requestId, headers });
  }

  logger.error({
    requestId,
    errorCode: 'INTERNAL',
    route: options?.route,
    method: options?.method,
    status: 500,
    message: 'Unexpected server error',
  });

  const body: ApiErrorBody = {
    error: {
      code: 'INTERNAL',
      message: 'Internal server error',
      requestId,
    },
  };
  return jsonResponse(body, { status: 500, requestId });
}
