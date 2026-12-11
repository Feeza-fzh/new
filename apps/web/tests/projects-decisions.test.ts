/**
 * Real-PostgreSQL integration tests for projects, decisions, revisions, supersede,
 * Figma links, user isolation, and full-text search.
 *
 * Rules covered: N-11, N-14, N-18, N-20, N-23..N-28, N-32, STA-1..STA-5, FIG-2..FIG-7, LOG-1..LOG-5, EDT-1..EDT-2.
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DELETE as decisionDelete,
  GET as decisionGet,
  PATCH as decisionPatch,
} from '../src/app/api/v1/decisions/[id]/route.js';
import { POST as linksPost } from '../src/app/api/v1/decisions/[id]/links/route.js';
import { GET as revisionsGet } from '../src/app/api/v1/decisions/[id]/revisions/route.js';
import { POST as supersedePost } from '../src/app/api/v1/decisions/[id]/supersede/route.js';
import { DELETE as linkDelete, PATCH as linkPatch } from '../src/app/api/v1/links/[id]/route.js';
import {
  GET as decisionsListGet,
  POST as decisionCreatePost,
} from '../src/app/api/v1/projects/[id]/decisions/route.js';
import {
  DELETE as projectDelete,
  GET as projectGet,
  PATCH as projectPatch,
} from '../src/app/api/v1/projects/[id]/route.js';
import { GET as projectsGet, POST as projectCreatePost } from '../src/app/api/v1/projects/route.js';
import { createSessionRecord } from '../src/server/auth/session.js';
import { createDecision, createLink, createProject, createUser } from './fixtures/index.js';
import { getTestDb, resetTestDb } from './setup/reset-db.js';

function authReq(
  url: string,
  method: string,
  token: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Request {
  return new Request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      'x-plugin-version': '1.0.0',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...extraHeaders,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('Checkpoint 4: Projects, Decisions, Links, Supersede, and Search', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    const db = await getTestDb();
    await db.$disconnect();
  });

  it('N-11, N-14, PRD 7.4: isolates every project, decision, revision, supersede, and link route with 404', async () => {
    const db = await getTestDb();
    const alice = await createUser();
    const bob = await createUser();
    const { rawToken: bobToken } = await createSessionRecord(db, {
      userId: bob.id,
      kind: 'PLUGIN',
    });
    const aliceProject = await createProject({ userId: alice.id });
    const aliceDecision = await createDecision({ userId: alice.id, projectId: aliceProject.id });
    const aliceLink = await createLink({ decisionId: aliceDecision.id });

    // Unauthenticated & outdated plugin checks.
    const unauth = await projectsGet(new Request('http://localhost/api/v1/projects'));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('Access-Control-Allow-Origin')).toBe('null');
    expect(unauth.headers.get('Access-Control-Allow-Credentials')).toBeNull();

    const upgrade = await projectsGet(
      authReq('http://localhost/api/v1/projects', 'GET', bobToken, undefined, {
        'x-plugin-version': '0.5.0',
      }),
    );
    expect(upgrade.status).toBe(426);

    // Every User B attempt on User A resources returns 404 (never 403).
    const pCtx = { params: Promise.resolve({ id: aliceProject.id }) };
    const dCtx = { params: Promise.resolve({ id: aliceDecision.id }) };
    const lCtx = { params: Promise.resolve({ id: aliceLink.id }) };

    const checks = await Promise.all([
      projectGet(authReq('http://localhost/api/v1/projects/x', 'GET', bobToken), pCtx),
      projectPatch(
        authReq('http://localhost/api/v1/projects/x', 'PATCH', bobToken, { name: 'Hack' }),
        pCtx,
      ),
      projectDelete(authReq('http://localhost/api/v1/projects/x', 'DELETE', bobToken), pCtx),
      decisionsListGet(
        authReq('http://localhost/api/v1/projects/x/decisions', 'GET', bobToken),
        pCtx,
      ),
      decisionCreatePost(
        authReq('http://localhost/api/v1/projects/x/decisions', 'POST', bobToken, {
          title: 'Hi',
          links: [{ fileKey: 'f', pageId: 'p', nodeId: '1:1', nodeName: 'n', nodeType: 'FRAME' }],
        }),
        pCtx,
      ),
      decisionGet(authReq('http://localhost/api/v1/decisions/x', 'GET', bobToken), dCtx),
      decisionPatch(
        authReq('http://localhost/api/v1/decisions/x', 'PATCH', bobToken, { title: 'Hi' }),
        dCtx,
      ),
      decisionDelete(authReq('http://localhost/api/v1/decisions/x', 'DELETE', bobToken), dCtx),
      revisionsGet(authReq('http://localhost/api/v1/decisions/x/revisions', 'GET', bobToken), dCtx),
      linksPost(
        authReq('http://localhost/api/v1/decisions/x/links', 'POST', bobToken, {
          links: [{ fileKey: 'f', pageId: 'p', nodeId: '1:1', nodeName: 'n', nodeType: 'FRAME' }],
        }),
        dCtx,
      ),
      supersedePost(
        authReq('http://localhost/api/v1/decisions/x/supersede', 'POST', bobToken, {
          statusReason: 'valid reason',
        }),
        dCtx,
      ),
      linkPatch(
        authReq('http://localhost/api/v1/links/x', 'PATCH', bobToken, {
          fileKey: 'f',
          pageId: 'p',
          nodeId: '2:2',
          nodeName: 'n2',
          nodeType: 'FRAME',
        }),
        lCtx,
      ),
      linkDelete(authReq('http://localhost/api/v1/links/x', 'DELETE', bobToken), lCtx),
    ]);

    for (const res of checks) {
      expect(res.status).toBe(404);
    }
  });

  it('PRJ-1..PRJ-5, DEC-1..DEC-4, N-23, N-24, N-27: CRUD, title-only save, revisions, and status reason rules', async () => {
    const db = await getTestDb();
    const user = await createUser();
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });

    // Create & relink project (PRJ-1, PRJ-5).
    const prjRes = await projectCreatePost(
      authReq('http://localhost/api/v1/projects', 'POST', rawToken, {
        name: 'Mobile App',
        type: 'MOBILE_APP',
        figmaFileKey: 'file-1',
      }),
    );
    expect(prjRes.status).toBe(201);
    const prj = (await prjRes.json()) as { id: string };

    const relinkPrjRes = await projectPatch(
      authReq(`http://localhost/api/v1/projects/${prj.id}`, 'PATCH', rawToken, {
        figmaFileKey: 'file-2',
        figmaFileName: 'Mobile v2',
      }),
      { params: Promise.resolve({ id: prj.id }) },
    );
    expect(relinkPrjRes.status).toBe(200);
    expect(((await relinkPrjRes.json()) as { figmaFileKey: string }).figmaFileKey).toBe('file-2');

    // Decisions without a frame or linked to another Figma file are rejected with 400 VALIDATION.
    const noFrameRes = await decisionCreatePost(
      authReq(`http://localhost/api/v1/projects/${prj.id}/decisions`, 'POST', rawToken, {
        title: 'Missing frame',
        links: [],
      }),
      { params: Promise.resolve({ id: prj.id }) },
    );
    expect(noFrameRes.status).toBe(400);

    const crossFileRes = await decisionCreatePost(
      authReq(`http://localhost/api/v1/projects/${prj.id}/decisions`, 'POST', rawToken, {
        title: 'Wrong file frame',
        links: [
          {
            fileKey: 'other-file',
            pageId: '0:1',
            nodeId: '1:1',
            nodeName: 'Foreign Frame',
            nodeType: 'FRAME',
          },
        ],
      }),
      { params: Promise.resolve({ id: prj.id }) },
    );
    expect(crossFileRes.status).toBe(400);

    // DEC-1 (PO frame-required rule): minimal create with title + same-file frame succeeds and writes CREATED revision (N-23).
    const decRes = await decisionCreatePost(
      authReq(`http://localhost/api/v1/projects/${prj.id}/decisions`, 'POST', rawToken, {
        title: 'Sticky bottom CTA',
        links: [
          {
            fileKey: 'file-2',
            pageId: '0:1',
            nodeId: '10:1',
            nodeName: 'Checkout Sheet',
            nodeType: 'FRAME',
          },
        ],
      }),
      { params: Promise.resolve({ id: prj.id }) },
    );
    expect(decRes.status).toBe(201);
    const dec = (await decRes.json()) as { id: string; status: string };
    expect(dec.status).toBe('PROPOSED');

    // N-24: changing status to REVISITED without 5+ char reason returns 400 VALIDATION.
    const shortReasonRes = await decisionPatch(
      authReq(`http://localhost/api/v1/decisions/${dec.id}`, 'PATCH', rawToken, {
        status: 'REVISITED',
        statusReason: 'abc',
      }),
      { params: Promise.resolve({ id: dec.id }) },
    );
    expect(shortReasonRes.status).toBe(400);

    // Changing status to REVISITED with >= 5 char reason succeeds and writes STATUS_CHANGED revision.
    const revisitRes = await decisionPatch(
      authReq(`http://localhost/api/v1/decisions/${dec.id}`, 'PATCH', rawToken, {
        status: 'REVISITED',
        statusReason: 'Usability test found overlap',
      }),
      { params: Promise.resolve({ id: dec.id }) },
    );
    expect(revisitRes.status).toBe(200);

    // N-24, STA-2: editing fields while already REVISITED needs NO statusReason.
    const editRes = await decisionPatch(
      authReq(`http://localhost/api/v1/decisions/${dec.id}`, 'PATCH', rawToken, {
        rationale: 'Keep primary action reachable with thumb',
      }),
      { params: Promise.resolve({ id: dec.id }) },
    );
    expect(editRes.status).toBe(200);

    // Revisions list (newest first, STA-4) holds CREATED, STATUS_CHANGED, EDITED.
    const revRes = await revisionsGet(
      authReq(`http://localhost/api/v1/decisions/${dec.id}/revisions`, 'GET', rawToken),
      { params: Promise.resolve({ id: dec.id }) },
    );
    const revBody = (await revRes.json()) as {
      items: Array<{ type: string; reason: string | null }>;
    };
    expect(revBody.items.map((r) => r.type)).toStrictEqual(['EDITED', 'STATUS_CHANGED', 'CREATED']);
    expect(revBody.items[1]?.reason).toBe('Usability test found overlap');

    // Hard delete project removes project, decision, and revisions (N-27).
    const delPrj = await projectDelete(
      authReq(`http://localhost/api/v1/projects/${prj.id}`, 'DELETE', rawToken),
      { params: Promise.resolve({ id: prj.id }) },
    );
    expect(delPrj.status).toBe(204);
    expect(await db.decision.count({ where: { id: dec.id } })).toBe(0);
    expect(await db.decisionRevision.count({ where: { decisionId: dec.id } })).toBe(0);
  });

  it('STA-3, STA-5, EDT-2, N-25, N-26, T-04.2: supersede constraints, leaving SUPERSEDED, and replacement delete', async () => {
    const db = await getTestDb();
    const user = await createUser();
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });
    const p1 = await createProject({ userId: user.id, name: 'P1' });
    const p2 = await createProject({ userId: user.id, name: 'P2' });

    const dA = await createDecision({ userId: user.id, projectId: p1.id, title: 'A' });
    const dB = await createDecision({ userId: user.id, projectId: p1.id, title: 'B' });
    const dOtherProject = await createDecision({
      userId: user.id,
      projectId: p2.id,
      title: 'Other',
    });

    // Cross-project supersede -> 409 CONFLICT (N-25).
    const crossRes = await supersedePost(
      authReq(`http://localhost/api/v1/decisions/${dA.id}/supersede`, 'POST', rawToken, {
        replacedByDecisionId: dOtherProject.id,
        statusReason: 'Moving across projects should fail',
      }),
      { params: Promise.resolve({ id: dA.id }) },
    );
    expect(crossRes.status).toBe(409);

    // Self-replacement -> 409 CONFLICT (N-25).
    const selfRes = await supersedePost(
      authReq(`http://localhost/api/v1/decisions/${dA.id}/supersede`, 'POST', rawToken, {
        replacedByDecisionId: dA.id,
        statusReason: 'Self cycle should fail',
      }),
      { params: Promise.resolve({ id: dA.id }) },
    );
    expect(selfRes.status).toBe(409);

    // Valid supersede: A -> B.
    const okSup = await supersedePost(
      authReq(`http://localhost/api/v1/decisions/${dA.id}/supersede`, 'POST', rawToken, {
        replacedByDecisionId: dB.id,
        statusReason: 'Replaced by new layout',
      }),
      { params: Promise.resolve({ id: dA.id }) },
    );
    expect(okSup.status).toBe(200);

    // Cycle: B -> A rejected with 409 CONFLICT (N-25).
    const cycleRes = await supersedePost(
      authReq(`http://localhost/api/v1/decisions/${dB.id}/supersede`, 'POST', rawToken, {
        replacedByDecisionId: dA.id,
        statusReason: 'Circular reference test',
      }),
      { params: Promise.resolve({ id: dB.id }) },
    );
    expect(cycleRes.status).toBe(409);

    // Leaving SUPERSEDED clears replacedById and writes revision row (N-25).
    const leaveRes = await decisionPatch(
      authReq(`http://localhost/api/v1/decisions/${dA.id}`, 'PATCH', rawToken, {
        status: 'ACCEPTED',
      }),
      { params: Promise.resolve({ id: dA.id }) },
    );
    expect(leaveRes.status).toBe(200);
    expect(((await leaveRes.json()) as { replacedById: string | null }).replacedById).toBeNull();

    // Re-supersede A -> B, then delete B -> A becomes REVISITED with 'replacement deleted' (N-26).
    await supersedePost(
      authReq(`http://localhost/api/v1/decisions/${dA.id}/supersede`, 'POST', rawToken, {
        replacedByDecisionId: dB.id,
        statusReason: 'Superseded again by B',
      }),
      { params: Promise.resolve({ id: dA.id }) },
    );

    const delB = await decisionDelete(
      authReq(`http://localhost/api/v1/decisions/${dB.id}`, 'DELETE', rawToken),
      { params: Promise.resolve({ id: dB.id }) },
    );
    expect(delB.status).toBe(204);

    const reloadedA = await db.decision.findUniqueOrThrow({ where: { id: dA.id } });
    expect(reloadedA.status).toBe('REVISITED');
    expect(reloadedA.replacedById).toBeNull();

    const latestRev = await db.decisionRevision.findFirst({
      where: { decisionId: dA.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(latestRev?.reason).toBe('replacement deleted');
  });

  it('FIG-2, FIG-5, FIG-7, N-23, N-28: link limits, duplicate conflict, relink, remove, and revisions', async () => {
    const db = await getTestDb();
    const user = await createUser();
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });
    const project = await createProject({ userId: user.id, figmaFileKey: 'file-1' });
    const decision = await createDecision({ userId: user.id, projectId: project.id });

    // Cross-file link add is rejected with 400 VALIDATION.
    const crossAdd = await linksPost(
      authReq(`http://localhost/api/v1/decisions/${decision.id}/links`, 'POST', rawToken, {
        links: [
          {
            fileKey: 'wrong-file',
            pageId: '0:1',
            nodeId: '99:1',
            nodeName: 'Foreign Frame',
            nodeType: 'FRAME',
          },
        ],
      }),
      { params: Promise.resolve({ id: decision.id }) },
    );
    expect(crossAdd.status).toBe(400);

    // Add 19 links first.
    const nineteen = Array.from({ length: 19 }, (_, idx) => ({
      fileKey: 'file-1',
      pageId: '0:1',
      nodeId: `1:${idx + 1}`,
      nodeName: `Frame ${idx + 1}`,
      nodeType: 'FRAME',
    }));
    const add19 = await linksPost(
      authReq(`http://localhost/api/v1/decisions/${decision.id}/links`, 'POST', rawToken, {
        links: nineteen,
      }),
      { params: Promise.resolve({ id: decision.id }) },
    );
    expect(add19.status).toBe(201);
    const addedItems = ((await add19.json()) as { items: Array<{ id: string }> }).items;
    const firstLinkId = addedItems[0]?.id ?? '';

    // Duplicate node rejected with 409 CONFLICT (N-28).
    const dupRes = await linksPost(
      authReq(`http://localhost/api/v1/decisions/${decision.id}/links`, 'POST', rawToken, {
        links: [
          {
            fileKey: 'file-1',
            pageId: '0:1',
            nodeId: '1:1',
            nodeName: 'Frame 1',
            nodeType: 'FRAME',
          },
        ],
      }),
      { params: Promise.resolve({ id: decision.id }) },
    );
    expect(dupRes.status).toBe(409);

    // Exceeding 20 links rejected with 400 VALIDATION (N-28).
    const over20 = await linksPost(
      authReq(`http://localhost/api/v1/decisions/${decision.id}/links`, 'POST', rawToken, {
        links: [
          { fileKey: 'file-1', pageId: '0:1', nodeId: '2:1', nodeName: 'F20', nodeType: 'FRAME' },
          { fileKey: 'file-1', pageId: '0:1', nodeId: '2:2', nodeName: 'F21', nodeType: 'FRAME' },
        ],
      }),
      { params: Promise.resolve({ id: decision.id }) },
    );
    expect(over20.status).toBe(400);

    // Cross-file relink is rejected with 400 VALIDATION.
    const crossRelink = await linkPatch(
      authReq(`http://localhost/api/v1/links/${firstLinkId}`, 'PATCH', rawToken, {
        fileKey: 'other-file',
        pageId: '0:2',
        nodeId: '9:9',
        nodeName: 'Foreign Frame',
        nodeType: 'COMPONENT',
      }),
      { params: Promise.resolve({ id: firstLinkId }) },
    );
    expect(crossRelink.status).toBe(400);

    // Relink (FIG-5) + Remove (FIG-7) write LINK_RELINKED & LINK_REMOVED revisions.
    const relinkRes = await linkPatch(
      authReq(`http://localhost/api/v1/links/${firstLinkId}`, 'PATCH', rawToken, {
        fileKey: 'file-1',
        pageId: '0:2',
        nodeId: '9:9',
        nodeName: 'Moved Frame',
        nodeType: 'COMPONENT',
      }),
      { params: Promise.resolve({ id: firstLinkId }) },
    );
    expect(relinkRes.status).toBe(200);

    const delLinkRes = await linkDelete(
      authReq(`http://localhost/api/v1/links/${firstLinkId}`, 'DELETE', rawToken),
      { params: Promise.resolve({ id: firstLinkId }) },
    );
    expect(delLinkRes.status).toBe(204);

    // Removing the last remaining frame link on a decision is blocked (400 VALIDATION).
    const singleLinkDecision = await createDecision({ userId: user.id, projectId: project.id });
    const soleLink = await createLink({
      decisionId: singleLinkDecision.id,
      fileKey: 'file-1',
      nodeId: '50:1',
    });
    const delLastRes = await linkDelete(
      authReq(`http://localhost/api/v1/links/${soleLink.id}`, 'DELETE', rawToken),
      { params: Promise.resolve({ id: soleLink.id }) },
    );
    expect(delLastRes.status).toBe(400);
    expect(await db.figmaLink.count({ where: { decisionId: singleLinkDecision.id } })).toBe(1);

    const revisions = await db.decisionRevision.findMany({
      where: { decisionId: decision.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(revisions.map((r) => r.type)).toStrictEqual([
      'LINK_ADDED',
      'LINK_RELINKED',
      'LINK_REMOVED',
    ]);
  });

  it('LOG-1..LOG-5, DET-1, N-18, N-32: FTS prefix search, status/date filters, cursor pagination, and usage events', async () => {
    const db = await getTestDb();
    const user = await createUser();
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });
    const project = await createProject({ userId: user.id });

    await db.decision.createMany({
      data: [
        {
          userId: user.id,
          projectId: project.id,
          title: 'Onboarding checklist step 1',
          status: 'PROPOSED',
          decidedAt: new Date('2026-10-01T10:00:00.000Z'),
        },
        {
          userId: user.id,
          projectId: project.id,
          title: 'Onboarding checklist step 2',
          status: 'REVISITED',
          decidedAt: new Date('2026-10-05T10:00:00.000Z'),
        },
        {
          userId: user.id,
          projectId: project.id,
          title: 'Footer link order',
          status: 'ACCEPTED',
          decidedAt: new Date('2026-10-10T10:00:00.000Z'),
        },
      ],
    });

    // Prefix full-text search + totalCount + SEARCH_RUN usage event (LOG-2, N-32, N-18).
    const searchRes = await decisionsListGet(
      authReq(
        `http://localhost/api/v1/projects/${project.id}/decisions?q=onboard`,
        'GET',
        rawToken,
      ),
      { params: Promise.resolve({ id: project.id }) },
    );
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as {
      items: Array<{ id: string; title: string }>;
      totalCount: number;
      nextCursor: string | null;
    };
    expect(searchBody.totalCount).toBe(2);
    expect(searchBody.items).toHaveLength(2);

    // Filter by status & date & asc order with cursor limit=1 (LOG-1, LOG-3, LOG-4).
    const page1Res = await decisionsListGet(
      authReq(
        `http://localhost/api/v1/projects/${project.id}/decisions?status=PROPOSED&status=REVISITED&from=2026-10-01T00:00:00Z&to=2026-10-06T00:00:00Z&order=asc&limit=1`,
        'GET',
        rawToken,
      ),
      { params: Promise.resolve({ id: project.id }) },
    );
    const page1 = (await page1Res.json()) as {
      items: Array<{ title: string }>;
      totalCount: number;
      nextCursor: string | null;
    };
    expect(page1.totalCount).toBe(2);
    expect(page1.items[0]?.title).toBe('Onboarding checklist step 1');
    expect(page1.nextCursor).not.toBeNull();

    const page2Res = await decisionsListGet(
      authReq(
        `http://localhost/api/v1/projects/${project.id}/decisions?status=PROPOSED&status=REVISITED&order=asc&limit=1&cursor=${encodeURIComponent(page1.nextCursor ?? '')}`,
        'GET',
        rawToken,
      ),
      { params: Promise.resolve({ id: project.id }) },
    );
    const page2 = (await page2Res.json()) as { items: Array<{ title: string }> };
    expect(page2.items[0]?.title).toBe('Onboarding checklist step 2');

    // View detail records DECISION_VIEWED usage event (N-18).
    const firstId = searchBody.items[0]?.id ?? '';
    const detailRes = await decisionGet(
      authReq(`http://localhost/api/v1/decisions/${firstId}`, 'GET', rawToken),
      { params: Promise.resolve({ id: firstId }) },
    );
    expect(detailRes.status).toBe(200);

    const events = await db.usageEvent.findMany({ where: { userId: user.id } });
    expect(events.map((e) => e.type).sort()).toStrictEqual(['DECISION_VIEWED', 'SEARCH_RUN']);
  });

  it('FIG-6, N-01, N-02, N-11: file-key lookup preserves legacy records, idempotent file workspace create, and frame/whole-file scope filters', async () => {
    const db = await getTestDb();
    const user = await createUser({ plan: 'FREE' });
    const { rawToken } = await createSessionRecord(db, { userId: user.id, kind: 'PLUGIN' });

    // 1) Legacy project with figmaFileKey = null but a decision linked to 'legacy-file-1' is still found by fileKey.
    const legacyProject = await db.project.create({
      data: {
        userId: user.id,
        name: 'Legacy Project',
        figmaFileKey: null,
      },
    });
    const legacyDecision = await createDecision({
      userId: user.id,
      projectId: legacyProject.id,
      title: 'Legacy frame decision',
    });
    await db.figmaLink.create({
      data: {
        decisionId: legacyDecision.id,
        fileKey: 'legacy-file-1',
        pageId: '0:1',
        nodeId: '5:5',
        nodeName: 'Legacy Hero',
        nodeType: 'FRAME',
      },
    });

    const legacyLookup = await projectsGet(
      authReq('http://localhost/api/v1/projects?fileKey=legacy-file-1', 'GET', rawToken),
    );
    expect(legacyLookup.status).toBe(200);
    const legacyItems = ((await legacyLookup.json()) as { items: Array<{ id: string }> }).items;
    expect(legacyItems.map((p) => p.id)).toStrictEqual([legacyProject.id]);

    // 2) Creating a file workspace for the same figmaFileKey twice is idempotent and does not consume an extra slot.
    const file1a = await projectCreatePost(
      authReq('http://localhost/api/v1/projects', 'POST', rawToken, {
        name: 'Checkout v4',
        type: 'OTHER',
        figmaFileKey: 'file-key-A',
        figmaFileName: 'Checkout v4',
      }),
    );
    expect(file1a.status).toBe(201);
    const createdA = (await file1a.json()) as { id: string };

    const file1b = await projectCreatePost(
      authReq('http://localhost/api/v1/projects', 'POST', rawToken, {
        name: 'Checkout v4 Renamed',
        type: 'OTHER',
        figmaFileKey: 'file-key-A',
        figmaFileName: 'Checkout v4 Renamed',
      }),
    );
    expect(file1b.status).toBe(201);
    expect(((await file1b.json()) as { id: string }).id).toBe(createdA.id);

    // 3) Create two frame-linked decisions on distinct frames inside file-key-A; file-level (unlinked) create is rejected.
    const frameDecRes = await decisionCreatePost(
      authReq(`http://localhost/api/v1/projects/${createdA.id}/decisions`, 'POST', rawToken, {
        title: 'Shipping sheet placement',
        links: [
          {
            fileKey: 'file-key-A',
            pageId: '0:1',
            nodeId: '100:1',
            nodeName: 'Shipping Sheet',
            nodeType: 'FRAME',
          },
        ],
      }),
      { params: Promise.resolve({ id: createdA.id }) },
    );
    expect(frameDecRes.status).toBe(201);

    const secondFrameDecRes = await decisionCreatePost(
      authReq(`http://localhost/api/v1/projects/${createdA.id}/decisions`, 'POST', rawToken, {
        title: 'Use Inter typography in header',
        links: [
          {
            fileKey: 'file-key-A',
            pageId: '0:1',
            nodeId: '200:1',
            nodeName: 'Checkout Header',
            nodeType: 'COMPONENT',
          },
        ],
      }),
      { params: Promise.resolve({ id: createdA.id }) },
    );
    expect(secondFrameDecRes.status).toBe(201);

    const rejectedFileLevelRes = await decisionCreatePost(
      authReq(`http://localhost/api/v1/projects/${createdA.id}/decisions`, 'POST', rawToken, {
        title: 'Unassigned decision',
        links: [],
      }),
      { params: Promise.resolve({ id: createdA.id }) },
    );
    expect(rejectedFileLevelRes.status).toBe(400);

    // scope=frame&nodeId=100:1 returns only the decision linked to frame 100:1.
    const byFrameRes = await decisionsListGet(
      authReq(
        `http://localhost/api/v1/projects/${createdA.id}/decisions?scope=frame&nodeId=100:1`,
        'GET',
        rawToken,
      ),
      { params: Promise.resolve({ id: createdA.id }) },
    );
    expect(byFrameRes.status).toBe(200);
    const byFrame = (await byFrameRes.json()) as {
      items: Array<{ title: string }>;
      totalCount: number;
    };
    expect(byFrame.totalCount).toBe(1);
    expect(byFrame.items[0]?.title).toBe('Shipping sheet placement');

    // scope=frame with no nodeId returns 0 safely.
    const emptyFrameRes = await decisionsListGet(
      authReq(
        `http://localhost/api/v1/projects/${createdA.id}/decisions?scope=frame`,
        'GET',
        rawToken,
      ),
      { params: Promise.resolve({ id: createdA.id }) },
    );
    expect(emptyFrameRes.status).toBe(200);
    expect(((await emptyFrameRes.json()) as { totalCount: number }).totalCount).toBe(0);

    // scope=file is rejected with 400 VALIDATION (no file-level scope exists).
    const fileScopeRes = await decisionsListGet(
      authReq(
        `http://localhost/api/v1/projects/${createdA.id}/decisions?scope=file`,
        'GET',
        rawToken,
      ),
      { params: Promise.resolve({ id: createdA.id }) },
    );
    expect(fileScopeRes.status).toBe(400);
  });
});
