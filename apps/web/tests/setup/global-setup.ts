// N-34, T-03: Vitest globalSetup — verify local *_test DB and run prisma migrate deploy.
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTestDatabaseUrl } from './test-db-guard.js';

export function setup(): void {
  const testUrl = resolveTestDatabaseUrl();
  const setupDir = dirname(fileURLToPath(import.meta.url));
  const webRoot = resolve(setupDir, '..', '..');
  const prismaEntry = resolve(webRoot, 'node_modules', 'prisma', 'build', 'index.js');

  // Apply all migrations (including the hand-edited tsvector migration) cleanly.
  execFileSync(process.execPath, [prismaEntry, 'migrate', 'deploy'], {
    cwd: webRoot,
    env: {
      ...process.env,
      DATABASE_URL: testUrl,
    },
    stdio: 'pipe',
  });
}
