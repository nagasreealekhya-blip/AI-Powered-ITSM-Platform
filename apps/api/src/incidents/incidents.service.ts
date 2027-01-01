import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  computePriority,
  INCIDENT_TRANSITIONS,
  STAFF_ROLES,
  type IncidentStatus,
} from '@resolveiq/shared';
import { PrismaService } from '../database/prisma.service';
import { SlaService } from '../sla/sla.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OutboxService } from '../outbox/outbox.service';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../common/auth-user';
import { buildMeta, parsePagination } from '../common/pagination';
import { IncidentAccessService } from './incident-access.service';
import { WorkflowService } from '../workflow/workflow.service';
import type { CreateCommentDto, CreateIncidentDto, TransitionIncidentDto, UpdateIncidentDto } from './dto/incident.dto';

@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sla: SlaService,
    private readonly notifications: NotificationsService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
    private readonly access: IncidentAccessService,
    private readonly workflow: WorkflowService,
  ) {}

  private isStaff(user: AuthUser): boolean {
    return STAFF_ROLES.includes(user.role);
  }

  private normalizeTags(tags?: string[] | string): string | null {
    if (!tags) return null;
    const arr = Array.isArray(tags) ? tags : String(tags).split(',').map((t) => t.trim()).filter(Boolean);
    return JSON.stringify(arr);
  }

  private async nextNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.incident.count({ where: { tenantId: 'tenant-default' } });
    return `INC-${year}-${String(count + 1).padStart(6, '0')}`;
  }

  // ---------------------------------------------------------------------------
  // CREATE
  // ---------------------------------------------------------------------------
  async create(dto: CreateIncidentDto, user: AuthUser) {
    const impact = dto.impact ?? 'MEDIUM';
    const urgency = dto.urgency ?? 'MEDIUM';
    const priority = dto.priority ?? computePriority(impact as any, urgency as any);
    const slaDates = await this.sla.computeDueDates(priority, dto.category);

    // Retry on the (tenantId, number) unique constraint: numbers are derived
    // from a count, so two concurrent creates could otherwise collide.
    let incident: any;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        incident = await this.prisma.incident.create({
          data: {
            tenantId: user.tenantId,
            number: await this.nextNumber(),
            title: dto.title,
        description: dto.description ?? null,
        category: dto.category ?? null,
        subcategory: dto.subcategory ?? null,
        impact,
        urgency,
        priority,
        source: dto.source ?? 'PORTAL',
        status: 'NEW',
        requesterId: user.id,
        assigneeId: dto.assigneeId ?? null,
        teamId: dto.teamId ?? null,
        relatedAssetId: dto.relatedAssetId ?? null,
        tags: this.normalizeTags(dto.tags),
        responseDueAt: slaDates.responseDueAt,
        dueAt: slaDates.dueAt,
          },
        });
        break;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && attempt < 3) continue;
        throw e;
      }
    }

    await this.prisma.incidentHistory.create({
      data: { incidentId: incident.id, actorId: user.id, action: 'CREATED', newValue: incident.status },
    });

    if (incident.assigneeId) {
      await this.prisma.incidentHistory.create({
        data: { incidentId: incident.id, actorId: user.id, action: 'ASSIGNED', newValue: incident.assigneeId },
      });
      await this.notifications.create({
        userId: incident.assigneeId,
        type: 'ASSIGNMENT',
        title: `New incident assigned: ${incident.number}`,
        body: incident.title,
        link: `/incidents/${incident.id}`,
      });
    }

    await this.outbox.record({
      aggregateType: 'incident', aggregateId: incident.id, eventType: 'incident.created',
      payload: { id: incident.id, number: incident.number, title: incident.title, priority },
      tenantId: user.tenantId,
    });
    await this.audit.log({ action: 'CREATE', resourceType: 'Incident', resourceId: incident.id, user });

    // Condition→action automation (assignment, priority, notifications, ...).
    await this.workflow.run('INCIDENT', 'CREATE', incident, user);

    return this.detail(incident.id, user);
  }

  // ---------------------------------------------------------------------------
  // LIST
  // ---------------------------------------------------------------------------
  async list(query: any, user: AuthUser) {
    const p = parsePagination(query);
    const where: any = { deletedAt: null, tenantId: user.tenantId };

    if (!this.isStaff(user)) {
      const watched = await this.prisma.incidentWatcher.findMany({
        where: { userId: user.id }, select: { incidentId: true },
      });
      where.OR = [
        { requesterId: user.id },
        { assigneeId: user.id },
        { id: { in: watched.map((w) => w.incidentId) } },
      ];
    }

    if (query.status) {
      const statuses = String(query.status).split(',').map((s) => s.trim()).filter(Boolean);
      where.status = statuses.length > 1 ? { in: statuses } : statuses[0];
    }
    for (const key of ['priority', 'category', 'subcategory', 'source', 'assigneeId', 'requesterId', 'teamId']) {
      if (query[key]) where[key] = query[key];
    }
    if (query.overdue === 'true') {
      where.dueAt = { lt: new Date() };
      where.status = { notIn: ['RESOLVED', 'CLOSED'] };
    }
    if (query.slaBreached === 'true') where.slaBreached = true;
    if (p.search) {
      where.AND = [
        {
          OR: [
            { title: { contains: p.search } },
            { description: { contains: p.search } },
            { number: { contains: p.search } },
          ],
        },
      ];
    }

    const orderBy: any = {};
    const sortBy = p.sortBy && ['createdAt', 'priority', 'dueAt', 'status', 'updatedAt'].includes(p.sortBy)
      ? p.sortBy
      : 'createdAt';
    orderBy[sortBy] = p.sortOrder;

    const [rows, total] = await Promise.all([
      this.prisma.incident.findMany({ where, skip: p.skip, take: p.take, orderBy }),
      this.prisma.incident.count({ where }),
    ]);

    // Attach comment / attachment counts and user names.
    const ids = rows.map((r) => r.id);
    const [commentGroups, attachmentGroups] = await Promise.all([
      this.prisma.incidentComment.groupBy({ by: ['incidentId'], where: { incidentId: { in: ids } }, _count: { _all: true } }),
      this.prisma.incidentAttachment.groupBy({ by: ['incidentId'], where: { incidentId: { in: ids } }, _count: { _all: true } }),
    ]);
    const commentCount = new Map(commentGroups.map((g) => [g.incidentId, g._count._all]));
    const attachmentCount = new Map(attachmentGroups.map((g) => [g.incidentId, g._count._all]));
    const userIds = [...new Set(rows.flatMap((r) => [r.requesterId, r.assigneeId].filter(Boolean)))] as string[];
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    const data = rows.map((r) => ({
      ...r,
      tags: this.parseTags(r.tags),
      commentCount: commentCount.get(r.id) ?? 0,
      attachmentCount: attachmentCount.get(r.id) ?? 0,
      requester: userMap.get(r.requesterId) ?? { id: r.requesterId },
      assignee: r.assigneeId ? userMap.get(r.assigneeId) ?? { id: r.assigneeId } : null,
    }));

    return { data, meta: buildMeta(total, p.page, p.pageSize) };
  }

  private parseTags(tags: string | null): string[] {
    if (!tags) return [];
    try {
      const v = JSON.parse(tags);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  // ---------------------------------------------------------------------------
  // DETAIL
  // ---------------------------------------------------------------------------
  async detail(id: string, user: AuthUser) {
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.access.assertView(incident, user);

    const staff = this.isStaff(user);
    const [comments, attachments, history, relations, watchers] = await Promise.all([
      this.prisma.incidentComment.findMany({
        where: { incidentId: id, ...(staff ? {} : { visibility: 'PUBLIC' }) },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.incidentAttachment.findMany({ where: { incidentId: id }, orderBy: { createdAt: 'desc' } }),
      staff
        ? this.prisma.incidentHistory.findMany({ where: { incidentId: id }, orderBy: { createdAt: 'asc' } })
        : Promise.resolve([]),
      this.prisma.incidentRelation.findMany({ where: { OR: [{ incidentId: id }, { relatedIncidentId: id }] } }),
      this.prisma.incidentWatcher.findMany({ where: { incidentId: id } }),
    ]);

    const userIds = new Set<string>([
      incident.requesterId,
      ...(incident.assigneeId ? [incident.assigneeId] : []),
      ...comments.map((c) => c.authorId).filter(Boolean) as string[],
      ...history.map((h) => h.actorId).filter(Boolean) as string[],
    ]);
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...userIds] } },
      select: { id: true, firstName: true, lastName: true, email: true, role: true, avatarUrl: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));
    const decorate = (uid: string | null) => (uid ? userMap.get(uid) ?? { id: uid } : null);

    return {
      ...incident,
      tags: this.parseTags(incident.tags),
      requester: decorate(incident.requesterId),
      assignee: decorate(incident.assigneeId),
      comments: comments.map((c) => ({ ...c, author: decorate(c.authorId) })),
      attachments: attachments.map((a) => ({ ...a, uploader: decorate(a.uploaderId) })),
      history: history.map((h) => ({ ...h, actor: decorate(h.actorId) })),
      relations,
      watchers: watchers.map((w) => ({ ...w, user: decorate(w.userId) })),
    };
  }

  // ---------------------------------------------------------------------------
  // UPDATE (field edits; status changes go through transition)
  // ---------------------------------------------------------------------------
  async update(id: string, dto: UpdateIncidentDto, user: AuthUser) {
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.access.assertView(incident, user);

    const staff = this.isStaff(user);
    const data: any = {};
    const changes: { field: string; oldValue: string | null; newValue: string | null }[] = [];

    const editable = staff
      ? ['title', 'description', 'category', 'subcategory', 'impact', 'urgency', 'priority', 'assigneeId', 'teamId', 'relatedAssetId']
      : ['title', 'description', 'category'];

    for (const field of editable) {
      const incoming = (dto as any)[field];
      if (incoming === undefined) continue;
      if ((incident as any)[field] !== incoming) {
        changes.push({ field, oldValue: String((incident as any)[field] ?? ''), newValue: String(incoming ?? '') });
        data[field] = incoming;
      }
    }
    if (dto.tags !== undefined) {
      const tags = this.normalizeTags(dto.tags);
      data.tags = tags;
      changes.push({ field: 'tags', oldValue: incident.tags, newValue: tags });
    }

    // Recompute priority / SLA if impact or urgency changed and priority not explicit.
    if ((dto.impact || dto.urgency) && !dto.priority) {
      const impact = dto.impact ?? (incident.impact as any);
      const urgency = dto.urgency ?? (incident.urgency as any);
      data.priority = computePriority(impact, urgency);
    }

    if (Object.keys(data).length) {
      await this.prisma.incident.update({ where: { id }, data });
      await this.prisma.incidentHistory.createMany({
        data: changes.map((c) => ({ incidentId: id, actorId: user.id, action: 'UPDATED', ...c })),
      });
      if (data.assigneeId && data.assigneeId !== incident.assigneeId) {
        await this.notifications.create({
          userId: data.assigneeId, type: 'ASSIGNMENT',
          title: `Incident assigned: ${incident.number}`, body: incident.title, link: `/incidents/${id}`,
        });
      }
      await this.outbox.record({
        aggregateType: 'incident', aggregateId: id, eventType: 'incident.updated',
        payload: { id, changes: changes.map((c) => c.field) }, tenantId: user.tenantId,
      });
      await this.workflow.run('INCIDENT', 'UPDATE', { ...incident, ...data }, user);
    }
    return this.detail(id, user);
  }

  // ---------------------------------------------------------------------------
  // STATE TRANSITION
  // ---------------------------------------------------------------------------
  async transition(id: string, dto: TransitionIncidentDto, user: AuthUser) {
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.access.assertView(incident, user);
    if (!this.isStaff(user)) throw new ForbiddenException('Only support staff can change status');

    const current = incident.status as IncidentStatus;
    const target = dto.status;
    const allowed = INCIDENT_TRANSITIONS[current] ?? [];
    if (target !== current && !allowed.includes(target)) {
      throw new BadRequestException(`Cannot move from ${current} to ${target}. Allowed: ${allowed.join(', ') || 'none'}`);
    }

    const now = new Date();
    const data: any = { status: target };
    if (target === 'IN_PROGRESS' && !incident.firstRespondedAt) data.firstRespondedAt = now;
    if (target === 'RESOLVED') {
      data.resolvedAt = now;
      data.resolutionSummary = dto.resolutionSummary ?? incident.resolutionSummary;
      data.resolutionCode = dto.resolutionCode ?? incident.resolutionCode;
    }
    if (target === 'CLOSED') data.closedAt = now;
    if (target === 'REOPENED') {
      data.reopenedAt = now;
      data.resolvedAt = null;
      data.closedAt = null;
    }

    await this.prisma.incident.update({ where: { id }, data });
    await this.prisma.incidentHistory.create({
      data: {
        incidentId: id, actorId: user.id, action: 'STATUS_CHANGED',
        field: 'status', oldValue: current, newValue: target,
      },
    });
    if (dto.note) {
      await this.prisma.incidentComment.create({
        data: { incidentId: id, authorId: user.id, body: dto.note, visibility: 'PUBLIC' },
      });
    }
    if (target === 'RESOLVED' && incident.requesterId !== user.id) {
      await this.notifications.create({
        userId: incident.requesterId, type: 'STATUS',
        title: `Your incident ${incident.number} was resolved`,
        body: dto.resolutionSummary ?? incident.title, link: `/incidents/${id}`,
      });
    }
    await this.outbox.record({
      aggregateType: 'incident', aggregateId: id, eventType: `incident.${target.toLowerCase()}`,
      payload: { id, number: incident.number, from: current, to: target }, tenantId: user.tenantId,
    });
    await this.audit.log({ action: 'TRANSITION', resourceType: 'Incident', resourceId: id, user, metadata: { from: current, to: target } });
    await this.workflow.run('INCIDENT', 'TRANSITION', { ...incident, status: target }, user);

    return this.detail(id, user);
  }

  // ---------------------------------------------------------------------------
  // COMMENTS
  // ---------------------------------------------------------------------------
  async addComment(id: string, dto: CreateCommentDto, user: AuthUser) {
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.access.assertView(incident, user);

    const visibility = dto.visibility ?? 'PUBLIC';
    if (visibility === 'INTERNAL' && !this.isStaff(user)) {
      throw new ForbiddenException('Only staff can add internal notes');
    }

    const comment = await this.prisma.incidentComment.create({
      data: { incidentId: id, authorId: user.id, body: dto.body, visibility },
    });

    if (this.isStaff(user) && !incident.firstRespondedAt) {
      await this.prisma.incident.update({ where: { id }, data: { firstRespondedAt: new Date() } });
    }

    // Notify the relevant other party for public comments.
    if (visibility === 'PUBLIC') {
      const recipientId = user.id === incident.requesterId ? incident.assigneeId : incident.requesterId;
      if (recipientId) {
        await this.notifications.create({
          userId: recipientId, type: 'COMMENT',
          title: `New comment on ${incident.number}`, body: dto.body.slice(0, 140), link: `/incidents/${id}`,
        });
      }
    }

    await this.outbox.record({
      aggregateType: 'incident', aggregateId: id, eventType: 'incident.commented',
      payload: { incidentId: id, commentId: comment.id, visibility }, tenantId: user.tenantId,
    });
    return comment;
  }

  // ---------------------------------------------------------------------------
  // WATCHERS
  // ---------------------------------------------------------------------------
  async watch(id: string, user: AuthUser) {
    await this.access.assertView(await this.prisma.incident.findFirstOrThrow({ where: { id } }), user);
    await this.prisma.incidentWatcher.upsert({
      where: { incidentId_userId: { incidentId: id, userId: user.id } },
      create: { incidentId: id, userId: user.id },
      update: {},
    });
    return { watching: true };
  }

  async unwatch(id: string, user: AuthUser) {
    await this.prisma.incidentWatcher.deleteMany({ where: { incidentId: id, userId: user.id } });
    return { watching: false };
  }

  // ---------------------------------------------------------------------------
  // ATTACHMENTS
  // ---------------------------------------------------------------------------
  async addAttachment(id: string, file: Express.Multer.File, user: AuthUser) {
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.access.assertView(incident, user);
    const attachment = await this.prisma.incidentAttachment.create({
      data: {
        incidentId: id,
        uploaderId: user.id,
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path,
        scanStatus: 'SKIPPED',
      },
    });
    await this.audit.log({ action: 'CREATE', resourceType: 'IncidentAttachment', resourceId: attachment.id, user });
    return attachment;
  }

  async getAttachment(attachmentId: string, user: AuthUser) {
    const attachment = await this.prisma.incidentAttachment.findUnique({ where: { id: attachmentId } });
    if (!attachment) throw new NotFoundException('Attachment not found');
    const incident = await this.prisma.incident.findUnique({ where: { id: attachment.incidentId } });
    if (incident) await this.access.assertView(incident, user);
    return attachment;
  }

  // ---------------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------------
  async remove(id: string, user: AuthUser) {
    if (!this.isStaff(user)) throw new ForbiddenException('Only staff can delete incidents');
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.prisma.incident.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit.log({ action: 'DELETE', resourceType: 'Incident', resourceId: id, user });
    return { success: true };
  }
}
