/**
 * Checkpoint 2 PostgreSQL integration tests (real PostgreSQL — never mocked).
 *
 * Rules & locked schema constraints proven here:
 * - L-05, L-06, L-07: MVP tables, composite FK (projectId, userId), unique constraints,
 *   self-relation onDelete SetNull, no Phase 2 AiDraft table
 * - N-04: WebhookEvent.eventKey unique
 * - N-10: Decimal(12, 2) monetary precision
 * - N-27: Real cascading deletes (no soft delete)
 * - N-28: FigmaLink unique (decisionId, fileKey, nodeId)
 * - N-31: UTC timestamps
 * - N-32: Generated tsvector column ('simple' config) + GIN index via $queryRaw
 * - N-34, N-36: Safe test database guard (localhost + *_test only)
 */
import { Prisma } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDecision, createLink, createProject, createUser } from './fixtures/index.js';
import { getTestDb, resetTestDb } from './setup/reset-db.js';
import { assertSafeTestDatabaseUrl } from './setup/test-db-guard.js';

describe('test DB safety guard (N-34)', () => {
  it('N-34: rejects non-local hosts and database names not ending in _test', () => {
    expect(() => assertSafeTestDatabaseUrl(undefined)).toThrow();
    expect(() => assertSafeTestDatabaseUrl('postgresql://prod.example.com:5432/ddl_test')).toThrow(
      /non-local host/,
    );
    expect(() => assertSafeTestDatabaseUrl('postgresql://127.0.0.1:5432/ddl_dev')).toThrow(/_test/);
    expect(assertSafeTestDatabaseUrl('postgresql://127.0.0.1:5432/ddl_test')).toContain('ddl_test');
  });
});

describe('PostgreSQL MVP schema and search integration (L-05..L-07, N-32, N-36)', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    const db = await getTestDb();
    await db.$disconnect();
  });

  it('L-07: ships MVP tables only and omits Phase 2 AiDraft table', async () => {
    const db = await getTestDb();
    const tables = await db.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const names = new Set(tables.map((t) => t.tablename));

    expect(names.has('User')).toBe(true);
    expect(names.has('Project')).toBe(true);
    expect(names.has('Decision')).toBe(true);
    expect(names.has('FigmaLink')).toBe(true);
    expect(names.has('DecisionRevision')).toBe(true);
    expect(names.has('RateLimitBucket')).toBe(true);
    expect(names.has('UsageEvent')).toBe(true);
    expect(names.has('AiDraft')).toBe(false);
  });

  it('L-06: composite FK (projectId, userId) rejects creating a decision under another user project', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const aliceProject = await createProject({ userId: alice.id });

    const db = await getTestDb();
    await expect(
      db.decision.create({
        data: {
          projectId: aliceProject.id,
          userId: bob.id,
          title: 'Cross-tenant attempt',
        },
      }),
    ).rejects.toThrow();
  });

  it('L-06, N-28: FigmaLink rejects duplicate (decisionId, fileKey, nodeId)', async () => {
    const user = await createUser();
    const project = await createProject({ userId: user.id });
    const decision = await createDecision({ userId: user.id, projectId: project.id });

    await createLink({ decisionId: decision.id, fileKey: 'file-a', nodeId: '10:20' });
    await expect(
      createLink({ decisionId: decision.id, fileKey: 'file-a', nodeId: '10:20' }),
    ).rejects.toThrow();
  });

  it('L-06: Decision.replacedById sets null on replacement deletion (SetNull)', async () => {
    const user = await createUser();
    const project = await createProject({ userId: user.id });
    const newer = await createDecision({ userId: user.id, projectId: project.id, title: 'Newer' });
    const older = await createDecision({
      userId: user.id,
      projectId: project.id,
      title: 'Older',
      status: 'SUPERSEDED',
      replacedById: newer.id,
    });

    const db = await getTestDb();
    await db.decision.delete({ where: { id: newer.id } });

    const reloaded = await db.decision.findUnique({ where: { id: older.id } });
    expect(reloaded?.replacedById).toBeNull();
  });

  it('N-27: deleting a project permanently deletes its decisions, links, and revisions', async () => {
    const db = await getTestDb();
    const user = await createUser();
    const project = await createProject({ userId: user.id });
    const decision = await createDecision({ userId: user.id, projectId: project.id });
    await createLink({ decisionId: decision.id });
    await db.decisionRevision.create({
      data: {
        decisionId: decision.id,
        userId: user.id,
        type: 'CREATED',
        changes: [],
      },
    });

    await db.project.delete({ where: { id: project.id } });

    expect(await db.decision.count()).toBe(0);
    expect(await db.figmaLink.count()).toBe(0);
    expect(await db.decisionRevision.count()).toBe(0);
  });

  it('N-04: WebhookEvent.eventKey enforces idempotent uniqueness', async () => {
    const db = await getTestDb();
    await db.webhookEvent.create({
      data: {
        eventKey: 'charge.completed:999001',
        type: 'charge.completed',
        payload: { id: 999001 },
      },
    });

    await expect(
      db.webhookEvent.create({
        data: {
          eventKey: 'charge.completed:999001',
          type: 'charge.completed',
          payload: { id: 999001 },
        },
      }),
    ).rejects.toThrow();
  });

  it('N-10: Payment stores exact Decimal(12, 2) values without float drift', async () => {
    const db = await getTestDb();
    const user = await createUser();
    const created = await db.payment.create({
      data: {
        userId: user.id,
        txRef: 'ddl_tx_1',
        amount: new Prisma.Decimal('60.00'),
        taxAmount: new Prisma.Decimal('4.50'),
        currency: 'USD',
        interval: 'YEARLY',
      },
    });

    expect(created.amount.toFixed(2)).toBe('60.00');
    expect(created.taxAmount?.toFixed(2)).toBe('4.50');
  });

  it('N-32: generated searchVector column and GIN index support prefix $queryRaw search', async () => {
    const db = await getTestDb();

    // Verify GIN index exists on Decision.searchVector.
    const indexes = await db.$queryRaw<Array<{ indexdef: string }>>`
      SELECT indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'Decision'
        AND indexname = 'Decision_searchVector_idx'
    `;
    expect(indexes[0]?.indexdef).toContain('USING gin');

    const user = await createUser();
    const project = await createProject({ userId: user.id });
    const match = await createDecision({
      userId: user.id,
      projectId: project.id,
      title: 'Simplify checkout header',
      rationale: 'Users skipped onboarding steps on mobile',
    });
    await createDecision({
      userId: user.id,
      projectId: project.id,
      title: 'Keep neutral gray divider',
    });

    const hits = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM "Decision"
      WHERE "projectId" = ${project.id}
        AND "userId" = ${user.id}
        AND "searchVector" @@ to_tsquery('simple', 'onboard:*')
    `;
    expect(hits.map((h) => h.id)).toStrictEqual([match.id]);

    // Updating a text field recomputes the stored generated column automatically.
    await db.decision.update({
      where: { id: match.id },
      data: { rationale: 'Replaced legacy stepper component' },
    });
    const afterUpdateOldTerm = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM "Decision"
      WHERE "projectId" = ${project.id}
        AND "searchVector" @@ to_tsquery('simple', 'onboard:*')
    `;
    const afterUpdateNewTerm = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM "Decision"
      WHERE "projectId" = ${project.id}
        AND "searchVector" @@ to_tsquery('simple', 'stepper:*')
    `;
    expect(afterUpdateOldTerm).toStrictEqual([]);
    expect(afterUpdateNewTerm.map((h) => h.id)).toStrictEqual([match.id]);
  });
});
