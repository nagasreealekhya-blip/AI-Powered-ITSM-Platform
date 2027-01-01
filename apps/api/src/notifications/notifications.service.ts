import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { EmailService } from './email.service';
import { buildMeta, parsePagination, type PageQuery } from '../common/pagination';
import type { AuthUser } from '../common/auth-user';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface CreateNotificationInput {
  userId: string;
  title: string;
  body: string;
  type?: string;
  channel?: string;
  link?: string;
  data?: unknown;
  tenantId?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
    private readonly email: EmailService,
  ) {}

  /** Persist + push a notification. Never throws into the caller's flow. */
  async create(input: CreateNotificationInput) {
    try {
      const notification = await this.prisma.notification.create({
        data: {
          tenantId: input.tenantId ?? 'tenant-default',
          userId: input.userId,
          title: input.title,
          body: input.body,
          type: input.type ?? 'IN_APP',
          channel: input.channel ?? 'IN_APP',
          link: input.link ?? null,
          data: input.data ? JSON.stringify(input.data) : null,
          status: 'SENT',
          sentAt: new Date(),
        },
      });
      this.gateway.emitToUser(input.userId, 'notification:new', notification);
      this.gateway.emitToUser(input.userId, 'notification:unread', {
        count: await this.unreadCount(input.userId),
      });
      // Email delivery is best-effort and never blocks the caller's request.
      if (this.email.isEnabled()) {
        void this.deliverEmail(input, notification.title, notification.body, notification.link).catch(
          (err) => this.logger.warn(`Email delivery failed: ${(err as Error).message}`),
        );
      }
      return notification;
    } catch (err) {
      this.logger.warn(`Failed to create notification: ${(err as Error).message}`);
      return null;
    }
  }

  /** Send a test email to the caller through the configured transport. */
  async sendTestEmail(user: AuthUser) {
    const result = await this.email.sendEmail({
      to: user.email,
      subject: 'ResolveIQ test email',
      text: 'This is a test email from your ResolveIQ notification settings. If you received it, email delivery is working.',
    });
    return {
      ...result,
      delivered: result.success === true,
      transport: this.email.transportKind,
      to: user.email,
    };
  }

  private async deliverEmail(
    input: CreateNotificationInput,
    title: string,
    body: string,
    link: string | null,
  ): Promise<void> {
    const [user, preferences] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true, status: true, deletedAt: true },
      }),
      this.prisma.notificationPreference.findUnique({ where: { userId: input.userId } }),
    ]);
    if (!user?.email || user.deletedAt || user.status !== 'ACTIVE') return;
    // Preferences default to email enabled when no row exists yet.
    if (preferences && preferences.emailEnabled === false) return;

    const text = link ? `${body}\n\nOpen in ResolveIQ: ${link}` : body;
    const html = [
      `<p>${escapeHtml(body).replace(/\n/g, '<br />')}</p>`,
      link ? `<p><a href="${escapeHtml(link)}">Open in ResolveIQ</a></p>` : '',
    ].join('');
    await this.email.sendEmail({ to: user.email, subject: `[ResolveIQ] ${title}`, text, html });
  }

  async listForUser(userId: string, query: PageQuery) {
    const p = parsePagination(query);
    const where = { userId };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { data: rows, meta: buildMeta(total, p.page, p.pageSize) };
  }

  unreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(id: string, userId: string) {
    const n = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!n) throw new NotFoundException('Notification not found');
    return this.prisma.notification.update({ where: { id }, data: { readAt: new Date(), status: 'READ' } });
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date(), status: 'READ' },
    });
    return { success: true };
  }

  async getPreferences(userId: string) {
    const existing = await this.prisma.notificationPreference.findUnique({ where: { userId } });
    if (existing) return existing;
    return this.prisma.notificationPreference.create({ data: { userId } });
  }

  updatePreferences(userId: string, data: Record<string, boolean>) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }
}
