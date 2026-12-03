// DET-1, EDT-1, EDT-2, STA-1..STA-5, N-11, N-20, N-23..N-27: GET, PATCH, DELETE /api/v1/decisions/[id]
import { DecisionUpdate } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { deleteDecision, getDecision, updateDecision } from '@/server/services/decision-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/decisions/[id]',
    method: 'GET',
    handler: (actor) => getDecision({ userId: actor.userId, decisionId: id }),
  });
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/decisions/[id]',
    method: 'PATCH',
    handler: async (actor) => {
      const input = await parseJsonBody(request, DecisionUpdate);
      return updateDecision({ userId: actor.userId, decisionId: id, input });
    },
  });
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/decisions/[id]',
    method: 'DELETE',
    status: 204,
    handler: (actor) => deleteDecision({ userId: actor.userId, decisionId: id }),
  });
}
