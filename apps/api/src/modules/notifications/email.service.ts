/**
 * Email Service — Nodemailer integration for SMTP email delivery.
 * Supports TLS, authentication, and template rendering.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter | null = null;

  constructor(private config: ConfigService) {
    this.initialize();
  }

  private initialize() {
    const host = this.config.get('smtp.host');
    const port = this.config.get('smtp.port');
    const user = this.config.get('smtp.user');
    const pass = this.config.get('smtp.pass');

    if (!host || !port) {
      this.logger.warn('SMTP not configured — email notifications will be simulated');
      return;
    }

    this.transporter = createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
      tls: {
        // Allow self-signed certs in dev
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
    });

    this.logger.log(`SMTP transport initialized: ${host}:${port}`);
  }

  async sendEmail({
    to,
    subject,
    text,
    html,
  }: {
    to: string;
    subject: string;
    text?: string;
    html?: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!this.transporter) {
      // Simulate email in dev without SMTP
      this.logger.log(`[SIMULATED EMAIL] To: ${to} | Subject: ${subject}`);
      return { success: true, messageId: 'simulated-' + Date.now() };
    }

    try {
      const info = await this.transporter.sendMail({
        from: this.config.get('smtp.from'),
        to,
        subject,
        text,
        html,
      });
      this.logger.log(`Email sent: ${info.messageId} to ${to}`);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async sendTicketNotification({
    to,
    ticketNumber,
    title,
    status,
    action,
  }: {
    to: string;
    ticketNumber: string;
    title: string;
    status: string;
    action: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const subject = `[ITSM] Ticket ${ticketNumber} ${action}`;
    const text = `
      Ticket ${ticketNumber} has been ${action}.
      
      Title: ${title}
      Status: ${status}
      
      View ticket: ${this.config.get('webUrl')}/incidents/${ticketNumber}
    `;
    const html = `
      <h2>Ticket ${ticketNumber} ${action}</h2>
      <p><strong>Title:</strong> ${title}</p>
      <p><strong>Status:</strong> ${status}</p>
      <a href="${this.config.get('webUrl')}/incidents/${ticketNumber}">View Ticket</a>
    `;
    return this.sendEmail({ to, subject, text, html });
  }
}
