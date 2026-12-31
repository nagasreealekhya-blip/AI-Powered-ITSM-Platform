import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { buildMeta, parsePagination, type PageQuery } from '../common/pagination';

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
      return notification;
    } catch (err) {
      this.logger.warn(`Failed to create notification: ${(err as Error).message}`);
      return null;
    }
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
