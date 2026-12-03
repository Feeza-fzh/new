// AUTH-1, N-13, N-14, N-19, N-20, N-22: POST /api/v1/auth/signup
import { SignupInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import { buildWebAuthSetCookies } from '@/server/auth/session';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { signupUser } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    await enforceRateLimit({ scope: 'auth_ip', identifier: getClientIp(request) });
    const input = await parseJsonBody(request, SignupInput);
    const result = await signupUser(input);

    const headers = new Headers();
    for (const cookie of buildWebAuthSetCookies(result.rawToken)) {
      headers.append('Set-Cookie', cookie);
    }

    return jsonResponse({ user: result.user }, { status: 201, requestId, headers });
  } catch (error) {
    return errorResponse(error, requestId, { route: '/api/v1/auth/signup', method: 'POST' });
  }
}
