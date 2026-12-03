'use client';

import { ApiErrorBody, type ApiErrorBodyType } from '@ddl/shared';

function readCsrfCookie(): string | null {
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    if (name === 'ddl_csrf') {
      const value = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export type AuthApiResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: ApiErrorBodyType['error'] };

export async function postAuthJson<T>(path: string, body?: unknown): Promise<AuthApiResult<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const csrf = readCsrfCookie();
  if (csrf) {
    headers['x-csrf-token'] = csrf;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: body === undefined ? '{}' : JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      error: { code: 'INTERNAL', message: 'You are offline' },
    };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return {
      ok: false,
      error: { code: 'INTERNAL', message: 'Unexpected response from server' },
    };
  }

  if (!response.ok) {
    const parsedErr = ApiErrorBody.safeParse(json);
    if (parsedErr.success) {
      return { ok: false, error: parsedErr.data.error };
    }
    return {
      ok: false,
      error: { code: 'INTERNAL', message: 'Request failed' },
    };
  }

  return { ok: true, data: json as T };
}
