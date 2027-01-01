import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { AuthUser } from '../common/auth-user';
import { matchConditions, parseJsonArray, type WorkflowAction, type WorkflowCondition } from './workflow.engine';

export type WorkflowEntity = 'INCIDENT' | 'REQUEST' | 'CHANGE';
export type WorkflowEvent = 'CREATE' | 'UPDATE' | 'TRANSITION';

interface HistoryChange {
  field: string;
  oldValue?: string | null;
  newValue: string | null;
}

/**
 * Evaluates stored condition→action rules against a freshly written record and
 * applies the action set. Automation is best-effort: a rule failure is logged
 * and audited but never breaks the parent create/update request.
 */
@Injectable()
export class WorkflowService {
  private readonly logger = new Logger(WorkflowService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async run(entity: WorkflowEntity, event: WorkflowEvent, record: any, user?: AuthUser): Promise<void> {
    if (!record?.id) return;
    let rules: any[] = [];
    try {
      rules = await this.prisma.workflowRule.findMany({
        where: { entity, event, isActive: true },
        orderBy: { priority: 'asc' },
      });
    } catch (e) {
      this.logger.warn(`Could not load workflow rules: ${(e as Error).message}`);
      return;
    }

    for (const rule of rules) {
      try {
        const conditions = parseJsonArray<WorkflowCondition>(rule.conditions);
        if (!matchConditions(conditions, record)) continue;
        const actions = parseJsonArray<WorkflowAction>(rule.actions);
        await this.applyActions(entity, record, actions, rule, user);
      } catch (e) {
        this.logger.warn(`Workflow rule ${rule.id} failed: ${(e as Error).message}`);
      }
    }
  }

  private async applyActions(
    entity: WorkflowEntity,
    record: any,
    actions: WorkflowAction[],
    rule: any,
    user?: AuthUser,
  ): Promise<void> {
    const data: Record<string, any> = {};
    const changes: HistoryChange[] = [];
    const notifyUserIds = new Set<string>();

    for (const action of actions) {
      switch (action.type) {
        case 'SET_PRIORITY':
          if (action.value) { data.priority = String(action.value); changes.push({ field: 'priority', oldValue: record.priority ?? null, newValue: String(action.value) }); }
          break;
        case 'SET_CATEGORY':
          if (action.value) { data.category = String(action.value); changes.push({ field: 'category', oldValue: record.category ?? null, newValue: String(action.value) }); }
          break;
        case 'SET_STATUS':
          if (action.value) { data.status = String(action.value); changes.push({ field: 'status', oldValue: record.status ?? null, newValue: String(action.value) }); }
          break;
        case 'ASSIGN_USER':
          if (action.userId || action.value) {
            const assigneeId = action.userId ?? String(action.value);
            data.assigneeId = assigneeId;
            changes.push({ field: 'assigneeId', oldValue: record.assigneeId ?? null, newValue: assigneeId });
            notifyUserIds.add(assigneeId);
          }
          break;
        case 'ASSIGN_TEAM':
        case 'SET_TEAM':
          if (action.teamId || action.value) {
            const teamId = action.teamId ?? String(action.value);
            data.teamId = teamId;
            changes.push({ field: 'teamId', oldValue: record.teamId ?? null, newValue: teamId });
          }
          break;
        case 'ADD_TAG': {
          const tag = String(action.value ?? '').trim();
          if (tag) {
            const current = parseJsonArray<string>(record.tags);
            if (!current.includes(tag)) {
              const tags = [...current, tag];
              data.tags = JSON.stringify(tags);
              changes.push({ field: 'tags', oldValue: record.tags ?? null, newValue: data.tags });
            }
          }
          break;
        }
        case 'NOTIFY':
          if (action.userId) notifyUserIds.add(action.userId);
          if (action.teamId) {
            const members = await this.prisma.teamMember.findMany({ where: { teamId: action.teamId }, select: { userId: true } });
            members.forEach((m) => notifyUserIds.add(m.userId));
          }
          break;
        default:
          this.logger.debug(`Ignoring unknown workflow action: ${action.type}`);
      }
    }

    const tenantId = record.tenantId ?? user?.tenantId ?? 'tenant-default';
    const link = entity === 'INCIDENT' ? `/incidents/${record.id}` : entity === 'REQUEST' ? '/requests' : '/changes';

    if (entity === 'INCIDENT' && Object.keys(data).length) {
      await this.prisma.incident.update({ where: { id: record.id }, data });
      if (changes.length) {
        await this.prisma.incidentHistory.createMany({
          data: changes.map((c) => ({
            incidentId: record.id,
            actorId: user?.id ?? null,
            action: 'WORKFLOW',
            field: c.field,
            oldValue: c.oldValue ?? null,
            newValue: c.newValue,
          })),
        });
      }
    } else if (entity === 'REQUEST' && Object.keys(data).length) {
      await this.prisma.serviceRequest.update({ where: { id: record.id }, data }).catch(() => undefined);
    } else if (entity === 'CHANGE' && Object.keys(data).length) {
      await this.prisma.changeRequest.update({ where: { id: record.id }, data }).catch(() => undefined);
    }

    for (const userId of notifyUserIds) {
      await this.notifications.create({
        userId,
        type: 'WORKFLOW',
        title: `Automation: ${rule.name}`,
        body: `A workflow rule updated ${entity.toLowerCase()} ${record.number ?? record.title ?? record.id}.`,
        link,
        tenantId,
      });
    }

    await this.audit.log({
      action: 'WORKFLOW_RULE',
      resourceType: entity === 'INCIDENT' ? 'Incident' : entity === 'REQUEST' ? 'ServiceRequest' : 'ChangeRequest',
      resourceId: record.id,
      description: `Workflow rule "${rule.name}" matched and ran ${actions.length} action(s)`,
      metadata: { ruleId: rule.id, actions: actions.map((a) => a.type), changes: changes.map((c) => c.field) },
      user,
    });
  }
}
