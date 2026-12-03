// AUTH-2, N-14, N-16, N-19, N-22: POST /api/v1/auth/device
import { pluginOptionsResponse, withPluginCors } from '@/server/auth/cors';
import { assertPluginVersion, errorResponse, jsonResponse, newRequestId } from '@/server/auth/http';
import { enforceRateLimit, getClientIp } from '@/server/rate-limit';
import { startDeviceAuth } from '@/server/services/auth-service';

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    assertPluginVersion(request);
    await enforceRateLimit({ scope: 'auth_ip', identifier: getClientIp(request) });
    const result = await startDeviceAuth();
    return withPluginCors(jsonResponse(result, { status: 201, requestId }));
  } catch (error) {
    return withPluginCors(
      errorResponse(error, requestId, { route: '/api/v1/auth/device', method: 'POST' }),
    );
  }
}
