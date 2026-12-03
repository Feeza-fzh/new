/**
 * Authentication business rules (AUTH-1..AUTH-4, WEB-1).
 *
 * Rules enforced here (A-06):
 * - N-13: argon2id password hashing (10+ chars); SHA-256 token hashing only.
 * - N-15: 30-day sessions; logout revokes session; logout-all & password reset revoke all sessions.
 * - N-16: device codes expire after 10 minutes and work once.
 * - N-31: UTC timestamps.
 * - N-39: password reset links are single-use and valid for 60 minutes.
 */
import { Prisma, type User } from '@prisma/client';
import {
  AppError,
  type AuthUserSummary,
  type DevicePollResponse,
  type DeviceStartResponse,
} from '@ddl/shared';
import { config } from '../config';
import { db } from '../db';
import { getEmailSender } from '../email/index';
import { logger } from '../logger';
import {
  DUMMY_PASSWORD_HASH,
  generateOpaqueToken,
  generateUserCode,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../auth/crypto';
import { createSessionRecord } from '../auth/session';
import { assertWithinRateLimit, recordRateLimitFailure, resetRateLimit } from '../rate-limit';

const DEVICE_CODE_TTL_SECONDS = 600; // N-16: 10 minutes
const DEVICE_POLL_INTERVAL_SECONDS = 2; // N-16: 2 seconds
const PASSWORD_RESET_TTL_MINUTES = 60; // N-39: 60 minutes

function toUserSummary(user: User): AuthUserSummary {
  return {
    id: user.id,
    email: user.email,
    plan: user.plan,
    emailVerified: user.emailVerifiedAt !== null,
  };
}

/**
 * AUTH-1, N-13: Create account with argon2id hash + initial web session.
 * Revokes any pre-existing session cookie token to prevent session fixation.
 */
export async function signupUser(options: {
  email: string;
  password: string;
  previousSessionToken?: string | null;
}): Promise<{ user: AuthUserSummary; rawToken: string; expiresAt: Date }> {
  const email = options.email.trim().toLowerCase();
  const passwordHash = await hashPassword(options.password);

  try {
    return await db.$transaction(async (tx) => {
      if (options.previousSessionToken) {
        await tx.session.updateMany({
          where: { tokenHash: sha256Hex(options.previousSessionToken), revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
        },
      });
      const session = await createSessionRecord(tx, { userId: user.id, kind: 'WEB' });
      logger.info({ userId: user.id, message: 'User account created' });
      return {
        user: toUserSummary(user),
        rawToken: session.rawToken,
        expiresAt: session.expiresAt,
      };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('CONFLICT', 'An account with this email already exists');
    }
    throw error;
  }
}

/**
 * WEB-1, N-13, N-15, N-19: Authenticate web user by email & password and issue 30-day WEB session.
 * - Enforces per-(ip, email) brute-force lockout (5 failures / 15m).
 * - Treats credential stuffing as a distinct attack:
 *   - Distributed stuffing: max 15 failures / 15m per email across all IPs.
 *   - Horizontal stuffing: max 20 failures / 15m per IP across all emails.
 * - Uses uniform timing and vague "Invalid email or password" errors to avoid account enumeration.
 * - Revokes any pre-existing session cookie token to prevent session fixation.
 */
export async function loginUser(options: {
  email: string;
  password: string;
  clientIp?: string;
  previousSessionToken?: string | null;
}): Promise<{ user: AuthUserSummary; rawToken: string; expiresAt: Date }> {
  const email = options.email.trim().toLowerCase();
  const clientIp = options.clientIp ?? '127.0.0.1';
  // N-12, N-19: hash identifiers so RateLimitBucket never stores plaintext emails or raw IPs.
  const ipEmailId = sha256Hex(`${clientIp}:${email}`);
  const emailId = sha256Hex(email);
  const ipId = sha256Hex(clientIp);

  await assertWithinRateLimit({ scope: 'login_fail_ip_email', identifier: ipEmailId });
  await assertWithinRateLimit({ scope: 'login_stuffing_email', identifier: emailId });
  await assertWithinRateLimit({ scope: 'login_stuffing_ip', identifier: ipId });

  const user = await db.user.findUnique({ where: { email } });
  const valid = user
    ? await verifyPassword(user.passwordHash, options.password)
    : (await verifyPassword(DUMMY_PASSWORD_HASH, options.password), false);

  if (!user || !valid) {
    await recordRateLimitFailure({ scope: 'login_fail_ip_email', identifier: ipEmailId });
    await recordRateLimitFailure({ scope: 'login_stuffing_email', identifier: emailId });
    await recordRateLimitFailure({ scope: 'login_stuffing_ip', identifier: ipId });
    throw new AppError('UNAUTHORIZED', 'Invalid email or password');
  }

  await resetRateLimit({ scope: 'login_fail_ip_email', identifier: ipEmailId });

  const session = await db.$transaction(async (tx) => {
    if (options.previousSessionToken) {
      await tx.session.updateMany({
        where: { tokenHash: sha256Hex(options.previousSessionToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return createSessionRecord(tx, { userId: user.id, kind: 'WEB' });
  });

  logger.info({ userId: user.id, message: 'Web session created' });
  return {
    user: toUserSummary(user),
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

/**
 * AUTH-3, N-15: Revoke one session.
 */
export async function logoutSession(options: { sessionId: string; userId: string }): Promise<void> {
  await db.session.updateMany({
    where: { id: options.sessionId, userId: options.userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  logger.info({ userId: options.userId, message: 'Session revoked' });
}

/**
 * WEB-1, N-15: Revoke every active session of the account.
 */
export async function logoutAllSessions(options: { userId: string }): Promise<{ count: number }> {
  const result = await db.session.updateMany({
    where: { userId: options.userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  logger.info({ userId: options.userId, message: 'All sessions revoked' });
  return { count: result.count };
}

/**
 * AUTH-2, N-13, N-16: Start plugin device-code sign-in flow.
 */
export async function startDeviceAuth(options?: { now?: Date }): Promise<DeviceStartResponse> {
  const now = options?.now ?? new Date();
  const expiresAt = new Date(now.getTime() + DEVICE_CODE_TTL_SECONDS * 1000);
  const deviceCode = generateOpaqueToken(32);
  const deviceCodeHash = sha256Hex(deviceCode);

  let userCode = generateUserCode();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await db.deviceCode.create({
        data: {
          deviceCodeHash,
          userCode,
          status: 'PENDING',
          expiresAt,
        },
      });
      const verifyUrl = `${config().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/device?code=${userCode}`;
      return {
        deviceCode,
        userCode,
        verifyUrl,
        expiresIn: DEVICE_CODE_TTL_SECONDS,
        interval: DEVICE_POLL_INTERVAL_SECONDS,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        userCode = generateUserCode();
        continue;
      }
      throw error;
    }
  }

  throw new AppError('INTERNAL', 'Unable to allocate device sign-in code');
}

/**
 * AUTH-2, N-13, N-15, N-16: Poll device sign-in flow; exchange approved code once for Bearer token.
 */
export async function pollDeviceAuth(options: {
  deviceCode: string;
  now?: Date;
}): Promise<DevicePollResponse> {
  const now = options.now ?? new Date();
  const deviceCodeHash = sha256Hex(options.deviceCode);

  const record = await db.deviceCode.findUnique({ where: { deviceCodeHash } });
  if (!record || record.expiresAt <= now || record.status === 'CONSUMED') {
    throw new AppError('UNAUTHORIZED', 'Device code is invalid, consumed, or expired');
  }

  if (record.status === 'PENDING') {
    await db.deviceCode.update({
      where: { id: record.id },
      data: { lastPolledAt: now },
    });
    return { status: 'PENDING' };
  }

  const approvedUserId = record.userId;
  if (!approvedUserId) {
    throw new AppError('UNAUTHORIZED', 'Device code is invalid');
  }

  // N-16: consume atomically so a code can only ever exchange for one session token.
  return db.$transaction(async (tx) => {
    const consumed = await tx.deviceCode.updateMany({
      where: {
        id: record.id,
        status: 'APPROVED',
        expiresAt: { gt: now },
      },
      data: {
        status: 'CONSUMED',
        lastPolledAt: now,
      },
    });

    if (consumed.count === 0) {
      throw new AppError('UNAUTHORIZED', 'Device code has already been used or expired');
    }

    const user = await tx.user.findUnique({ where: { id: approvedUserId } });
    if (!user) {
      throw new AppError('UNAUTHORIZED', 'User not found');
    }

    const session = await createSessionRecord(tx, {
      userId: user.id,
      kind: 'PLUGIN',
      now,
    });
    logger.info({ userId: user.id, message: 'Plugin device session issued' });

    return {
      status: 'APPROVED',
      token: session.rawToken,
      expiresAt: session.expiresAt.toISOString(),
      user: toUserSummary(user),
    };
  });
}

/**
 * AUTH-2, WEB-1, N-16: Approve or deny a pending device code from an authenticated web session.
 */
export async function approveOrDenyDeviceCode(options: {
  userId: string;
  userCode: string;
  action: 'approve' | 'deny';
  now?: Date;
}): Promise<{ status: 'APPROVED' | 'DENIED' }> {
  const now = options.now ?? new Date();
  const normalizedCode = options.userCode.trim().toUpperCase();

  const existing = await db.deviceCode.findUnique({ where: { userCode: normalizedCode } });
  if (!existing || existing.expiresAt <= now) {
    throw new AppError('NOT_FOUND', 'Device code not found or expired');
  }

  const nextStatus = options.action === 'approve' ? 'APPROVED' : 'CONSUMED';
  const updated = await db.deviceCode.updateMany({
    where: {
      id: existing.id,
      status: 'PENDING',
      expiresAt: { gt: now },
    },
    data: {
      status: nextStatus,
      userId: options.action === 'approve' ? options.userId : null,
    },
  });

  if (updated.count === 0) {
    throw new AppError('CONFLICT', 'Device code has already been handled');
  }

  logger.info({ userId: options.userId, message: `Device code ${options.action}` });
  return { status: options.action === 'approve' ? 'APPROVED' : 'DENIED' };
}

/**
 * AUTH-4, N-12, N-13, N-19, N-39, L-10: Issue a 60-minute single-use password reset link via EmailSender.
 * - Silently throttles per-email reset requests (max 3 / 15m) without revealing account existence.
 * - Invalidates prior unused reset tokens for the account so only the latest link works.
 */
export async function requestPasswordReset(options: {
  email: string;
  now?: Date;
}): Promise<{ ok: true }> {
  const now = options.now ?? new Date();
  const email = options.email.trim().toLowerCase();
  const emailId = sha256Hex(email);
  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    return { ok: true };
  }

  try {
    await assertWithinRateLimit({ scope: 'password_reset_email', identifier: emailId, now });
  } catch {
    // Return the same vague 200 response so per-email throttling never leaks account existence.
    return { ok: true };
  }
  await recordRateLimitFailure({ scope: 'password_reset_email', identifier: emailId, now });

  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

  await db.$transaction(async (tx) => {
    await tx.passwordReset.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });
    await tx.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });
  });

  const resetUrl = `${config().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/sign-in?resetToken=${encodeURIComponent(rawToken)}`;
  await getEmailSender().sendPasswordResetEmail({
    to: user.email,
    resetUrl,
    expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
  });

  logger.info({ userId: user.id, message: 'Password reset requested' });
  return { ok: true };
}

/**
 * AUTH-4, N-13, N-15, N-19, N-39: Consume single-use reset token (< 60m), set argon2id password,
 * invalidate all remaining reset tokens, revoke all active sessions, and reset email stuffing lockouts.
 */
export async function resetPassword(options: {
  token: string;
  password: string;
  clientIp?: string;
  now?: Date;
}): Promise<{ ok: true }> {
  const now = options.now ?? new Date();
  const ipId = sha256Hex(options.clientIp ?? '127.0.0.1');
  await assertWithinRateLimit({ scope: 'reset_fail_ip', identifier: ipId, now });

  const tokenHash = sha256Hex(options.token);
  const resetRow = await db.passwordReset.findUnique({ where: { tokenHash } });
  if (!resetRow || resetRow.usedAt !== null || resetRow.expiresAt <= now) {
    await recordRateLimitFailure({ scope: 'reset_fail_ip', identifier: ipId, now });
    throw new AppError('UNAUTHORIZED', 'Password reset token is invalid or expired');
  }

  const newPasswordHash = await hashPassword(options.password);

  const user = await db.$transaction(async (tx) => {
    const claimed = await tx.passwordReset.updateMany({
      where: {
        id: resetRow.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (claimed.count === 0) {
      throw new AppError('UNAUTHORIZED', 'Password reset token is invalid or expired');
    }

    // Invalidate any other outstanding reset tokens for this account.
    await tx.passwordReset.updateMany({
      where: { userId: resetRow.userId, usedAt: null },
      data: { usedAt: now },
    });

    const updatedUser = await tx.user.update({
      where: { id: resetRow.userId },
      data: { passwordHash: newPasswordHash },
    });

    // N-15, R16: revoke every active session of the account on password reset.
    await tx.session.updateMany({
      where: { userId: resetRow.userId, revokedAt: null },
      data: { revokedAt: now },
    });

    return updatedUser;
  });

  await resetRateLimit({ scope: 'reset_fail_ip', identifier: ipId });
  await resetRateLimit({ scope: 'login_stuffing_email', identifier: sha256Hex(user.email) });

  logger.info({ userId: resetRow.userId, message: 'Password reset completed' });
  return { ok: true };
}
