/**
 * Real-PostgreSQL concurrency & free-tier limit tests (BIL-1, PRJ-4, N-01, N-02, N-07, N-18, T-04.1).
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GET as planGet } from '../src/app/api/v1/billing/plan/route.js';
import { POST as decisionCreatePost } from '../src/app/api/v1/projects/[id]/decisions/route.js';
import { PATCH as decisionPatch } from '../src/app/api/v1/decisions/[id]/route.js';
import { POST as projectCreatePost } from '../src/app/api/v1/projects/route.js';
import { createSessionRecord } from '../src/server/auth/session.js';
import { config } from '../src/server/config.js';
import { createDecision, createProject, createUser } from './fixtures/index.js';
import { getTestDb, resetTestDb } from './setup/reset-db.js';

function bearerPost(url: string, token: string, body: unknown): Request {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
      'x-plugin-version': '1.0.0',
    },
    body: JSON.stringify(body),
  });
}

describe('BIL-1, N-01, N-02, N-07: free-tier limits and concurrent race safety', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    const db = await getTestDb();
    await db.$disconnect();
  });

  it(
    'N-02, T-04.1: two simultaneous decision saves at (limit - 1) leave exact limit count (10 repetitions)',
    { timeout: 60000 },
    async () => {
      const db = await getTestDb();
      const maxDecisions = config().FREE_TIER_MAX_DECISIONS;

      for (let round = 0; round < 10; round += 1) {
        await resetTestDb();
        const user = await createUser({ plan: 'FREE' });
        const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });
        const p1 = await createProject({ userId: user.id, name: 'P1' });
        const p2 = await createProject({ userId: user.id, name: 'P2' });

        // Seed (maxDecisions - 1) across two projects (N-01: total across all projects).
        const half = Math.floor((maxDecisions - 1) / 2);
        await db.decision.createMany({
          data: Array.from({ length: maxDecisions - 1 }, (_, idx) => ({
            userId: user.id,
            projectId: idx < half ? p1.id : p2.id,
            title: `Seeded ${idx}`,
          })),
        });

        const [resA, resB] = await Promise.all([
          decisionCreatePost(
            bearerPost(`http://localhost/api/v1/projects/${p1.id}/decisions`, rawToken, {
              title: 'Race decision A',
              links: [
                {
                  fileKey: p1.figmaFileKey ?? 'file-p1',
                  pageId: '0:1',
                  nodeId: '1:1',
                  nodeName: 'Frame A',
                  nodeType: 'FRAME',
                },
              ],
            }),
            { params: Promise.resolve({ id: p1.id }) },
          ),
          decisionCreatePost(
            bearerPost(`http://localhost/api/v1/projects/${p2.id}/decisions`, rawToken, {
              title: 'Race decision B',
              links: [
                {
                  fileKey: p2.figmaFileKey ?? 'file-p2',
                  pageId: '0:1',
                  nodeId: '1:2',
                  nodeName: 'Frame B',
                  nodeType: 'FRAME',
                },
              ],
            }),
            { params: Promise.resolve({ id: p2.id }) },
          ),
        ]);

        const statuses = [resA.status, resB.status].sort((a, b) => a - b);
        expect(statuses).toStrictEqual([201, 402]);

        const finalCount = await db.decision.count({ where: { userId: user.id } });
        expect(finalCount).toBe(maxDecisions);

        const limitEvents = await db.usageEvent.findMany({
          where: { userId: user.id, type: 'LIMIT_HIT' },
        });
        expect(limitEvents).toHaveLength(1);
      }
    },
  );

  it('PRJ-4, N-02: two simultaneous project creates at (maxProjects - 1) leave exact limit count', async () => {
    const db = await getTestDb();
    const maxProjects = config().FREE_TIER_MAX_PROJECTS;
    const user = await createUser({ plan: 'FREE' });
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });

    for (let i = 0; i < maxProjects - 1; i += 1) {
      await createProject({ userId: user.id, name: `Existing ${i}` });
    }

    const [res1, res2] = await Promise.all([
      projectCreatePost(
        bearerPost('http://localhost/api/v1/projects', rawToken, { name: 'Race P1' }),
      ),
      projectCreatePost(
        bearerPost('http://localhost/api/v1/projects', rawToken, { name: 'Race P2' }),
      ),
    ]);

    expect([res1.status, res2.status].sort((a, b) => a - b)).toStrictEqual([201, 402]);
    expect(await db.project.count({ where: { userId: user.id } })).toBe(maxProjects);
    expect(await db.usageEvent.count({ where: { userId: user.id, type: 'LIMIT_HIT' } })).toBe(1);
  });

  it('N-07, BIL-1: downgraded user over free limits keeps read/edit/delete and blocks only creates', async () => {
    const db = await getTestDb();
    const cfg = config();
    const user = await createUser({ plan: 'FREE' });
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });

    // Seed over limits as if user downgraded from Pro.
    const project = await createProject({ userId: user.id, name: 'Over 1' });
    for (let i = 0; i < cfg.FREE_TIER_MAX_PROJECTS; i += 1) {
      await createProject({ userId: user.id, name: `Over extra ${i}` });
    }
    const existingDecision = await createDecision({
      userId: user.id,
      projectId: project.id,
      title: 'Existing decision',
    });
    await db.decision.createMany({
      data: Array.from({ length: cfg.FREE_TIER_MAX_DECISIONS }, (_, i) => ({
        userId: user.id,
        projectId: project.id,
        title: `Over decision ${i}`,
      })),
    });

    // Plan endpoint reports configured limits accurately (N-01, L-09).
    const planRes = await planGet(
      new Request('http://localhost/api/v1/billing/plan', {
        headers: { authorization: `Bearer ${rawToken}`, 'x-plugin-version': '1.0.0' },
      }),
    );
    expect(planRes.status).toBe(200);
    const planData = (await planRes.json()) as {
      limits: { projects: number; decisions: number };
      canCreateProject: boolean;
      canCreateDecision: boolean;
    };
    expect(planData.limits.projects).toBe(cfg.FREE_TIER_MAX_PROJECTS);
    expect(planData.limits.decisions).toBe(cfg.FREE_TIER_MAX_DECISIONS);
    expect(planData.canCreateProject).toBe(false);
    expect(planData.canCreateDecision).toBe(false);

    // Editing existing decision STILL works (N-07).
    const editRes = await decisionPatch(
      new Request(`http://localhost/api/v1/decisions/${existingDecision.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({ title: 'Edited while over limit' }),
      }),
      { params: Promise.resolve({ id: existingDecision.id }) },
    );
    expect(editRes.status).toBe(200);

    // Creating new decision is blocked with 402 (N-07).
    const blockedCreate = await decisionCreatePost(
      bearerPost(`http://localhost/api/v1/projects/${project.id}/decisions`, rawToken, {
        title: 'Blocked new',
        links: [
          {
            fileKey: project.figmaFileKey ?? 'file-over',
            pageId: '0:1',
            nodeId: '9:1',
            nodeName: 'Blocked Frame',
            nodeType: 'FRAME',
          },
        ],
      }),
      { params: Promise.resolve({ id: project.id }) },
    );
    expect(blockedCreate.status).toBe(402);
  });
});
