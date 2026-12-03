// BIL-1, N-01, N-07, L-09, N-14, N-19: GET /api/v1/billing/plan
import { pluginOptionsResponse } from '@/server/auth/cors';
import { handlePluginBearerRoute } from '@/server/auth/plugin-route';
import { getPlanStatus } from '@/server/services/billing-service';

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return handlePluginBearerRoute({
    request,
    route: '/api/v1/billing/plan',
    method: 'GET',
    handler: (actor) => getPlanStatus({ userId: actor.userId }),
  });
}
