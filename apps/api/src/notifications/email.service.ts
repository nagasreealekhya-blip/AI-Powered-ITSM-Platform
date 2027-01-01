import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { env, isProd } from '../config/env';

export interface SendEmailInput {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * SMTP email delivery via nodemailer.
 *
 * When SMTP_HOST is not configured, mail is handed to nodemailer's in-memory
 * JSON transport so local/dev/test runs never reach the network. Set
 * EMAIL_NOTIFICATIONS_ENABLED=false to disable email delivery entirely.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly enabled = env.EMAIL_NOTIFICATIONS_ENABLED === 'true';
  private readonly transporter: Transporter | null;

  constructor() {
    if (!this.enabled) {
      this.transporter = null;
      return;
    }

    if (env.SMTP_HOST) {
      this.transporter = createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE === 'true',
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
        // Local/dev SMTP relays often use self-signed certs; enforce TLS in production.
        tls: { rejectUnauthorized: isProd },
      });
      this.logger.log(`SMTP transport initialized: ${env.SMTP_HOST}:${env.SMTP_PORT}`);
    } else {
      this.transporter = createTransport({ jsonTransport: true });
      this.logger.log(
        'SMTP_HOST not configured — using in-memory JSON transport (no mail leaves this process)',
      );
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    if (!this.enabled || !this.transporter) {
      return { success: false, error: 'Email notifications are disabled' };
    }
    if (!input.to) return { success: false, error: 'Missing recipient address' };

    try {
      const info = await this.transporter.sendMail({
        from: env.EMAIL_FROM,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      this.logger.debug(`Email delivered: ${info.messageId} -> ${input.to}`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      const message = (err as Error).message;
      this.logger.warn(`Failed to send email to ${input.to}: ${message}`);
      return { success: false, error: message };
    }
  }
}
