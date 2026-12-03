// FIG-5, FIG-7, N-11, N-20, N-23, N-28: PATCH, DELETE /api/v1/links/[id]
import { LinkRelinkInput } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { relinkFigmaLink, removeFigmaLink } from '@/server/services/link-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/links/[id]',
    method: 'PATCH',
    handler: async (actor) => {
      const input = await parseJsonBody(request, LinkRelinkInput);
      return relinkFigmaLink({ userId: actor.userId, linkId: id, input });
    },
  });
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/links/[id]',
    method: 'DELETE',
    status: 204,
    handler: (actor) => removeFigmaLink({ userId: actor.userId, linkId: id }),
  });
}
