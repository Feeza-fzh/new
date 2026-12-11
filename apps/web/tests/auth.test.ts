/**
 * Checkpoint 3 real-PostgreSQL integration tests for authentication & rate limiting.
 *
 * Rules & requirements covered:
 * - AUTH-1..AUTH-4, WEB-1
 * - L-10: EmailSender interface + console sender
 * - N-13: argon2id password hashing (10+ chars); SHA-256 stored hashes only
 * - N-14: Bearer-only plugin routes + null-origin CORS (never credentials); SameSite=Lax + CSRF web sessions
 * - N-15: 30-day sessions; logout / logout-all / password reset session revocation
 * - N-16: 10-minute single-use device codes; 1/2s poll rate limit
 * - N-19: PostgreSQL fixed-window rate limits (10/min IP auth, 1/2s device poll)
 * - N-20: Shared Zod validation (400 VALIDATION)
 * - N-22: 500 INTERNAL with requestId, never stack trace
 * - N-39: Single-use 60-minute password reset tokens
 */
import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { middleware } from '../src/middleware.js';
import { POST as deviceApprovePost } from '../src/app/api/v1/auth/device/approve/route.js';
import { POST as devicePollPost } from '../src/app/api/v1/auth/device/poll/route.js';
import {
  OPTIONS as deviceOptions,
  POST as devicePost,
} from '../src/app/api/v1/auth/device/route.js';
import { POST as loginPost } from '../src/app/api/v1/auth/login/route.js';
import { POST as logoutAllPost } from '../src/app/api/v1/auth/logout-all/route.js';
import { POST as logoutPost } from '../src/app/api/v1/auth/logout/route.js';
import { POST as forgotPost } from '../src/app/api/v1/auth/password/forgot/route.js';
import { POST as resetPost } from '../src/app/api/v1/auth/password/reset/route.js';
import { POST as signupPost } from '../src/app/api/v1/auth/signup/route.js';
import { sha256Hex, verifyPassword } from '../src/server/auth/crypto.js';
import { assertPluginVersion, errorResponse } from '../src/server/auth/http.js';
import {
  authenticateBearer,
  authenticateWebSession,
  buildWebAuthSetCookies,
  getWebCookieConfig,
  parseCookieHeader,
  SESSION_TTL_DAYS,
} from '../src/server/auth/session.js';
import {
  _setEmailSender,
  ConsoleEmailSender,
  type EmailSender,
} from '../src/server/email/index.js';
import { _resetConfig } from '../src/server/config.js';
import { getClientIp } from '../src/server/rate-limit/index.js';
import { pollDeviceAuth, resetPassword } from '../src/server/services/auth-service.js';
import { getTestDb, resetTestDb } from './setup/reset-db.js';

function jsonReq(url: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.10',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function preLoginCsrfHeaders(token = 'pre-login-csrf-token-12345'): Record<string, string> {
  return {
    cookie: `ddl_csrf=${encodeURIComponent(token)}`,
    'x-csrf-token': token,
  };
}

function extractCookieJar(response: Response): { cookieHeader: string; csrfToken: string } {
  const setCookies = response.headers.getSetCookie();
  const pairs: string[] = [];
  let csrfToken = '';
  for (const line of setCookies) {
    const firstSegment = line.split(';')[0] ?? '';
    const eqIndex = firstSegment.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = firstSegment.slice(0, eqIndex).trim();
    const val = decodeURIComponent(firstSegment.slice(eqIndex + 1).trim());
    pairs.push(`${name}=${encodeURIComponent(val)}`);
    if (name === 'ddl_csrf') {
      csrfToken = val;
    }
  }
  return { cookieHeader: pairs.join('; '), csrfToken };
}

describe('Checkpoint 3: Auth service, API routes, and rate limiting', () => {
  const sentEmails: Array<{ to: string; resetUrl: string; expiresInMinutes: number }> = [];

  beforeEach(async () => {
    await resetTestDb();
    sentEmails.length = 0;
    const captureSender: EmailSender = {
      async sendPasswordResetEmail(payload) {
        sentEmails.push(payload);
      },
    };
    _setEmailSender(captureSender);
  });

  afterEach(() => {
    _setEmailSender(new ConsoleEmailSender());
  });

  afterAll(async () => {
    const db = await getTestDb();
    await db.$disconnect();
  });

  it('AUTH-1, N-13, N-20: signup hashes password with argon2id, sets cookies, rejects duplicate & short password', async () => {
    const badRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'designer@example.com',
          password: 'short',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(badRes.status).toBe(400);
    const badBody = (await badRes.json()) as {
      error: { code: string; fields?: Record<string, string> };
    };
    expect(badBody.error.code).toBe('VALIDATION');
    expect(badBody.error.fields?.['password']).toBeDefined();

    const okRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'Designer@Example.com',
          password: 'correct-horse-battery',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(okRes.status).toBe(201);

    const setCookies = okRes.headers.getSetCookie().join(' | ');
    // Signup does NOT create a session — user must explicitly Sign In before accessing the plugin.
    expect(setCookies).toContain('ddl_session=;');
    expect(setCookies).toContain('ddl_csrf=');
    expect(setCookies).toContain('SameSite=Lax');

    const db = await getTestDb();
    const user = await db.user.findUniqueOrThrow({ where: { email: 'designer@example.com' } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$/);
    expect(user.passwordHash).not.toContain('correct-horse-battery');
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);

    const dupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'designer@example.com',
          password: 'correct-horse-battery',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(dupRes.status).toBe(409);
  });

  it('AUTH-2, N-13, N-14, N-16, WEB-1: device code flow, null-origin CORS, 426 version check, and single-use exchange', async () => {
    // 426 UPGRADE_REQUIRED for outdated plugin version.
    const oldRes = await devicePost(
      jsonReq('http://localhost/api/v1/auth/device', {}, { 'x-plugin-version': '0.1.0' }),
    );
    expect(oldRes.status).toBe(426);
    expect(oldRes.headers.get('Access-Control-Allow-Origin')).toBe('null');
    expect(oldRes.headers.get('Access-Control-Allow-Credentials')).toBeNull();

    // OPTIONS preflight obeys N-14 CORS rules.
    const optRes = deviceOptions();
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('null');
    expect(optRes.headers.get('Access-Control-Allow-Credentials')).toBeNull();

    // Sign up web user and explicitly sign in to obtain an active web session.
    const signupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'figma@example.com',
          password: 'strong-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(signupRes.status).toBe(201);
    const loginRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'figma@example.com',
          password: 'strong-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(loginRes.status).toBe(200);
    const { cookieHeader, csrfToken } = extractCookieJar(loginRes);

    // Plugin starts device auth.
    const startRes = await devicePost(
      jsonReq('http://localhost/api/v1/auth/device', {}, { 'x-plugin-version': '1.0.0' }),
    );
    expect(startRes.status).toBe(201);
    const startData = (await startRes.json()) as {
      deviceCode: string;
      userCode: string;
      verifyUrl: string;
      expiresIn: number;
      interval: number;
    };
    expect(startData.expiresIn).toBe(600);
    expect(startData.interval).toBe(2);
    expect(startData.userCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);

    // Verify raw deviceCode is NOT stored in DB — only SHA-256 hash.
    const db = await getTestDb();
    const deviceRow = await db.deviceCode.findUniqueOrThrow({
      where: { userCode: startData.userCode },
    });
    expect(deviceRow.deviceCodeHash).toBe(sha256Hex(startData.deviceCode));

    // Poll while pending.
    const poll1 = await devicePollPost(
      jsonReq('http://localhost/api/v1/auth/device/poll', { deviceCode: startData.deviceCode }),
    );
    expect(poll1.status).toBe(200);
    expect(await poll1.json()).toStrictEqual({ status: 'PENDING' });

    // Polling faster than once per 2s hits 429 RATE_LIMITED (N-16, N-19).
    const pollTooFast = await devicePollPost(
      jsonReq('http://localhost/api/v1/auth/device/poll', { deviceCode: startData.deviceCode }),
    );
    expect(pollTooFast.status).toBe(429);
    expect(pollTooFast.headers.get('Retry-After')).toBeDefined();

    // Approve without CSRF fails 403 (N-14).
    const noCsrf = await deviceApprovePost(
      jsonReq(
        'http://localhost/api/v1/auth/device/approve',
        { userCode: startData.userCode, action: 'approve' },
        { cookie: cookieHeader },
      ),
    );
    expect(noCsrf.status).toBe(403);

    // Approve with valid web cookie + CSRF succeeds and clears ddl_device_code cookie.
    const approveRes = await deviceApprovePost(
      jsonReq(
        'http://localhost/api/v1/auth/device/approve',
        { userCode: startData.userCode, action: 'approve' },
        { cookie: cookieHeader, 'x-csrf-token': csrfToken },
      ),
    );
    expect(approveRes.status).toBe(200);
    expect(approveRes.headers.getSetCookie().join(' | ')).toContain('ddl_device_code=;');

    // Service poll 2 seconds later exchanges code ONCE for Bearer token.
    const futureNow = new Date(Date.now() + 3000);
    const exchanged = await pollDeviceAuth({ deviceCode: startData.deviceCode, now: futureNow });
    expect(exchanged.status).toBe('APPROVED');
    if (exchanged.status !== 'APPROVED') {
      throw new Error('Expected APPROVED');
    }

    // Raw token hashes to Session.tokenHash in DB; expiry is ~30 days (N-13, N-15).
    const pluginSession = await db.session.findUniqueOrThrow({
      where: { tokenHash: sha256Hex(exchanged.token) },
    });
    expect(pluginSession.kind).toBe('PLUGIN');
    const diffDays =
      (pluginSession.expiresAt.getTime() - futureNow.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeCloseTo(30, 1);

    // Bearer auth succeeds with Bearer header and rejects cookie-only request (N-14).
    const actor = await authenticateBearer(
      new Request('http://localhost/api/v1/projects', {
        headers: { authorization: `Bearer ${exchanged.token}` },
      }),
    );
    expect(actor.email).toBe('figma@example.com');
    await expect(
      authenticateBearer(
        new Request('http://localhost/api/v1/projects', {
          headers: { cookie: cookieHeader },
        }),
      ),
    ).rejects.toThrow();

    // Second poll fails because deviceCode is single-use (N-16).
    await expect(
      pollDeviceAuth({ deviceCode: startData.deviceCode, now: new Date(Date.now() + 6000) }),
    ).rejects.toThrow();

    // Logout revokes the plugin token (AUTH-3, N-15).
    const logoutRes = await logoutPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout',
        {},
        { authorization: `Bearer ${exchanged.token}` },
      ),
    );
    expect(logoutRes.status).toBe(200);
    await expect(
      authenticateBearer(
        new Request('http://localhost/api/v1/projects', {
          headers: { authorization: `Bearer ${exchanged.token}` },
        }),
      ),
    ).rejects.toThrow();
  });

  it('AUTH-2, N-16, WEB-1: expired or denied device codes fail cleanly and middleware hides code in HttpOnly cookie', async () => {
    // Middleware intercepts GET /device?code=... -> sets 10m HttpOnly cookie and redirects to /device.
    const deviceRedirect = middleware(
      new NextRequest('http://localhost:3000/device?code=mrxmqunm'),
    );
    expect(deviceRedirect.status).toBe(307);
    expect(deviceRedirect.headers.get('location')).toBe('http://localhost:3000/device');
    const deviceCookie = deviceRedirect.cookies.get('ddl_device_code');
    expect(deviceCookie?.value).toBe('MRXMQUNM');
    const deviceSetCookie = deviceRedirect.headers.getSetCookie().join(' | ');
    expect(deviceSetCookie).toContain('HttpOnly');
    expect(deviceSetCookie).toContain('SameSite=lax');
    expect(deviceSetCookie).toContain('Max-Age=600');

    const signupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'deny@example.com',
          password: 'strong-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(signupRes.status).toBe(201);
    const loginRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'deny@example.com',
          password: 'strong-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    const { cookieHeader, csrfToken } = extractCookieJar(loginRes);

    // Deny flow ends the code.
    const start1 = (await (
      await devicePost(jsonReq('http://localhost/api/v1/auth/device', {}))
    ).json()) as { deviceCode: string; userCode: string };

    const denyRes = await deviceApprovePost(
      jsonReq(
        'http://localhost/api/v1/auth/device/approve',
        { userCode: start1.userCode, action: 'deny' },
        { cookie: cookieHeader, 'x-csrf-token': csrfToken },
      ),
    );
    expect(denyRes.status).toBe(200);
    await expect(pollDeviceAuth({ deviceCode: start1.deviceCode })).rejects.toThrow();

    // Expired (> 10 min) code fails (N-16).
    const start2 = (await (
      await devicePost(jsonReq('http://localhost/api/v1/auth/device', {}))
    ).json()) as { deviceCode: string };
    await expect(
      pollDeviceAuth({
        deviceCode: start2.deviceCode,
        now: new Date(Date.now() + 11 * 60 * 1000),
      }),
    ).rejects.toThrow();
  });

  it('AUTH-4, N-15, N-39, L-10: password reset is single-use, valid 60 minutes, and revokes all sessions', async () => {
    const signupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'reset@example.com',
          password: 'old-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(signupRes.status).toBe(201);
    const loginRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'reset@example.com',
          password: 'old-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    const { cookieHeader, csrfToken } = extractCookieJar(loginRes);

    const forgotRes = await forgotPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/forgot',
        { email: 'reset@example.com' },
        preLoginCsrfHeaders(),
      ),
    );
    expect(forgotRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);

    const url = new URL(sentEmails[0]?.resetUrl ?? '');
    const rawToken = url.searchParams.get('resetToken') ?? '';
    expect(rawToken.length).toBeGreaterThan(10);

    // Expired reset token (> 60 minutes) is rejected (N-39).
    await expect(
      resetPassword({
        token: rawToken,
        password: 'new-password-10',
        now: new Date(Date.now() + 61 * 60 * 1000),
      }),
    ).rejects.toThrow();

    // Valid reset updates password & revokes all existing sessions (N-15).
    const resetRes = await resetPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/reset',
        {
          token: rawToken,
          password: 'new-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(resetRes.status).toBe(200);

    // Single-use: second attempt fails (N-39).
    const reuseRes = await resetPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/reset',
        {
          token: rawToken,
          password: 'another-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(reuseRes.status).toBe(401);

    // Prior web session was revoked on reset (N-15).
    const afterResetAll = await logoutAllPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout-all',
        {},
        { cookie: cookieHeader, 'x-csrf-token': csrfToken },
      ),
    );
    expect(afterResetAll.status).toBe(401);

    // Login succeeds with new password and fails with old password.
    const badLogin = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'reset@example.com',
          password: 'old-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(badLogin.status).toBe(401);

    const goodLogin = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'reset@example.com',
          password: 'new-password-10',
        },
        preLoginCsrfHeaders(),
      ),
    );
    expect(goodLogin.status).toBe(200);
  });

  it('N-14, N-15, WEB-1: rotates CSRF tokens pre-login and post-login, revokes prior session on login, and enforces server-side web logout', async () => {
    // Pre-login CSRF rotation on /sign-in and /sign-up.
    const pre1 = middleware(new NextRequest('http://localhost:3000/sign-in'));
    const pre2 = middleware(new NextRequest('http://localhost:3000/sign-up'));
    const preToken1 = pre1.cookies.get('ddl_csrf')?.value ?? '';
    const preToken2 = pre2.cookies.get('ddl_csrf')?.value ?? '';
    expect(preToken1.length).toBeGreaterThan(16);
    expect(preToken2.length).toBeGreaterThan(16);
    expect(preToken1).not.toBe(preToken2);

    // Signup without pre-login CSRF fails 403.
    const signupNoCsrf = await signupPost(
      jsonReq('http://localhost/api/v1/auth/signup', {
        email: 'csrf@example.com',
        password: 'strong-password-10',
      }),
    );
    expect(signupNoCsrf.status).toBe(403);

    // Signup with pre-login CSRF creates account without session and rotates CSRF.
    const signupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'csrf@example.com',
          password: 'strong-password-10',
        },
        preLoginCsrfHeaders(preToken1),
      ),
    );
    expect(signupRes.status).toBe(201);
    const postSignupCsrf = extractCookieJar(signupRes).csrfToken;
    expect(postSignupCsrf).not.toBe(preToken1);

    // First login establishes the initial web session.
    const firstLoginRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'csrf@example.com',
          password: 'strong-password-10',
        },
        preLoginCsrfHeaders(postSignupCsrf),
      ),
    );
    expect(firstLoginRes.status).toBe(200);
    const firstJar = extractCookieJar(firstLoginRes);
    expect(firstJar.csrfToken).not.toBe(postSignupCsrf);

    // Login without pre-login CSRF fails 403, and mismatched CSRF also fails 403.
    const loginNoCsrf = await loginPost(
      jsonReq('http://localhost/api/v1/auth/login', {
        email: 'csrf@example.com',
        password: 'strong-password-10',
      }),
    );
    expect(loginNoCsrf.status).toBe(403);

    const loginBadCsrf = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'csrf@example.com',
          password: 'strong-password-10',
        },
        {
          cookie: `ddl_csrf=${encodeURIComponent(preToken2)}`,
          'x-csrf-token': 'wrong-csrf-token',
        },
      ),
    );
    expect(loginBadCsrf.status).toBe(403);

    // Login sending an older ddl_session + pre-login CSRF rotates CSRF and revokes the older session.
    const oldSessionPair = firstJar.cookieHeader
      .split('; ')
      .find((p) => p.startsWith('ddl_session='));
    const loginRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        {
          email: 'csrf@example.com',
          password: 'strong-password-10',
        },
        {
          cookie: `${oldSessionPair ?? ''}; ddl_csrf=${encodeURIComponent(preToken2)}`,
          'x-csrf-token': preToken2,
        },
      ),
    );
    expect(loginRes.status).toBe(200);
    const loginSetCookies = loginRes.headers.getSetCookie();
    const sessionSetCookie = loginSetCookies.find((c) => c.startsWith('ddl_session=')) ?? '';
    expect(sessionSetCookie).toContain('HttpOnly');
    expect(sessionSetCookie).toContain('SameSite=Lax');
    expect(sessionSetCookie).toContain(`Max-Age=${SESSION_TTL_DAYS * 24 * 60 * 60}`);

    const secondJar = extractCookieJar(loginRes);
    expect(secondJar.csrfToken).not.toBe(preToken2);
    expect(secondJar.csrfToken).not.toBe(firstJar.csrfToken);

    // Returned session + CSRF cookies are immediately active for authenticated web requests.
    const activeActor = await authenticateWebSession(
      new Request('http://localhost/api/v1/auth/device/approve', {
        method: 'POST',
        headers: { cookie: secondJar.cookieHeader, 'x-csrf-token': secondJar.csrfToken },
      }),
      { requireCsrf: true },
    );
    expect(activeActor.email).toBe('csrf@example.com');

    // Cookie config enforces Secure flag in production and omits it in non-production (N-14).
    const prevEnv = process.env['NODE_ENV'];
    try {
      (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'production';
      _resetConfig();
      const prodCfg = getWebCookieConfig();
      expect(prodCfg.session.httpOnly).toBe(true);
      expect(prodCfg.session.sameSite).toBe('Lax');
      expect(prodCfg.session.secure).toBe(true);
      expect(prodCfg.session.maxAge).toBe(SESSION_TTL_DAYS * 24 * 60 * 60);
      expect(buildWebAuthSetCookies('tok').every((c) => c.includes('; Secure'))).toBe(true);
    } finally {
      (process.env as Record<string, string | undefined>)['NODE_ENV'] = prevEnv;
      _resetConfig();
    }

    // Prior session from before login is now revoked on the server (anti-session-fixation).
    const staleLogout = await logoutPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout',
        {},
        { cookie: firstJar.cookieHeader, 'x-csrf-token': firstJar.csrfToken },
      ),
    );
    expect(staleLogout.status).toBe(401);

    // Old pre-login CSRF token cannot authorize post-login logout (403).
    const badPostCsrf = await logoutPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout',
        {},
        { cookie: secondJar.cookieHeader, 'x-csrf-token': preToken2 },
      ),
    );
    expect(badPostCsrf.status).toBe(403);

    // Server-side web logout revokes session in PostgreSQL and clears cookies (N-15).
    const okLogout = await logoutPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout',
        {},
        { cookie: secondJar.cookieHeader, 'x-csrf-token': secondJar.csrfToken },
      ),
    );
    expect(okLogout.status).toBe(200);
    const clearCookies = okLogout.headers.getSetCookie().join(' | ');
    expect(clearCookies).toContain('ddl_session=;');
    expect(clearCookies).toContain('Max-Age=0');

    // Reusing the logged-out cookie is rejected server-side with 401.
    const replayLogout = await logoutPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout',
        {},
        { cookie: secondJar.cookieHeader, 'x-csrf-token': secondJar.csrfToken },
      ),
    );
    expect(replayLogout.status).toBe(401);
  });

  it('N-12, N-19, WEB-1: uses vague login errors and locks out repeated failed logins per (ip, email)', async () => {
    const signupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        {
          email: 'victim@example.com',
          password: 'strong-password-10',
        },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.50' },
      ),
    );
    expect(signupRes.status).toBe(201);

    // Vague error message: unknown email and wrong password return the exact same message.
    const unknownRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        { email: 'unknown@example.com', password: 'wrong-password' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.51' },
      ),
    );
    expect(unknownRes.status).toBe(401);
    const unknownBody = (await unknownRes.json()) as { error: { message: string } };
    expect(unknownBody.error.message).toBe('Invalid email or password');

    // 5 failed attempts for (198.51.100.88, victim@example.com) each return 401 with vague message.
    for (let i = 0; i < 5; i += 1) {
      const failRes = await loginPost(
        jsonReq(
          'http://localhost/api/v1/auth/login',
          { email: 'victim@example.com', password: 'wrong-password' },
          { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.88' },
        ),
      );
      expect(failRes.status).toBe(401);
      const failBody = (await failRes.json()) as { error: { message: string } };
      expect(failBody.error.message).toBe('Invalid email or password');
    }

    // Plaintext email must NEVER appear in RateLimitBucket keys (N-12).
    const db = await getTestDb();
    const buckets = await db.rateLimitBucket.findMany();
    expect(buckets.some((b) => b.key.includes('victim@example.com'))).toBe(false);

    // 6th attempt for that (ip, email) is locked out with 429 even with the correct password.
    const lockedRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        { email: 'victim@example.com', password: 'strong-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.88' },
      ),
    );
    expect(lockedRes.status).toBe(429);
    expect(lockedRes.headers.get('Retry-After')).toBeDefined();

    // Same email from a different IP is NOT locked out (1 email mapped per IP).
    const otherIpRes = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        { email: 'victim@example.com', password: 'strong-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.89' },
      ),
    );
    expect(otherIpRes.status).toBe(200);
  });

  it('N-19: enforces 10 requests per minute per IP on auth routes via RateLimitBucket', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T12:00:10.000Z'));
    try {
      for (let i = 0; i < 10; i += 1) {
        const res = await loginPost(
          jsonReq(
            'http://localhost/api/v1/auth/login',
            { email: `nobody-${i}@example.com`, password: 'wrong-password' },
            { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.77' },
          ),
        );
        expect(res.status).toBe(401);
      }

      const blocked = await loginPost(
        jsonReq(
          'http://localhost/api/v1/auth/login',
          { email: 'nobody-10@example.com', password: 'wrong-password' },
          { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.77' },
        ),
      );
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get('Retry-After')).toBeDefined();
      const body = (await blocked.json()) as { error: { code: string } };
      expect(body.error.code).toBe('RATE_LIMITED');
    } finally {
      vi.useRealTimers();
    }
  }, 15_000);

  it('N-19, N-12, WEB-1: treats distributed and horizontal credential stuffing as distinct attacks', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T13:00:10.000Z'));
    try {
      // Distributed stuffing: 15 failed attempts on one email from 15 distinct IPs.
      for (let i = 0; i < 15; i += 1) {
        const res = await loginPost(
          jsonReq(
            'http://localhost/api/v1/auth/login',
            { email: 'stuffed@example.com', password: 'wrong-password' },
            { ...preLoginCsrfHeaders(), 'x-forwarded-for': `198.51.100.${101 + i}` },
          ),
        );
        expect(res.status).toBe(401);
      }
      // 16th attempt from a brand-new IP is blocked by per-email stuffing defense.
      const distBlocked = await loginPost(
        jsonReq(
          'http://localhost/api/v1/auth/login',
          { email: 'stuffed@example.com', password: 'wrong-password' },
          { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.199' },
        ),
      );
      expect(distBlocked.status).toBe(429);
      expect(distBlocked.headers.get('Retry-After')).toBeDefined();

      // Horizontal stuffing: 20 failed attempts from one IP across 20 distinct emails over 3 minutes
      // (never tripping the 10 req/min auth_ip limit or 5/15m per-(ip, email) limit).
      for (let i = 0; i < 20; i += 1) {
        const minuteOffset = Math.floor(i / 8);
        vi.setSystemTime(new Date(`2026-12-03T13:0${minuteOffset}:10.000Z`));
        const res = await loginPost(
          jsonReq(
            'http://localhost/api/v1/auth/login',
            { email: `target-${i}@example.com`, password: 'wrong-password' },
            { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.200' },
          ),
        );
        expect(res.status).toBe(401);
      }
      // 21st attempt from that IP (new email, new minute) is blocked by horizontal stuffing defense.
      vi.setSystemTime(new Date('2026-12-03T13:04:10.000Z'));
      const horizBlocked = await loginPost(
        jsonReq(
          'http://localhost/api/v1/auth/login',
          { email: 'target-20@example.com', password: 'wrong-password' },
          { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.200' },
        ),
      );
      expect(horizBlocked.status).toBe(429);
      expect(horizBlocked.headers.get('Retry-After')).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  }, 30_000);

  it('AUTH-4, N-14, N-15, N-19, N-39: hardens password reset with CSRF, resend invalidation, per-email throttle, and reset lockout', async () => {
    const signupRes = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        { email: 'hardened-reset@example.com', password: 'strong-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.60' },
      ),
    );
    expect(signupRes.status).toBe(201);

    // Missing CSRF on forgot/reset returns 403.
    const forgotNoCsrf = await forgotPost(
      jsonReq('http://localhost/api/v1/auth/password/forgot', {
        email: 'hardened-reset@example.com',
      }),
    );
    expect(forgotNoCsrf.status).toBe(403);

    const resetNoCsrf = await resetPost(
      jsonReq('http://localhost/api/v1/auth/password/reset', {
        token: 'bad-token',
        password: 'new-strong-password-10',
      }),
    );
    expect(resetNoCsrf.status).toBe(403);

    // Resend invalidates earlier unused reset token; 4th send in 15m is silently throttled.
    for (let i = 0; i < 4; i += 1) {
      const r = await forgotPost(
        jsonReq(
          'http://localhost/api/v1/auth/password/forgot',
          { email: 'hardened-reset@example.com' },
          { ...preLoginCsrfHeaders(), 'x-forwarded-for': `198.51.100.${61 + i}` },
        ),
      );
      expect(r.status).toBe(200);
    }
    expect(sentEmails).toHaveLength(3);

    const firstToken = new URL(sentEmails[0]?.resetUrl ?? '').searchParams.get('resetToken') ?? '';
    const latestToken = new URL(sentEmails[2]?.resetUrl ?? '').searchParams.get('resetToken') ?? '';

    // First token was invalidated by resend.
    const staleAttempt = await resetPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/reset',
        { token: firstToken, password: 'new-strong-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.70' },
      ),
    );
    expect(staleAttempt.status).toBe(401);

    // 5 failed reset-token attempts lock out that IP with 429.
    for (let i = 0; i < 4; i += 1) {
      const bad = await resetPost(
        jsonReq(
          'http://localhost/api/v1/auth/password/reset',
          { token: `invalid-token-${i}`, password: 'new-strong-password-10' },
          { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.70' },
        ),
      );
      expect(bad.status).toBe(401);
    }
    const resetLocked = await resetPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/reset',
        { token: latestToken, password: 'new-strong-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '198.51.100.70' },
      ),
    );
    expect(resetLocked.status).toBe(429);

    // Valid latest token from a clean IP succeeds and rotates ddl_csrf cookie.
    const preResetCsrf = 'pre-reset-csrf-token-999';
    const okReset = await resetPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/reset',
        { token: latestToken, password: 'new-strong-password-10' },
        { ...preLoginCsrfHeaders(preResetCsrf), 'x-forwarded-for': '198.51.100.71' },
      ),
    );
    expect(okReset.status).toBe(200);
    const resetJar = extractCookieJar(okReset);
    expect(resetJar.csrfToken.length).toBeGreaterThan(16);
    expect(resetJar.csrfToken).not.toBe(preResetCsrf);
  });

  it('N-20, L-10, N-13: handles malformed inputs, header fallbacks, and ConsoleEmailSender', async () => {
    // Bad JSON body returns 400 VALIDATION.
    const invalidJsonRes = await signupPost(
      new Request('http://localhost/api/v1/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-real-ip': '192.0.2.5',
          ...preLoginCsrfHeaders(),
        },
        body: '{bad json',
      }),
    );
    expect(invalidJsonRes.status).toBe(400);

    // getClientIp falls back cleanly across headers.
    expect(
      getClientIp(new Request('http://localhost', { headers: { 'x-real-ip': '192.0.2.5' } })),
    ).toBe('192.0.2.5');
    expect(getClientIp(new Request('http://localhost'))).toBe('127.0.0.1');

    // assertPluginVersion throws on missing (when required) or malformed header.
    expect(() =>
      assertPluginVersion(new Request('http://localhost'), { required: true }),
    ).toThrow();
    expect(() =>
      assertPluginVersion(
        new Request('http://localhost', { headers: { 'x-plugin-version': 'bad' } }),
      ),
    ).toThrow();
    expect(() =>
      assertPluginVersion(
        new Request('http://localhost', { headers: { 'x-plugin-version': '1.2.0' } }),
      ),
    ).not.toThrow();

    // verifyPassword safely rejects malformed PHC hashes without throwing.
    expect(await verifyPassword('not-a-hash', 'secret')).toBe(false);
    expect(await verifyPassword('$argon2id$v=19$m=0,t=3,p=1$abc$def', 'secret')).toBe(false);
    expect(await verifyPassword('$argon2id$v=19$m=65536,t=3,p=1$$def', 'secret')).toBe(false);

    // parseCookieHeader tolerates malformed URI escapes.
    const parsedCookies = parseCookieHeader('ddl_session=abc; bad=%E0%A4%A');
    expect(parsedCookies.get('ddl_session')).toBe('abc');
    expect(parsedCookies.get('bad')).toBe('%E0%A4%A');

    // Unknown email on forgot password still returns 200 without sending email.
    const unknownForgot = await forgotPost(
      jsonReq(
        'http://localhost/api/v1/auth/password/forgot',
        { email: 'missing@example.com' },
        preLoginCsrfHeaders(),
      ),
    );
    expect(unknownForgot.status).toBe(200);
    expect(sentEmails).toHaveLength(0);

    // ConsoleEmailSender runs cleanly in test/dev/prod modes.
    const prevNodeEnv = process.env['NODE_ENV'];
    const consoleSender = new ConsoleEmailSender();
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    try {
      (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'development';
      _resetConfig();
      await consoleSender.sendPasswordResetEmail({
        to: 'a@example.com',
        resetUrl: 'http://localhost:3000/sign-in?resetToken=tok',
        expiresInMinutes: 60,
      });
      expect(stdoutSpy).toHaveBeenCalledOnce();

      (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'production';
      _resetConfig();
      await consoleSender.sendPasswordResetEmail({
        to: 'a@example.com',
        resetUrl: 'http://localhost:3000/sign-in?resetToken=tok',
        expiresInMinutes: 60,
      });
      expect(stderrSpy).toHaveBeenCalledOnce();
    } finally {
      (process.env as Record<string, string | undefined>)['NODE_ENV'] = prevNodeEnv;
      _resetConfig();
      stdoutSpy.mockRestore();
      stderrSpy.mockRestore();
    }
  });

  it('N-22: errorResponse maps unexpected exceptions to 500 INTERNAL with requestId and no stack trace', async () => {
    const res = errorResponse(new Error('secret stack trace should never leak'), 'req_xyz', {
      route: '/api/v1/auth/login',
      method: 'POST',
    });
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('secret stack trace should never leak');
    const parsed = JSON.parse(text) as { error: { code: string; requestId: string } };
    expect(parsed.error.code).toBe('INTERNAL');
    expect(parsed.error.requestId).toBe('req_xyz');
  });

  it('N-34, AUTH-1..AUTH-3, N-15: isolates tests strictly to *_test DB and preserves existing accounts across sign-out, wrong password, duplicate signup, and fresh plugin sign-in', async () => {
    const db = await getTestDb();
    const activeDb = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
    expect(activeDb[0]?.name.endsWith('_test')).toBe(true);

    // 1. Register new user.
    const signup1 = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        { email: 'returning@example.com', password: 'valid-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '203.0.113.10' },
      ),
    );
    expect(signup1.status).toBe(201);
    const createdUser = ((await signup1.json()) as { user: { id: string; email: string } }).user;

    // 2. Sign in, sign out, and sign in again with the same account ID.
    const login1 = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        { email: 'returning@example.com', password: 'valid-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '203.0.113.10' },
      ),
    );
    expect(login1.status).toBe(200);
    const jar1 = extractCookieJar(login1);
    expect(((await login1.json()) as { user: { id: string } }).user.id).toBe(createdUser.id);

    const logout1 = await logoutPost(
      jsonReq(
        'http://localhost/api/v1/auth/logout',
        {},
        { cookie: jar1.cookieHeader, 'x-csrf-token': jar1.csrfToken },
      ),
    );
    expect(logout1.status).toBe(200);

    // 8. Wrong password returns 401 without removing account.
    const wrongPass = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        { email: 'returning@example.com', password: 'wrong-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '203.0.113.10' },
      ),
    );
    expect(wrongPass.status).toBe(401);

    // 9. Re-registering with existing email is rejected with 409 CONFLICT without altering account.
    const dupSignup = await signupPost(
      jsonReq(
        'http://localhost/api/v1/auth/signup',
        { email: 'returning@example.com', password: 'another-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '203.0.113.11' },
      ),
    );
    expect(dupSignup.status).toBe(409);

    // Returning user signs in again with original credentials and connects a fresh plugin session.
    const login2 = await loginPost(
      jsonReq(
        'http://localhost/api/v1/auth/login',
        { email: 'returning@example.com', password: 'valid-password-10' },
        { ...preLoginCsrfHeaders(), 'x-forwarded-for': '203.0.113.10' },
      ),
    );
    expect(login2.status).toBe(200);
    const jar2 = extractCookieJar(login2);
    expect(((await login2.json()) as { user: { id: string } }).user.id).toBe(createdUser.id);

    const devStart = await devicePost(
      jsonReq('http://localhost/api/v1/auth/device', {}, { 'x-forwarded-for': '203.0.113.12' }),
    );
    const devData = (await devStart.json()) as { deviceCode: string; userCode: string };
    const approveRes = await deviceApprovePost(
      jsonReq(
        'http://localhost/api/v1/auth/device/approve',
        { userCode: devData.userCode, action: 'approve' },
        { cookie: jar2.cookieHeader, 'x-csrf-token': jar2.csrfToken },
      ),
    );
    expect(approveRes.status).toBe(200);

    const pollRes = await devicePollPost(
      jsonReq('http://localhost/api/v1/auth/device/poll', { deviceCode: devData.deviceCode }),
    );
    const pollData = (await pollRes.json()) as {
      status: string;
      token: string;
      user: { id: string };
    };
    expect(pollData.status).toBe('APPROVED');
    expect(pollData.user.id).toBe(createdUser.id);

    // 6. Expired plugin session is rejected by authenticateBearer with 401.
    await db.session.updateMany({
      where: { userId: createdUser.id, kind: 'PLUGIN' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(
      authenticateBearer(
        new Request('http://localhost/api/v1/billing/plan', {
          headers: { authorization: `Bearer ${pollData.token}` },
        }),
      ),
    ).rejects.toThrow();
  });
});
