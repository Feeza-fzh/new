// AUTH-4, N-14, N-19, N-20, N-22, N-39: POST /api/v1/auth/password/forgot
import { PasswordForgotInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import { assertValidCsrf } from '@/server/auth/session';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { requestPasswordReset } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    await enforceRateLimit({ scope: 'auth_ip', identifier: getClientIp(request) });
    assertValidCsrf(request);
    const input = await parseJsonBody(request, PasswordForgotInput);
    const result = await requestPasswordReset({ email: input.email });
    return jsonResponse(result, { status: 200, requestId });
  } catch (error) {
    return errorResponse(error, requestId, {
      route: '/api/v1/auth/password/forgot',
      method: 'POST',
    });
  }
}
