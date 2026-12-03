// WEB-1, N-14, N-15, N-19, N-22: POST /api/v1/auth/logout-all
import { errorResponse, jsonResponse, newRequestId } from '@/server/auth/http';
import { authenticateWebSession, buildClearAuthSetCookies } from '@/server/auth/session';
import { enforceRateLimit } from '@/server/rate-limit';
import { logoutAllSessions } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    const actor = await authenticateWebSession(request, { requireCsrf: true });
    await enforceRateLimit({ scope: 'api_user', identifier: actor.userId });
    await logoutAllSessions({ userId: actor.userId });

    const headers = new Headers();
    for (const cookie of buildClearAuthSetCookies()) {
      headers.append('Set-Cookie', cookie);
    }

    return jsonResponse({ ok: true }, { status: 200, requestId, headers });
  } catch (error) {
    return errorResponse(error, requestId, { route: '/api/v1/auth/logout-all', method: 'POST' });
  }
}
