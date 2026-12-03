// AUTH-4, N-13, N-15, N-19, N-20, N-22, N-39: POST /api/v1/auth/password/reset
import { PasswordResetInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { resetPassword } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    await enforceRateLimit({ scope: 'auth_ip', identifier: getClientIp(request) });
    const input = await parseJsonBody(request, PasswordResetInput);
    const result = await resetPassword({ token: input.token, password: input.password });
    return jsonResponse(result, { status: 200, requestId });
  } catch (error) {
    return errorResponse(error, requestId, {
      route: '/api/v1/auth/password/reset',
      method: 'POST',
    });
  }
}
