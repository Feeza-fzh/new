// N-34, T-03: Guard ensuring integration tests only ever run against a local `_test` database.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1']);

/**
 * Validate that a connection URL points to a local PostgreSQL `_test` database.
 * Fails loudly before any migration or truncate if the guard is violated (N-34).
 */
export function assertSafeTestDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || rawUrl.trim().length === 0) {
    throw new Error(
      'DATABASE_URL_TEST is missing. Integration tests refuse to run without an explicit local *_test database URL.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL_TEST is not a valid URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(
      `DATABASE_URL_TEST must use postgresql:// or postgres:// (got ${parsed.protocol}).`,
    );
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `Refusing to run integration tests against non-local host "${parsed.hostname}". Only localhost or 127.0.0.1 is allowed (N-34).`,
    );
  }

  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests against database "${dbName}". Name must end with "_test" (N-34).`,
    );
  }

  return rawUrl;
}

/**
 * Read DATABASE_URL_TEST from process.env, or fall back to reading ONLY
 * DATABASE_URL_TEST from apps/web/.env (never reusing DATABASE_URL).
 */
export function resolveTestDatabaseUrl(): string {
  const fromEnv = process.env['DATABASE_URL_TEST'];
  if (fromEnv && fromEnv.trim().length > 0) {
    return assertSafeTestDatabaseUrl(fromEnv);
  }

  const currentDir = dirname(fileURLToPath(import.meta.url));
  const envFile = resolve(currentDir, '..', '..', '.env');
  if (existsSync(envFile)) {
    const content = readFileSync(envFile, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith('#') || !trimmed.includes('=')) {
        continue;
      }
      const eqIndex = trimmed.indexOf('=');
      const key = trimmed.slice(0, eqIndex).trim();
      if (key === 'DATABASE_URL_TEST') {
        const value = trimmed
          .slice(eqIndex + 1)
          .trim()
          .replace(/^['"]|['"]$/g, '');
        return assertSafeTestDatabaseUrl(value);
      }
    }
  }

  return assertSafeTestDatabaseUrl(undefined);
}
