import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { resolveTestDatabaseUrl } from './tests/setup/test-db-guard.js';

// N-34: Bind DATABASE_URL to DATABASE_URL_TEST before any Vitest worker imports src/server/db.ts.
const testDatabaseUrl = resolveTestDatabaseUrl();

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    env: {
      DATABASE_URL: testDatabaseUrl,
      DATABASE_URL_TEST: testDatabaseUrl,
    },
    include: ['tests/**/*.test.ts'],
    globalSetup: ['./tests/setup/global-setup.ts'],
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: ['src/server/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
