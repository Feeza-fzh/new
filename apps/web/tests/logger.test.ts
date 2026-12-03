/**
 * Unit tests for server/logger.ts
 *
 * Rules covered: N-12 (fixed field set; never log emails, tokens, passwords, or decision text).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger, type LogFields } from '../src/server/logger.js';

describe('logger (N-12)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes info entries as JSON to stdout with allowed fields', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    logger.info({
      requestId: 'req_1',
      userId: 'user_1',
      projectId: 'proj_1',
      decisionId: 'dec_1',
      route: 'GET /api/v1/projects',
      method: 'GET',
      status: 200,
      durationMs: 12,
      message: 'request completed',
    });

    expect(spy).toHaveBeenCalledOnce();
    const raw = String(spy.mock.calls[0]?.[0] ?? '');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed).toStrictEqual({
      level: 'info',
      message: 'request completed',
      requestId: 'req_1',
      userId: 'user_1',
      projectId: 'proj_1',
      decisionId: 'dec_1',
      route: 'GET /api/v1/projects',
      method: 'GET',
      status: 200,
      durationMs: 12,
    });
  });

  it('writes warn and error entries to stderr', () => {
    const spy = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    logger.warn({ requestId: 'req_2', errorCode: 'RATE_LIMITED', message: 'rate limited' });
    logger.error({ requestId: 'req_3', errorCode: 'INTERNAL', message: 'unexpected error' });

    expect(spy).toHaveBeenCalledTimes(2);
    const first = JSON.parse(String(spy.mock.calls[0]?.[0] ?? '')) as Record<string, unknown>;
    const second = JSON.parse(String(spy.mock.calls[1]?.[0] ?? '')) as Record<string, unknown>;
    expect(first['level']).toBe('warn');
    expect(first['errorCode']).toBe('RATE_LIMITED');
    expect(second['level']).toBe('error');
    expect(second['errorCode']).toBe('INTERNAL');
  });

  it('N-12: strips unallowlisted sensitive fields even if passed at runtime', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const unsafeInput = {
      requestId: 'req_4',
      message: 'auth attempt',
      email: 'secret@example.com',
      password: 'my-secret-password',
      token: 'raw-bearer-token',
      decisionText: 'confidential rationale',
    } as LogFields;

    logger.info(unsafeInput);

    const raw = String(spy.mock.calls[0]?.[0] ?? '');
    expect(raw).not.toContain('secret@example.com');
    expect(raw).not.toContain('my-secret-password');
    expect(raw).not.toContain('raw-bearer-token');
    expect(raw).not.toContain('confidential rationale');
  });
});
