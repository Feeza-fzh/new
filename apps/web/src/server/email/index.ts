/**
 * Email abstraction (L-10, PRD Q6).
 * Email vendor is not chosen yet; never wire a third-party SDK here.
 * Ships one local console sender implementation.
 */
import { config } from '../config';
import { logger } from '../logger';

export type PasswordResetEmailPayload = {
  readonly to: string;
  readonly resetUrl: string;
  readonly expiresInMinutes: number;
};

export interface EmailSender {
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void>;
}

/**
 * Local development sender. Writes password-reset instructions to stdout in
 * non-production environments; never uses console.log and never leaks tokens
 * into structured server logs (N-12).
 */
export class ConsoleEmailSender implements EmailSender {
  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void> {
    if (config().NODE_ENV === 'production') {
      logger.warn({ message: 'ConsoleEmailSender invoked without a configured email provider' });
      return;
    }
    if (config().NODE_ENV === 'development') {
      process.stdout.write(
        `[DEV EMAIL] Motiv password reset (expires in ${payload.expiresInMinutes}m): ${payload.resetUrl}\n`,
      );
    }
  }
}

let activeSender: EmailSender = new ConsoleEmailSender();

export function getEmailSender(): EmailSender {
  return activeSender;
}

/** Override EmailSender (for integration tests only). */
export function _setEmailSender(sender: EmailSender): void {
  activeSender = sender;
}
