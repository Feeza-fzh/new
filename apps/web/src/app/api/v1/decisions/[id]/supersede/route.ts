// STA-3, N-11, N-20, N-23, N-24, N-25: POST /api/v1/decisions/[id]/supersede
import { SupersedeInput } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { supersedeDecision } from '@/server/services/decision-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/decisions/[id]/supersede',
    method: 'POST',
    handler: async (actor) => {
      const input = await parseJsonBody(request, SupersedeInput);
      return supersedeDecision({ userId: actor.userId, decisionId: id, input });
    },
  });
}
