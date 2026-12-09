// DEC-1..DEC-4, LOG-1..LOG-5, BIL-1, N-01, N-02, N-11, N-20, N-23, N-32: GET, POST /api/v1/projects/[id]/decisions
import { AppError, DecisionCreate, DecisionListQuery } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { listDecisions } from '@/server/services/decision-search';
import { createDecision } from '@/server/services/decision-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

function parseListQuery(request: Request): DecisionListQuery {
  const url = new URL(request.url);
  const rawStatuses = url.searchParams
    .getAll('status')
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter((v) => v.length > 0);

  const parsed = DecisionListQuery.safeParse({
    q: url.searchParams.get('q') ?? undefined,
    status: rawStatuses.length > 0 ? rawStatuses : undefined,
    scope: url.searchParams.get('scope') ?? undefined,
    nodeId: url.searchParams.get('nodeId') ?? undefined,
    from: url.searchParams.get('from') ?? undefined,
    to: url.searchParams.get('to') ?? undefined,
    order: url.searchParams.get('order') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
      if (!(key in fields)) {
        fields[key] = issue.message;
      }
    }
    throw new AppError('VALIDATION', 'Invalid query parameters', fields);
  }
  return parsed.data;
}

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects/[id]/decisions',
    method: 'GET',
    handler: (actor) =>
      listDecisions({
        userId: actor.userId,
        projectId: id,
        query: parseListQuery(request),
      }),
  });
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects/[id]/decisions',
    method: 'POST',
    status: 201,
    handler: async (actor) => {
      const input = await parseJsonBody(request, DecisionCreate);
      return createDecision({ userId: actor.userId, projectId: id, input });
    },
  });
}
