// AUTH-4, N-13, N-14, N-15, N-19, N-20, N-22, N-39: POST /api/v1/auth/password/reset
import { PasswordResetInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import {
  assertValidCsrf,
  buildClearAuthSetCookies,
  buildRotatedCsrfSetCookie,
} from '@/server/auth/session';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { resetPassword } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    const clientIp = getClientIp(request);
    await enforceRateLimit({ scope: 'auth_ip', identifier: clientIp });
    assertValidCsrf(request);
    const input = await parseJsonBody(request, PasswordResetInput);
    const result = await resetPassword({
      token: input.token,
      password: input.password,
      clientIp,
    });

    const headers = new Headers();
    // N-14, N-15: clear any stale web session cookie and rotate CSRF for the upcoming Sign In.
    for (const cookie of buildClearAuthSetCookies()) {
      headers.append('Set-Cookie', cookie);
    }
    headers.append('Set-Cookie', buildRotatedCsrfSetCookie());

    return jsonResponse(result, { status: 200, requestId, headers });
  } catch (error) {
    return errorResponse(error, requestId, {
      route: '/api/v1/auth/password/reset',
      method: 'POST',
    });
  }
}
