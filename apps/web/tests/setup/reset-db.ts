// Real-PostgreSQL state reset between integration tests (write-integration-test Step 2).
import type { PrismaClient } from '@prisma/client';
import { resolveTestDatabaseUrl } from './test-db-guard.js';

/**
 * Return the single shared Prisma client configured against DATABASE_URL_TEST.
 * Always verifies the local *_test database guard first (N-34, A-09).
 */
export async function getTestDb(): Promise<PrismaClient> {
  const testUrl = resolveTestDatabaseUrl();
  process.env['DATABASE_URL'] = testUrl;
  const { db } = await import('../../src/server/db.js');
  return db;
}

/**
 * Empty every application table (preserving _prisma_migrations) so integration tests stay isolated.
 */
export async function resetTestDb(): Promise<void> {
  // Re-verify the guard immediately before any destructive statement (N-34).
  resolveTestDatabaseUrl();
  const db = await getTestDb();

  // Defense-in-depth (N-34): verify the live PostgreSQL connection itself targets a *_test DB.
  const activeRows = await db.$queryRaw<Array<{ name: string }>>`
    SELECT current_database() AS name
  `;
  const activeDbName = activeRows[0]?.name ?? '';
  if (!activeDbName.endsWith('_test')) {
    throw new Error(
      `Refusing to truncate non-test database "${activeDbName}". Active Prisma client must target a *_test database (N-34).`,
    );
  }

  const tables = await db.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  `;

  if (tables.length === 0) {
    return;
  }

  const quoted = tables.map((row) => `"${row.tablename.replace(/"/g, '""')}"`).join(', ');
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE;`);
}
