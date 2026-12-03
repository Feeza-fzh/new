/**
 * Server-side helper for App Router pages to read the current authenticated web session.
 * Keeps Prisma strictly inside apps/web/src/server (A-05).
 */
import { cookies } from 'next/headers';
import type { AuthUserSummary } from '@ddl/shared';
import { db } from '../db';
import { sha256Hex } from './crypto';
import { SESSION_COOKIE_NAME } from './session';

export async function getCurrentWebUser(): Promise<AuthUserSummary | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const now = new Date();
  const session = await db.session.findUnique({
    where: { tokenHash: sha256Hex(rawToken) },
    include: { user: true },
  });

  if (
    !session ||
    session.kind !== 'WEB' ||
    session.revokedAt !== null ||
    session.expiresAt <= now
  ) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    plan: session.user.plan,
    emailVerified: session.user.emailVerifiedAt !== null,
  };
}
