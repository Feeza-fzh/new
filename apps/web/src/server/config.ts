/**
 * Server configuration — single source of truth for all env variables.
 *
 * Rules:
 * - N-01: free limits are configuration values, never literals in logic.
 * - L-10: stay host-neutral, read all settings from environment variables.
 * - N-05: secrets are never logged or committed.
 * - N-12: no user content in config values.
 *
 * Call config() once at module load. It throws at startup if a required
 * variable is missing, so the app fails loudly before serving any request.
 */
import { z } from 'zod';

const envSchema = z.object({
  // --- Database ---
  DATABASE_URL: z.string().min(1),

  // --- Next.js ---
  NEXTAUTH_SECRET: z.string().min(1),
  NEXT_PUBLIC_APP_URL: z.string().url(),

  // --- Free-tier limits (N-01, A6) ---
  // Defaults: 2 projects, 50 decisions. Never hardcode these values in logic.
  FREE_TIER_MAX_PROJECTS: z.coerce.number().int().positive().default(2),
  FREE_TIER_MAX_DECISIONS: z.coerce.number().int().positive().default(50),

  // --- Plugin ---
  MIN_PLUGIN_VERSION: z.string().default('1.0.0'),

  // --- Cron ---
  CRON_SECRET: z.string().min(1),

  // --- Flutterwave (N-05: test keys in all envs except production) ---
  FLUTTERWAVE_SECRET_KEY: z.string().min(1),
  FLUTTERWAVE_PUBLIC_KEY: z.string().min(1),
  FLUTTERWAVE_WEBHOOK_SECRET: z.string().min(1),
  // Up to four plan IDs: monthly/yearly × USD/NGN (PRD 8)
  FLW_PLAN_ID_USD_MONTHLY: z.string().optional(),
  FLW_PLAN_ID_USD_YEARLY: z.string().optional(),
  FLW_PLAN_ID_NGN_MONTHLY: z.string().optional(),
  FLW_PLAN_ID_NGN_YEARLY: z.string().optional(),

  // --- Node environment ---
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type Config = z.infer<typeof envSchema>;

let _config: Config | undefined;

/**
 * Parse and return the validated configuration.
 * Memoised after the first call. Throws on the first call if any required
 * variable is missing or invalid.
 */
export function config(): Config {
  if (_config === undefined) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      // List the missing/invalid fields without printing values (N-05, N-12).
      const missing = result.error.issues.map((i) => i.path.join('.')).join(', ');
      throw new Error(`Server configuration invalid. Missing or invalid vars: ${missing}`);
    }
    _config = result.data;
  }
  return _config;
}

/** Reset the memoised config. Only for use in tests. */
export function _resetConfig(): void {
  _config = undefined;
}
