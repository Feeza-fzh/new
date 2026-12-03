/**
 * Single logger module for the web app.
 *
 * Rules:
 * - N-12: never log decision text, notes, evidence, emails, passwords, or tokens.
 *   Log only IDs, request IDs, and error codes.
 * - A-09: one logger module. Never duplicate this.
 * - N-22: a 500 response includes requestId, never a stack trace.
 *
 * The accepted field set is fixed by this type. Add a new field only when it
 * carries an ID or a code — never free-form user content.
 */

export type LogFields = {
  /** Trace ID for the current HTTP request. */
  requestId?: string;
  /** User cuid — no email, name, or decision text. */
  userId?: string;
  /** Project cuid. */
  projectId?: string;
  /** Decision cuid. */
  decisionId?: string;
  /** ApiError code (PRD 7.6). */
  errorCode?: string;
  /** Short, static description of what happened. No interpolated user data. */
  message: string;
  /** HTTP route, e.g. "POST /api/v1/projects". */
  route?: string;
  /** HTTP method. */
  method?: string;
  /** HTTP status returned. */
  status?: number;
  /** Duration in milliseconds. */
  durationMs?: number;
};

type Level = 'info' | 'warn' | 'error';

function write(level: Level, fields: LogFields): void {
  // Structured single-line JSON output via stdio with a strict allowlist of fields (N-12).
  const payload = {
    level,
    message: fields.message,
    ...(fields.requestId !== undefined ? { requestId: fields.requestId } : {}),
    ...(fields.userId !== undefined ? { userId: fields.userId } : {}),
    ...(fields.projectId !== undefined ? { projectId: fields.projectId } : {}),
    ...(fields.decisionId !== undefined ? { decisionId: fields.decisionId } : {}),
    ...(fields.errorCode !== undefined ? { errorCode: fields.errorCode } : {}),
    ...(fields.route !== undefined ? { route: fields.route } : {}),
    ...(fields.method !== undefined ? { method: fields.method } : {}),
    ...(fields.status !== undefined ? { status: fields.status } : {}),
    ...(fields.durationMs !== undefined ? { durationMs: fields.durationMs } : {}),
  };
  const line = `${JSON.stringify(payload)}\n`;
  if (level === 'error' || level === 'warn') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

export const logger = {
  info: (fields: LogFields) => write('info', fields),
  warn: (fields: LogFields) => write('warn', fields),
  error: (fields: LogFields) => write('error', fields),
};
