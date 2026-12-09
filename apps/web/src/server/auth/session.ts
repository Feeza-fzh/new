/**
 * Session management & auth guards (N-13, N-14, N-15, PRD 7.3, PRD 7.8).
 *
 * - Plugin routes: Bearer tokens ONLY (never cookies).
 * - Web routes: HttpOnly SameSite=Lax cookies + double-submit CSRF token on mutations.
 * - All tokens are stored as SHA-256 hashes; raw tokens are returned only once.
 */
import type { PlanTier, Prisma, SessionKind } from '@prisma/client';
import { AppError } from '@ddl/shared';
import { config } from '../config';
import { db } from '../db';
import { constantTimeEqual, generateOpaqueToken, sha256Hex } from './crypto';

export const SESSION_TTL_DAYS = 30;
const SESSION_TTL_SECONDS = SESSION_TTL_DAYS * 24 * 60 * 60;

export const SESSION_COOKIE_NAME = 'ddl_session';
export const CSRF_COOKIE_NAME = 'ddl_csrf';
export const DEVICE_CODE_COOKIE_NAME = 'ddl_device_code';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export type AuthenticatedActor = {
  readonly sessionId: string;
  readonly userId: string;
  readonly email: string;
  readonly plan: PlanTier;
  readonly emailVerified: boolean;
};

type DbClient = Prisma.TransactionClient | typeof db;

export async function createSessionRecord(
  client: DbClient,
  options: { userId: string; kind: SessionKind; now?: Date },
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const now = options.now ?? new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

  await client.session.create({
    data: {
      userId: options.userId,
      kind: options.kind,
      tokenHash,
      expiresAt,
      lastUsedAt: now,
    },
  });

  return { rawToken, expiresAt };
}

async function resolveSessionByRawToken(
  rawToken: string,
  expectedKind?: SessionKind,
): Promise<AuthenticatedActor> {
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const session = await db.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt <= now ||
    (expectedKind !== undefined && session.kind !== expectedKind)
  ) {
    throw new AppError('UNAUTHORIZED', 'Authentication required');
  }

  await db.session.update({
    where: { id: session.id },
    data: { lastUsedAt: now },
  });

  return {
    sessionId: session.id,
    userId: session.user.id,
    email: session.user.email,
    plan: session.user.plan,
    emailVerified: session.user.emailVerifiedAt !== null,
  };
}

export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (!auth) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(auth.trim());
  return match?.[1] ?? null;
}

/**
 * Plugin route authentication: Bearer token ONLY (never reads cookies, N-14).
 */
export async function authenticateBearer(request: Request): Promise<AuthenticatedActor> {
  const rawToken = extractBearerToken(request);
  if (!rawToken) {
    throw new AppError('UNAUTHORIZED', 'Bearer token required');
  }
  return resolveSessionByRawToken(rawToken, 'PLUGIN');
}

export function parseCookieHeader(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) {
    return cookies;
  }
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    try {
      cookies.set(name, decodeURIComponent(rawValue));
    } catch {
      cookies.set(name, rawValue);
    }
  }
  return cookies;
}

/**
 * Extract the raw web session cookie token if present (used to revoke stale sessions on login).
 */
export function extractWebSessionToken(request: Request): string | null {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  return cookies.get(SESSION_COOKIE_NAME) ?? null;
}

/**
 * Verify the double-submit CSRF cookie matches the x-csrf-token header (N-14).
 */
export function assertValidCsrf(request: Request): void {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const csrfCookie = cookies.get(CSRF_COOKIE_NAME);
  const csrfHeader = request.headers.get(CSRF_HEADER_NAME);
  if (!csrfCookie || !csrfHeader || !constantTimeEqual(csrfCookie, csrfHeader)) {
    throw new AppError('FORBIDDEN', 'Invalid CSRF token');
  }
}

/**
 * Web route authentication: HttpOnly SameSite=Lax cookie + optional CSRF verification (N-14).
 */
export async function authenticateWebSession(
  request: Request,
  options?: { requireCsrf?: boolean },
): Promise<AuthenticatedActor> {
  const sessionToken = extractWebSessionToken(request);
  if (!sessionToken) {
    throw new AppError('UNAUTHORIZED', 'Sign in required');
  }

  if (options?.requireCsrf) {
    assertValidCsrf(request);
  }

  return resolveSessionByRawToken(sessionToken, 'WEB');
}

/**
 * Logout helper supporting either plugin Bearer token or Web cookie (+ CSRF).
 */
export async function authenticateLogoutActor(request: Request): Promise<AuthenticatedActor> {
  const bearer = extractBearerToken(request);
  if (bearer) {
    return resolveSessionByRawToken(bearer);
  }
  return authenticateWebSession(request, { requireCsrf: true });
}

export type WebCookieOptions = {
  readonly name: string;
  readonly httpOnly: boolean;
  readonly sameSite: 'Lax';
  readonly secure: boolean;
  readonly path: '/';
  readonly maxAge: number;
};

/**
 * Single source of truth for web session & CSRF cookie attributes (N-14, N-15).
 * Session cookies are HttpOnly, SameSite=Lax, Secure in production, 30-day Max-Age.
 */
export function getWebCookieConfig(): {
  readonly session: WebCookieOptions;
  readonly csrf: WebCookieOptions;
  readonly preLoginCsrf: WebCookieOptions;
} {
  const isProd = config().NODE_ENV === 'production';
  return {
    session: {
      name: SESSION_COOKIE_NAME,
      httpOnly: true,
      sameSite: 'Lax',
      secure: isProd,
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    },
    csrf: {
      name: CSRF_COOKIE_NAME,
      httpOnly: false,
      sameSite: 'Lax',
      secure: isProd,
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    },
    preLoginCsrf: {
      name: CSRF_COOKIE_NAME,
      httpOnly: false,
      sameSite: 'Lax',
      secure: isProd,
      path: '/',
      maxAge: 3600,
    },
  };
}

function serializeCookie(
  options: WebCookieOptions,
  value: string,
  maxAgeOverride?: number,
): string {
  const maxAge = maxAgeOverride ?? options.maxAge;
  const parts = [`${options.name}=${encodeURIComponent(value)}`, `Path=${options.path}`];
  if (options.httpOnly) {
    parts.push('HttpOnly');
  }
  parts.push(`SameSite=${options.sameSite}`, `Max-Age=${maxAge}`);
  if (options.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildWebAuthSetCookies(rawToken: string): string[] {
  const cookies = getWebCookieConfig();
  const csrfToken = generateOpaqueToken(24);
  return [serializeCookie(cookies.session, rawToken), serializeCookie(cookies.csrf, csrfToken)];
}

export function buildRotatedCsrfSetCookie(): string {
  const cookies = getWebCookieConfig();
  return serializeCookie(cookies.preLoginCsrf, generateOpaqueToken(24));
}

export function buildClearAuthSetCookies(): string[] {
  const cookies = getWebCookieConfig();
  return [serializeCookie(cookies.session, '', 0), serializeCookie(cookies.csrf, '', 0)];
}

export function buildClearDeviceCodeSetCookie(): string {
  const isProd = config().NODE_ENV === 'production';
  return serializeCookie(
    {
      name: DEVICE_CODE_COOKIE_NAME,
      httpOnly: true,
      sameSite: 'Lax',
      secure: isProd,
      path: '/',
      maxAge: 0,
    },
    '',
    0,
  );
}
