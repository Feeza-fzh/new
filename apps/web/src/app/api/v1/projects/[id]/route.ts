// PRJ-2, PRJ-3, PRJ-5, N-11, N-14, N-19, N-20, N-27: GET, PATCH, DELETE /api/v1/projects/[id]
import { ProjectUpdate } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { deleteProject, getProject, updateProject } from '@/server/services/project-service';

type RouteContext = { readonly params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects/[id]',
    method: 'GET',
    handler: (actor) => getProject({ userId: actor.userId, projectId: id }),
  });
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects/[id]',
    method: 'PATCH',
    handler: async (actor) => {
      const input = await parseJsonBody(request, ProjectUpdate);
      return updateProject({ userId: actor.userId, projectId: id, input });
    },
  });
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects/[id]',
    method: 'DELETE',
    status: 204,
    handler: (actor) => deleteProject({ userId: actor.userId, projectId: id }),
  });
}
