// AUTH-3, N-14, N-15, N-19, N-22: POST /api/v1/auth/logout
import { pluginOptionsResponse, withPluginCors } from '@/server/auth/cors';
import { assertPluginVersion, errorResponse, jsonResponse, newRequestId } from '@/server/auth/http';
import {
  authenticateLogoutActor,
  buildClearAuthSetCookies,
  extractBearerToken,
} from '@/server/auth/session';
import { enforceRateLimit } from '@/server/rate-limit';
import { logoutSession } from '@/server/services/auth-service';

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  const isPlugin = extractBearerToken(request) !== null;
  try {
    if (isPlugin) {
      assertPluginVersion(request);
    }
    const actor = await authenticateLogoutActor(request);
    await enforceRateLimit({ scope: 'api_user', identifier: actor.userId });
    await logoutSession({ sessionId: actor.sessionId, userId: actor.userId });

    const headers = new Headers();
    if (!isPlugin) {
      for (const cookie of buildClearAuthSetCookies()) {
        headers.append('Set-Cookie', cookie);
      }
    }

    const res = jsonResponse({ ok: true }, { status: 200, requestId, headers });
    return isPlugin ? withPluginCors(res) : res;
  } catch (error) {
    const res = errorResponse(error, requestId, { route: '/api/v1/auth/logout', method: 'POST' });
    return isPlugin ? withPluginCors(res) : res;
  }
}
