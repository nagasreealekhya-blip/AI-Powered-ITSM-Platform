import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PRIORITY_SLA_MINUTES, type Priority } from '@resolveiq/shared';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OutboxService } from '../outbox/outbox.service';
import { addBusinessMinutes, addMinutes, type WorkingCalendar } from './sla-time';

export interface DueDates {
  responseDueAt: Date;
  dueAt: Date;
  policyId?: string | null;
}

@Injectable()
export class SlaService implements OnModuleInit {
  private readonly logger = new Logger(SlaService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly outbox: OutboxService,
  ) {}

  onModuleInit(): void {
    // Scan for breaches every 60 seconds.
    this.timer = setInterval(() => {
      this.scanBreaches().catch((e) => this.logger.warn(`SLA scan failed: ${e.message}`));
    }, 60_000);
    this.timer.unref?.();
  }

  /** Find the best matching active SLA policy (category+priority > priority > default). */
  async resolvePolicy(priority: string, category?: string | null) {
    const policies = await this.prisma.slaPolicy.findMany({ where: { isActive: true } });
    return (
      policies.find((p) => p.priority === priority && p.category && p.category === category) ??
      policies.find((p) => p.priority === priority && !p.category) ??
      policies.find((p) => !p.priority && !p.category) ??
      null
    );
  }

  async computeDueDates(priority: string, category?: string | null, from: Date = new Date()): Promise<DueDates> {
    const policy = await this.resolvePolicy(priority, category);
    const fallback = PRIORITY_SLA_MINUTES[(priority as Priority) ?? 'P3'] ?? PRIORITY_SLA_MINUTES.P3;
    const responseMinutes = policy?.responseMinutes ?? fallback.response;
    const resolutionMinutes = policy?.resolutionMinutes ?? fallback.resolution;

    let calendar: WorkingCalendar | null = null;
    if (policy?.businessHoursOnly && policy.calendarId) {
      const cal = await this.prisma.businessCalendar.findUnique({ where: { id: policy.calendarId } });
      if (cal) {
        try {
          calendar = {
            workingDays: JSON.parse(cal.workingDays),
            startTime: cal.startTime,
            endTime: cal.endTime,
          };
        } catch {
          calendar = null;
        }
      }
    }

    const responseDueAt =
      policy?.businessHoursOnly && calendar
        ? addBusinessMinutes(from, responseMinutes, calendar)
        : addMinutes(from, responseMinutes);
    const dueAt =
      policy?.businessHoursOnly && calendar
        ? addBusinessMinutes(from, resolutionMinutes, calendar)
        : addMinutes(from, resolutionMinutes);

    return { responseDueAt, dueAt, policyId: policy?.id ?? null };
  }

  async scanBreaches(): Promise<{ response: number; resolution: number; escalations: number }> {
    const now = new Date();
    let response = 0;
    let resolution = 0;

    // --- First-response breaches -------------------------------------------
    const awaitingResponse = await this.prisma.incident.findMany({
      where: {
        deletedAt: null,
        firstRespondedAt: null,
        responseDueAt: { lt: now },
        status: { notIn: ['CLOSED'] },
      },
      take: 100,
    });
    for (const inc of awaitingResponse) {
      const exists = await this.prisma.slaBreach.findFirst({
        where: { incidentId: inc.id, breachType: 'RESPONSE' },
      });
      if (exists) continue;
      await this.prisma.slaBreach.create({
        data: {
          tenantId: inc.tenantId,
          incidentId: inc.id,
          breachType: 'RESPONSE',
          dueAt: inc.responseDueAt!,
          breachedAt: now,
          minutesOverdue: Math.max(0, Math.round((now.getTime() - inc.responseDueAt!.getTime()) / 60000)),
        },
      });
      response++;
      if (inc.assigneeId) {
        await this.notifications.create({
          userId: inc.assigneeId,
          type: 'SLA_WARNING',
          title: `Response SLA breached: ${inc.number ?? inc.title}`,
          body: `First response is overdue for "${inc.title}".`,
          link: `/incidents/${inc.id}`,
        });
      }
      await this.outbox.record({
        aggregateType: 'incident', aggregateId: inc.id, eventType: 'sla.response_breached',
        payload: { incidentId: inc.id, number: inc.number }, tenantId: inc.tenantId,
      });
    }

    // --- Resolution breaches ------------------------------------------------
    const overdue = await this.prisma.incident.findMany({
      where: {
        deletedAt: null,
        slaBreached: false,
        dueAt: { lt: now },
        status: { notIn: ['RESOLVED', 'CLOSED'] },
      },
      take: 100,
    });
    for (const inc of overdue) {
      await this.prisma.slaBreach.create({
        data: {
          tenantId: inc.tenantId,
          incidentId: inc.id,
          breachType: 'RESOLUTION',
          dueAt: inc.dueAt!,
          breachedAt: now,
          minutesOverdue: Math.max(0, Math.round((now.getTime() - inc.dueAt!.getTime()) / 60000)),
        },
      });
      await this.prisma.incident.update({ where: { id: inc.id }, data: { slaBreached: true } });
      resolution++;
      if (inc.assigneeId) {
        await this.notifications.create({
          userId: inc.assigneeId,
          type: 'SLA_BREACH',
          title: `Resolution SLA breached: ${inc.number ?? inc.title}`,
          body: `Resolution is overdue for "${inc.title}".`,
          link: `/incidents/${inc.id}`,
        });
      }
      await this.outbox.record({
        aggregateType: 'incident', aggregateId: inc.id, eventType: 'sla.resolution_breached',
        payload: { incidentId: inc.id, number: inc.number }, tenantId: inc.tenantId,
      });
    }

    const escalations = await this.runEscalations(now);

    if (response || resolution || escalations) {
      this.logger.warn(
        `SLA scan: ${response} response, ${resolution} resolution breaches, ${escalations} escalations`,
      );
    }
    return { response, resolution, escalations };
  }

  /**
   * Evaluate active EscalationRule rows against overdue/open incidents and
   * create one Escalation per incident+level, notifying the target user/team.
   */
  private async runEscalations(now: Date): Promise<number> {
    const rules = await this.prisma.escalationRule.findMany({ where: { isActive: true } });
    if (!rules.length) return 0;
    let created = 0;

    for (const rule of rules) {
      const cutoff = new Date(now.getTime() - rule.triggerAfterMinutes * 60_000);
      const policy = rule.slaPolicyId
        ? await this.prisma.slaPolicy.findUnique({ where: { id: rule.slaPolicyId } })
        : null;

      const incidentWhere: any = {
        deletedAt: null,
        status: { notIn: ['RESOLVED', 'CLOSED'] },
        createdAt: { lte: cutoff },
      };
      if (policy?.priority) incidentWhere.priority = policy.priority;
      if (policy?.category) incidentWhere.category = policy.category;

      const incidents = await this.prisma.incident.findMany({ where: incidentWhere, take: 50 });

      for (const inc of incidents) {
        const existing = await this.prisma.escalation.findFirst({
          where: { incidentId: inc.id, level: rule.level },
        });
        if (existing) continue;

        await this.prisma.escalation.create({
          data: {
            tenantId: inc.tenantId,
            incidentId: inc.id,
            level: rule.level,
            reason: rule.name,
            notifyUserId: rule.notifyUserId,
            notifiedAt: now,
          },
        });

        const recipientIds = new Set<string>();
        if (rule.notifyUserId) recipientIds.add(rule.notifyUserId);
        if (rule.notifyTeamId) {
          const members = await this.prisma.teamMember.findMany({
            where: { teamId: rule.notifyTeamId },
            select: { userId: true },
          });
          members.forEach((m) => recipientIds.add(m.userId));
        }
        for (const userId of recipientIds) {
          await this.notifications.create({
            userId,
            type: 'ESCALATION',
            title: `Escalation ${rule.level}: ${inc.number ?? inc.title}`,
            body: rule.name,
            link: `/incidents/${inc.id}`,
            tenantId: inc.tenantId,
          });
        }

        if ((rule.action ?? '').includes('REASSIGN') && rule.notifyUserId) {
          await this.prisma.incident
            .update({ where: { id: inc.id }, data: { assigneeId: rule.notifyUserId } })
            .catch(() => undefined);
        }

        await this.outbox.record({
          aggregateType: 'incident', aggregateId: inc.id, eventType: 'sla.escalated',
          payload: { incidentId: inc.id, level: rule.level }, tenantId: inc.tenantId,
        });
        created++;
      }
    }
    return created;
  }
}
