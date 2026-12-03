// Shared PostgreSQL integration test factories (write-integration-test Step 3).
import type { Decision, DecisionStatus, FigmaLink, PlanTier, Project, User } from '@prisma/client';
import { getTestDb } from '../setup/reset-db.js';

let sequence = 0;

function nextId(): number {
  sequence += 1;
  return sequence;
}

export async function createUser(options?: {
  plan?: PlanTier;
  emailVerified?: boolean;
  email?: string;
}): Promise<User> {
  const db = await getTestDb();
  const seq = nextId();
  return db.user.create({
    data: {
      email: options?.email ?? `designer-${seq}@example.test`,
      passwordHash: '$argon2id$v=19$m=65536,t=3,p=1$test-fixture-hash',
      plan: options?.plan ?? 'FREE',
      emailVerifiedAt:
        options?.emailVerified === false ? null : new Date('2026-11-30T00:00:00.000Z'),
    },
  });
}

export async function createProject(options: {
  userId: string;
  name?: string;
  figmaFileKey?: string;
}): Promise<Project> {
  const db = await getTestDb();
  const seq = nextId();
  return db.project.create({
    data: {
      userId: options.userId,
      name: options.name ?? `Project ${seq}`,
      figmaFileKey: options.figmaFileKey ?? `file-key-${seq}`,
      figmaFileName: `Design File ${seq}`,
    },
  });
}

export async function createDecision(options: {
  userId: string;
  projectId: string;
  title?: string;
  context?: string;
  rationale?: string;
  status?: DecisionStatus;
  replacedById?: string | null;
}): Promise<Decision> {
  const db = await getTestDb();
  const seq = nextId();
  return db.decision.create({
    data: {
      userId: options.userId,
      projectId: options.projectId,
      title: options.title ?? `Decision ${seq}`,
      context: options.context,
      rationale: options.rationale,
      status: options.status ?? 'PROPOSED',
      replacedById: options.replacedById ?? null,
    },
  });
}

export async function createLink(options: {
  decisionId: string;
  fileKey?: string;
  pageId?: string;
  nodeId?: string;
  nodeName?: string;
  nodeType?: string;
}): Promise<FigmaLink> {
  const db = await getTestDb();
  const seq = nextId();
  return db.figmaLink.create({
    data: {
      decisionId: options.decisionId,
      fileKey: options.fileKey ?? 'file-key-1',
      pageId: options.pageId ?? '0:1',
      nodeId: options.nodeId ?? `1:${seq}`,
      nodeName: options.nodeName ?? `Frame ${seq}`,
      nodeType: options.nodeType ?? 'FRAME',
    },
  });
}
