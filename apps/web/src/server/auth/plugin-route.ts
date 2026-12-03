/**
 * Shared thin adapter for authenticated Bearer plugin API routes (add-api-route order):
 * 1. Request ID
 * 2. X-Plugin-Version check (426 UPGRADE_REQUIRED)
 * 3. Bearer token auth (401 UNAUTHORIZED, never cookies N-14)
 * 4. Per-user rate limit (429 RATE_LIMITED, 120/min N-19)
 * 5. Route action (validate + one service call)
 * 6. Map error + null-origin CORS (N-14, N-22)
 */
import { withPluginCors } from './cors';
import { assertPluginVersion, errorResponse, jsonResponse, newRequestId } from './http';
import { authenticateBearer, type AuthenticatedActor } from './session';
import { enforceRateLimit } from '../rate-limit';

export async function handlePluginBearerRoute(options: {
  request: Request;
  route: string;
  method: string;
  status?: number;
  handler: (actor: AuthenticatedActor, requestId: string) => Promise<unknown>;
}): Promise<Response> {
  const requestId = newRequestId();
  try {
    assertPluginVersion(options.request);
    const actor = await authenticateBearer(options.request);
    await enforceRateLimit({ scope: 'api_user', identifier: actor.userId });
    const result = await options.handler(actor, requestId);
    const response =
      options.status === 204
        ? new Response(null, { status: 204, headers: { 'X-Request-Id': requestId } })
        : jsonResponse(result, { status: options.status ?? 200, requestId });
    return withPluginCors(response);
  } catch (error) {
    return withPluginCors(
      errorResponse(error, requestId, { route: options.route, method: options.method }),
    );
  }
}
