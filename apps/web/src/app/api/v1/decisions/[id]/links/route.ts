// FIG-2, N-11, N-20, N-23, N-28: POST /api/v1/decisions/[id]/links
import { LinksAddInput } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { addDecisionLinks } from '@/server/services/link-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/decisions/[id]/links',
    method: 'POST',
    status: 201,
    handler: async (actor) => {
      const input = await parseJsonBody(request, LinksAddInput);
      const items = await addDecisionLinks({
        userId: actor.userId,
        decisionId: id,
        links: input.links,
      });
      return { items };
    },
  });
}
