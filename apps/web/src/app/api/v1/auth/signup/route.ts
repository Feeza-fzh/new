// AUTH-1, N-13, N-14, N-19, N-20, N-22: POST /api/v1/auth/signup
import { SignupInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import {
  assertValidCsrf,
  buildClearAuthSetCookies,
  buildRotatedCsrfSetCookie,
  extractWebSessionToken,
} from '@/server/auth/session';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { signupUser } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    await enforceRateLimit({ scope: 'auth_ip', identifier: getClientIp(request) });
    assertValidCsrf(request);
    const input = await parseJsonBody(request, SignupInput);
    const result = await signupUser({
      ...input,
      previousSessionToken: extractWebSessionToken(request),
    });

    const headers = new Headers();
    // N-14: clear any stale session cookie and rotate CSRF for the required Sign In step.
    for (const cookie of buildClearAuthSetCookies()) {
      headers.append('Set-Cookie', cookie);
    }
    headers.append('Set-Cookie', buildRotatedCsrfSetCookie());

    return jsonResponse({ user: result.user }, { status: 201, requestId, headers });
  } catch (error) {
    return errorResponse(error, requestId, { route: '/api/v1/auth/signup', method: 'POST' });
  }
}
