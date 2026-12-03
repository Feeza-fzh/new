// AUTH-1..AUTH-4, WEB-1, N-13, N-20: Shared auth request & response Zod schemas.
import { z } from 'zod';

export const EmailSchema = z.string().trim().toLowerCase().email().max(254);

// N-13: Require 10 or more characters for passwords.
export const PasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters');

export const SignupInput = z.object({
  email: EmailSchema,
  password: PasswordSchema,
});
export type SignupInput = z.infer<typeof SignupInput>;

export const LoginInput = z.object({
  email: EmailSchema,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const AuthUserSummary = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  plan: z.enum(['FREE', 'PRO']),
  emailVerified: z.boolean(),
});
export type AuthUserSummary = z.infer<typeof AuthUserSummary>;

export const DeviceStartResponse = z.object({
  deviceCode: z.string().min(1),
  userCode: z.string().min(8).max(8),
  verifyUrl: z.string().url(),
  expiresIn: z.number().int().positive(),
  interval: z.number().int().positive(),
});
export type DeviceStartResponse = z.infer<typeof DeviceStartResponse>;

export const DevicePollInput = z.object({
  deviceCode: z.string().min(1),
});
export type DevicePollInput = z.infer<typeof DevicePollInput>;

export const DevicePollResponse = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('PENDING'),
  }),
  z.object({
    status: z.literal('APPROVED'),
    token: z.string().min(1),
    expiresAt: z.string().datetime(),
    user: AuthUserSummary,
  }),
]);
export type DevicePollResponse = z.infer<typeof DevicePollResponse>;

export const DeviceApproveInput = z.object({
  userCode: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .pipe(z.string().length(8, 'Enter the 8-character code shown in Figma')),
  action: z.enum(['approve', 'deny']).default('approve'),
});
export type DeviceApproveInput = z.infer<typeof DeviceApproveInput>;

export const PasswordForgotInput = z.object({
  email: EmailSchema,
});
export type PasswordForgotInput = z.infer<typeof PasswordForgotInput>;

export const PasswordResetInput = z.object({
  token: z.string().min(1),
  password: PasswordSchema,
});
export type PasswordResetInput = z.infer<typeof PasswordResetInput>;
