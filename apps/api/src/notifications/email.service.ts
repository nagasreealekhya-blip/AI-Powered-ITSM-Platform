import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface OutgoingEmail {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface SentEmail {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Transactional email. When `SMTP_HOST` is configured the messages go out
 * through real SMTP; otherwise nodemailer's in-memory JSON transport is used
 * so dev/test runs never send network mail while exercising the same pipeline.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;
  readonly transportKind: 'json' | 'smtp';

  constructor() {
    if (env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE === 'true',
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      });
      this.transportKind = 'smtp';
    } else {
      this.transporter = nodemailer.createTransport({ jsonTransport: true });
      this.transportKind = 'json';
    }
  }

  /** Master switch: notification emails can be turned off via env. */
  isEnabled(): boolean {
    return env.EMAIL_NOTIFICATIONS_ENABLED === 'true';
  }

  async sendEmail(email: OutgoingEmail): Promise<SentEmail> {
    const to = (email.to ?? '').trim();
    if (!to) {
      // Fail fast: never hand an unaddressed message to the transport.
      return { success: false };
    }
    if (!this.isEnabled()) {
      return { success: false, error: 'email notifications are disabled' };
    }
    try {
      const info = await this.transporter.sendMail({
        from: env.EMAIL_FROM,
        to,
        subject: email.subject,
        text: email.text,
        html: email.html ?? wrapEmailHtml(email.subject, email.text ?? ''),
      });
      if (this.transportKind === 'json') {
        // Dev/test fallback — log a compact trace instead of hitting the network.
        this.logger.debug(`EMAIL(json) to=${to} subject="${email.subject}"`);
      }
      return { success: true, messageId: (info as any)?.messageId };
    } catch (e) {
      this.logger.warn(`Email send failed to ${to}: ${(e as Error).message}`);
      return { success: false, error: (e as Error).message };
    }
  }
}

export function wrapEmailHtml(title: string, bodyText: string): string {
  const paragraphs = (bodyText || '')
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => `<p style="margin:0 0 14px">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('');
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif">
<div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0">
  <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:20px 24px">
    <span style="color:#fff;font-weight:800;font-size:18px">ResolveIQ</span>
    <span style="color:#e0e7ff;font-size:12px;font-weight:700;margin-left:10px">AI ITSM Platform</span>
  </div>
  <div style="padding:24px">
    <h1 style="margin:0 0 14px;font-size:18px;color:#0f172a">${escapeHtml(title)}</h1>
    ${paragraphs || `<p style="margin:0">${escapeHtml(bodyText)}</p>`}
  </div>
  <div style="padding:14px 24px;border-top:1px solid #e2e8f0;color:#64748b;font-size:11px">
    You receive this because you are a ResolveIQ user. Manage preferences in your Profile.
  </div>
</div></body></html>`;
}

function escapeHtml(value: string): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
