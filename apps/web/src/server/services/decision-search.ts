/**
 * Decision list, filtering, cursor pagination, and PostgreSQL full-text search (LOG-1..LOG-5, N-11, N-18, N-32).
 */
import { Prisma } from '@prisma/client';
import { AppError, type DecisionListQuery } from '@ddl/shared';
import { db } from '../db';

/**
 * Convert raw search input into a PostgreSQL `to_tsquery('simple', ...)` prefix expression.
 * Strips tsquery operators so malformed queries never cause SQL errors (LOG-2, N-32).
 */
export function buildSimplePrefixTsQuery(rawQuery: string): string | null {
  const cleaned = rawQuery
    .trim()
    .replace(/[&|!:*()'"\\<>@]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);

  if (cleaned.length === 0) {
    return null;
  }
  return cleaned.map((token) => `${token}:*`).join(' & ');
}

type CursorPayload = {
  readonly decidedAt: string;
  readonly id: string;
};

function encodeCursor(row: { decidedAt: Date; id: string }): string {
  const payload: CursorPayload = { decidedAt: row.decidedAt.toISOString(), id: row.id };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor(rawCursor: string): { decidedAt: Date; id: string } {
  try {
    const decoded = JSON.parse(
      Buffer.from(rawCursor, 'base64url').toString('utf8'),
    ) as Partial<CursorPayload>;
    if (typeof decoded.decidedAt !== 'string' || typeof decoded.id !== 'string') {
      throw new Error('bad cursor');
    }
    const date = new Date(decoded.decidedAt);
    if (Number.isNaN(date.getTime())) {
      throw new Error('bad cursor date');
    }
    return { decidedAt: date, id: decoded.id };
  } catch {
    throw new AppError('VALIDATION', 'Invalid pagination cursor', { cursor: 'Invalid cursor' });
  }
}

export async function listDecisions(options: {
  userId: string;
  projectId: string;
  query: DecisionListQuery;
}) {
  // N-11: ensure the project belongs to the signed-in user.
  const project = await db.project.findFirst({
    where: { id: options.projectId, userId: options.userId },
    select: { id: true },
  });
  if (!project) {
    throw new AppError('NOT_FOUND', 'Project not found');
  }

  const tsQuery = options.query.q ? buildSimplePrefixTsQuery(options.query.q) : null;
  if (options.query.q && options.query.q.trim().length > 0) {
    // N-18, PRD 7.12: log SEARCH_RUN event without storing search text.
    await db.usageEvent.create({
      data: { userId: options.userId, projectId: project.id, type: 'SEARCH_RUN' },
    });
  }

  const conditions: Prisma.Sql[] = [
    Prisma.sql`"projectId" = ${project.id}`,
    Prisma.sql`"userId" = ${options.userId}`,
  ];

  if (tsQuery) {
    conditions.push(Prisma.sql`"searchVector" @@ to_tsquery('simple', ${tsQuery})`);
  } else if (options.query.q && options.query.q.trim().length > 0) {
    // Query had only stripped punctuation; return no matches safely.
    conditions.push(Prisma.sql`FALSE`);
  }

  if (options.query.status && options.query.status.length > 0) {
    const statusList = Prisma.join(
      options.query.status.map((s) => Prisma.sql`${s}::"DecisionStatus"`),
    );
    conditions.push(Prisma.sql`"status" IN (${statusList})`);
  }

  if (options.query.scope === 'file') {
    conditions.push(
      Prisma.sql`NOT EXISTS (SELECT 1 FROM "FigmaLink" fl WHERE fl."decisionId" = "Decision"."id")`,
    );
  } else if (options.query.scope === 'frame') {
    if (options.query.nodeId) {
      conditions.push(
        Prisma.sql`EXISTS (SELECT 1 FROM "FigmaLink" fl WHERE fl."decisionId" = "Decision"."id" AND fl."nodeId" = ${options.query.nodeId})`,
      );
    } else {
      conditions.push(Prisma.sql`FALSE`);
    }
  } else if (options.query.nodeId) {
    conditions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM "FigmaLink" fl WHERE fl."decisionId" = "Decision"."id" AND fl."nodeId" = ${options.query.nodeId})`,
    );
  }

  if (options.query.from) {
    conditions.push(Prisma.sql`"decidedAt" >= ${options.query.from}`);
  }
  if (options.query.to) {
    conditions.push(Prisma.sql`"decidedAt" <= ${options.query.to}`);
  }

  const whereBase = Prisma.join(conditions, ' AND ');
  const countRows = await db.$queryRaw<Array<{ total: bigint }>>`
    SELECT COUNT(*)::bigint AS total
    FROM "Decision"
    WHERE ${whereBase}
  `;
  const totalCount = Number(countRows[0]?.total ?? 0n);

  const pageConditions = [...conditions];
  const isAsc = options.query.order === 'asc';
  if (options.query.cursor) {
    const cursor = decodeCursor(options.query.cursor);
    if (isAsc) {
      pageConditions.push(Prisma.sql`("decidedAt", "id") > (${cursor.decidedAt}, ${cursor.id})`);
    } else {
      pageConditions.push(Prisma.sql`("decidedAt", "id") < (${cursor.decidedAt}, ${cursor.id})`);
    }
  }

  const wherePage = Prisma.join(pageConditions, ' AND ');
  const orderSql = isAsc
    ? Prisma.sql`ORDER BY "decidedAt" ASC, "id" ASC`
    : Prisma.sql`ORDER BY "decidedAt" DESC, "id" DESC`;
  const takePlusOne = options.query.limit + 1;

  // N-32: query Decision_searchVector via $queryRaw with 'simple' FTS config.
  const idRows = await db.$queryRaw<Array<{ id: string; decidedAt: Date }>>`
    SELECT "id", "decidedAt"
    FROM "Decision"
    WHERE ${wherePage}
    ${orderSql}
    LIMIT ${takePlusOne}
  `;

  const hasMore = idRows.length > options.query.limit;
  const pageIds = idRows.slice(0, options.query.limit);
  const lastRow = pageIds[pageIds.length - 1];
  const nextCursor = hasMore && lastRow ? encodeCursor(lastRow) : null;

  if (pageIds.length === 0) {
    return {
      items: [],
      totalCount,
      nextCursor: null,
    };
  }

  const records = await db.decision.findMany({
    where: {
      id: { in: pageIds.map((r) => r.id) },
      userId: options.userId,
    },
    include: {
      links: { orderBy: { createdAt: 'asc' } },
      replacedBy: { select: { id: true, title: true } },
    },
  });

  const byId = new Map(records.map((r) => [r.id, r]));
  const items = pageIds
    .map((r) => byId.get(r.id))
    .filter((item): item is NonNullable<typeof item> => item !== undefined);

  return {
    items,
    totalCount,
    nextCursor,
  };
}
