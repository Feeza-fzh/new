// WEB-1, N-13, N-14, N-19, N-20, N-22: POST /api/v1/auth/login
import { LoginInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import {
  assertValidCsrf,
  buildWebAuthSetCookies,
  extractWebSessionToken,
} from '@/server/auth/session';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { loginUser } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    const clientIp = getClientIp(request);
    await enforceRateLimit({ scope: 'auth_ip', identifier: clientIp });
    assertValidCsrf(request);
    const input = await parseJsonBody(request, LoginInput);
    const result = await loginUser({
      ...input,
      clientIp,
      previousSessionToken: extractWebSessionToken(request),
    });

    const headers = new Headers();
    // N-14: rotate session and CSRF tokens after login to prevent session fixation.
    for (const cookie of buildWebAuthSetCookies(result.rawToken)) {
      headers.append('Set-Cookie', cookie);
    }

    return jsonResponse({ user: result.user }, { status: 200, requestId, headers });
  } catch (error) {
    return errorResponse(error, requestId, { route: '/api/v1/auth/login', method: 'POST' });
  }
}
