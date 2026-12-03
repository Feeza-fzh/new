import { describe, expect, it } from 'vitest';
import { AppError, HTTP_STATUS } from '../errors.js';

describe('AppError', () => {
  it('carries the error code and message', () => {
    const err = new AppError('NOT_FOUND', 'decision not found');
    expect(err.code).toBe('NOT_FOUND');
    expect(err.message).toBe('decision not found');
    expect(err.name).toBe('AppError');
  });

  it('carries field errors for VALIDATION', () => {
    const err = new AppError('VALIDATION', 'bad input', { title: 'required' });
    expect(err.fields).toStrictEqual({ title: 'required' });
  });

  it('is an instance of Error', () => {
    const err = new AppError('INTERNAL', 'oops');
    expect(err).toBeInstanceOf(Error);
  });
});

describe('HTTP_STATUS', () => {
  it('maps every code to the correct HTTP status (PRD 7.6)', () => {
    expect(HTTP_STATUS['VALIDATION']).toBe(400);
    expect(HTTP_STATUS['UNAUTHORIZED']).toBe(401);
    expect(HTTP_STATUS['PLAN_LIMIT']).toBe(402);
    expect(HTTP_STATUS['FORBIDDEN']).toBe(403);
    expect(HTTP_STATUS['NOT_FOUND']).toBe(404);
    expect(HTTP_STATUS['CONFLICT']).toBe(409);
    expect(HTTP_STATUS['UPGRADE_REQUIRED']).toBe(426);
    expect(HTTP_STATUS['RATE_LIMITED']).toBe(429);
    expect(HTTP_STATUS['INTERNAL']).toBe(500);
  });
});
