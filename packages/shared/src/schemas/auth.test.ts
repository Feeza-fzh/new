import { describe, expect, it } from 'vitest';
import {
  DeviceApproveInput,
  DevicePollResponse,
  LoginInput,
  PasswordResetInput,
  SignupInput,
} from './auth.js';

describe('shared auth Zod schemas (AUTH-1..AUTH-4, N-13, N-20)', () => {
  it('N-13: rejects passwords shorter than 10 characters on signup and reset', () => {
    expect(SignupInput.safeParse({ email: 'a@example.com', password: 'short' }).success).toBe(
      false,
    );
    expect(PasswordResetInput.safeParse({ token: 'tok', password: '123456789' }).success).toBe(
      false,
    );
    const valid = SignupInput.parse({ email: ' User@Example.COM ', password: 'valid-password-10' });
    expect(valid.email).toBe('user@example.com');
  });

  it('normalizes userCode on device approval (uppercase, strips separators)', () => {
    const parsed = DeviceApproveInput.parse({ userCode: ' abcd-efgh ' });
    expect(parsed.userCode).toBe('ABCDEFGH');
    expect(parsed.action).toBe('approve');
  });

  it('parses login and discriminated device poll responses', () => {
    expect(LoginInput.safeParse({ email: 'bad-email', password: 'x' }).success).toBe(false);
    expect(DevicePollResponse.parse({ status: 'PENDING' })).toStrictEqual({ status: 'PENDING' });
    const approved = DevicePollResponse.parse({
      status: 'APPROVED',
      token: 'raw-token',
      expiresAt: '2026-12-30T00:00:00.000Z',
      user: {
        id: 'u1',
        email: 'a@example.com',
        plan: 'FREE',
        emailVerified: false,
      },
    });
    expect(approved.status).toBe('APPROVED');
  });
});
