// AUTH-2, N-14, N-16, N-19, N-20, N-22: POST /api/v1/auth/device/poll
import { DevicePollInput } from '@ddl/shared';
import { pluginOptionsResponse, withPluginCors } from '@/server/auth/cors';
import { sha256Hex } from '@/server/auth/crypto';
import {
  assertPluginVersion,
  errorResponse,
  jsonResponse,
  newRequestId,
  parseJsonBody,
} from '@/server/auth/http';
import { enforceRateLimit } from '@/server/rate-limit';
import { pollDeviceAuth } from '@/server/services/auth-service';

export function OPTIONS(): Response {
  return pluginOptionsResponse();
}

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    assertPluginVersion(request);
    const input = await parseJsonBody(request, DevicePollInput);
    // N-16, PRD 7.7: 1 request per 2 seconds per device code.
    await enforceRateLimit({ scope: 'device_poll', identifier: sha256Hex(input.deviceCode) });
    const result = await pollDeviceAuth({ deviceCode: input.deviceCode });
    return withPluginCors(jsonResponse(result, { status: 200, requestId }));
  } catch (error) {
    return withPluginCors(
      errorResponse(error, requestId, { route: '/api/v1/auth/device/poll', method: 'POST' }),
    );
  }
}
