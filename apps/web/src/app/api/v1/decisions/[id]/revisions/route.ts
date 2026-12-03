// STA-4, N-11, N-14, N-19: GET /api/v1/decisions/[id]/revisions
import { pluginOptionsResponse } from '@/server/auth/cors';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { listDecisionRevisions } from '@/server/services/decision-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/decisions/[id]/revisions',
    method: 'GET',
    handler: async (actor) => ({
      items: await listDecisionRevisions({ userId: actor.userId, decisionId: id }),
    }),
  });
}
