// AUTH-2, WEB-1, N-14, N-16, N-19, N-20, N-22: POST /api/v1/auth/device/approve
import { DeviceApproveInput } from '@ddl/shared';
import { errorResponse, jsonResponse, newRequestId, parseJsonBody } from '@/server/auth/http';
import { authenticateWebSession } from '@/server/auth/session';
import { enforceRateLimit } from '@/server/rate-limit';
import { approveOrDenyDeviceCode } from '@/server/services/auth-service';

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    const actor = await authenticateWebSession(request, { requireCsrf: true });
    await enforceRateLimit({ scope: 'api_user', identifier: actor.userId });
    const input = await parseJsonBody(request, DeviceApproveInput);
    const result = await approveOrDenyDeviceCode({
      userId: actor.userId,
      userCode: input.userCode,
      action: input.action,
    });
    return jsonResponse(result, { status: 200, requestId });
  } catch (error) {
    return errorResponse(error, requestId, {
      route: '/api/v1/auth/device/approve',
      method: 'POST',
    });
  }
}
