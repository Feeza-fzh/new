/**
 * Integration tests for server/config.ts
 *
 * These run against Node only — no database needed for config parsing.
 * Rules covered: N-01 (limits from config, never literals), L-10 (env vars only).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Config } from '../src/server/config.js';

// We import _resetConfig and config lazily so we can inject env vars per test.
// vitest re-imports the module for each test file by default; we reset between
// tests with _resetConfig to clear the memoised singleton.

let config: () => Config;
let _resetConfig: () => void;

const REQUIRED: Record<string, string> = {
  DATABASE_URL: 'postgresql://localhost/ddl_test',
  NEXTAUTH_SECRET: 'supersecret-at-least-32-chars-long!',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  CRON_SECRET: 'cron-secret',
  FLUTTERWAVE_SECRET_KEY: 'FLWSECK_TEST-abc',
  FLUTTERWAVE_PUBLIC_KEY: 'FLWPUBK_TEST-abc',
  FLUTTERWAVE_WEBHOOK_SECRET: 'wh-secret',
};

beforeEach(async () => {
  // Reset env and module memo before each test.
  for (const key of Object.keys(REQUIRED)) {
    delete process.env[key];
  }
  delete process.env['FREE_TIER_MAX_PROJECTS'];
  delete process.env['FREE_TIER_MAX_DECISIONS'];

  const mod = await import('../src/server/config.js');
  config = mod.config;
  _resetConfig = mod._resetConfig;
  _resetConfig();
});

afterEach(() => {
  _resetConfig();
});

function setRequired(overrides: Record<string, string> = {}): void {
  Object.assign(process.env, REQUIRED, overrides);
}

// N-01: limits must come from env vars, not be hardcoded.
describe('config() — free limits (N-01)', () => {
  it('uses the default free limits when env vars are absent', () => {
    setRequired();
    const cfg = config();
    expect(cfg.FREE_TIER_MAX_PROJECTS).toBe(2);
    expect(cfg.FREE_TIER_MAX_DECISIONS).toBe(50);
  });

  it('reads free limits from env vars', () => {
    setRequired({
      FREE_TIER_MAX_PROJECTS: '5',
      FREE_TIER_MAX_DECISIONS: '100',
    });
    const cfg = config();
    expect(cfg.FREE_TIER_MAX_PROJECTS).toBe(5);
    expect(cfg.FREE_TIER_MAX_DECISIONS).toBe(100);
  });
});

// L-10: missing required var must throw at startup.
describe('config() — required variable missing', () => {
  it('throws when DATABASE_URL is absent', () => {
    setRequired();
    delete process.env['DATABASE_URL'];
    expect(() => config()).toThrow(/DATABASE_URL/i);
  });

  it('throws when CRON_SECRET is absent', () => {
    setRequired();
    delete process.env['CRON_SECRET'];
    expect(() => config()).toThrow(/CRON_SECRET/i);
  });

  it('throws when FLUTTERWAVE_SECRET_KEY is absent', () => {
    setRequired();
    delete process.env['FLUTTERWAVE_SECRET_KEY'];
    expect(() => config()).toThrow(/FLUTTERWAVE_SECRET_KEY/i);
  });
});

describe('config() — valid env parses correctly', () => {
  it('parses DATABASE_URL and app url', () => {
    setRequired();
    const cfg = config();
    expect(cfg.DATABASE_URL).toBe(REQUIRED['DATABASE_URL']);
    expect(cfg.NEXT_PUBLIC_APP_URL).toBe('http://localhost:3000');
  });

  it('defaults MIN_PLUGIN_VERSION to 1.0.0', () => {
    setRequired();
    expect(config().MIN_PLUGIN_VERSION).toBe('1.0.0');
  });

  it('is memoised — returns the same object on second call', () => {
    setRequired();
    expect(config()).toBe(config());
  });
});
