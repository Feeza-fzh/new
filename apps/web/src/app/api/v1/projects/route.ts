// PRJ-1, PRJ-4, N-01, N-02, N-11, N-14, N-19, N-20, N-22: GET, POST /api/v1/projects
import { ProjectCreate } from '@ddl/shared';
import { pluginOptionsResponse } from '@/server/auth/cors';
import { parseJsonBody } from '@/server/auth/http';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { createProject, listProjects } from '@/server/services/project-service';

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects',
    method: 'GET',
    handler: async (actor) => ({
      items: await listProjects({ userId: actor.userId }),
    }),
  });
}

export async function POST(request: Request): Promise<Response> {
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/projects',
    method: 'POST',
    status: 201,
    handler: async (actor) => {
      const input = await parseJsonBody(request, ProjectCreate);
      return createProject({ userId: actor.userId, input });
    },
  });
}
