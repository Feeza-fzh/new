/**
 * CORS helpers for plugin routes (N-14, PRD 7.8, add-api-route skill).
 * Plugin iframes run from a null origin. Allow null origin and NEVER set
 * Access-Control-Allow-Credentials.
 */

const PLUGIN_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': 'null',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Plugin-Version',
  Vary: 'Origin',
};

export function applyPluginCors(headers: Headers): void {
  for (const [key, value] of Object.entries(PLUGIN_CORS_HEADERS)) {
    headers.set(key, value);
  }
  // N-14: explicitly guarantee credentials header is never sent on plugin CORS responses.
  headers.delete('Access-Control-Allow-Credentials');
}

export function withPluginCors(response: Response): Response {
  const headers = new Headers(response.headers);
  applyPluginCors(headers);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function pluginOptionsResponse(): Response {
  const headers = new Headers();
  applyPluginCors(headers);
  return new Response(null, { status: 204, headers });
}
