import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { STAFF_ROLES } from '@resolveiq/shared';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { AuthUser } from '../common/auth-user';

type Decision = 'APPROVED' | 'REJECTED';

/**
 * Service-request fulfilment lifecycle and polymorphic approvals
 * (REQUEST / CHANGE). Generic CRUD lives in ResourcesService; this service
 * owns the state transitions, approval records and notifications.
 */
@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly notifications: NotificationsService,
  ) {}

  private isStaff(user: AuthUser): boolean {
    return STAFF_ROLES.includes(user.role as (typeof STAFF_ROLES)[number]);
  }

  private parseJson(value: string | null | undefined): unknown {
    if (!value) return null;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  private async loadRequest(id: string, user: AuthUser) {
    const request = await this.prisma.serviceRequest.findFirst({ where: { id, deletedAt: null } });
    if (!request) throw new NotFoundException('Service request not found');
    if (!this.isStaff(user) && request.requesterId !== user.id && request.assigneeId !== user.id) {
      throw new ForbiddenException('You do not have access to this request');
    }
    return request;
  }

  async detail(id: string, user: AuthUser) {
    const request = await this.loadRequest(id, user);
    const staff = this.isStaff(user);
    const [comments, approvals] = await Promise.all([
      this.prisma.requestComment.findMany({
        where: { requestId: id, ...(staff ? {} : { visibility: 'PUBLIC' }) },
        orderBy: { createdAt: 'asc' },
      }),
      staff
        ? this.prisma.approval.findMany({ where: { targetType: 'REQUEST', targetId: id }, orderBy: { createdAt: 'asc' } })
        : Promise.resolve([]),
    ]);
    return { ...request, formData: this.parseJson(request.formData), comments, approvals };
  }

  async submit(id: string, user: AuthUser) {
    const request = await this.loadRequest(id, user);
    if (!['DRAFT', 'SUBMITTED'].includes(request.status)) {
      throw new BadRequestException(`Request is already ${request.status}`);
    }

    const service = request.serviceId
      ? await this.prisma.service.findUnique({ where: { id: request.serviceId } })
      : null;
    const requiresApproval = Boolean((service as any)?.requiresApproval);

    const updated = await this.prisma.serviceRequest.update({
      where: { id },
      data: requiresApproval
        ? { status: 'PENDING_APPROVAL', approvalStatus: 'PENDING' }
        : { status: 'SUBMITTED' },
    });

    if (requiresApproval) {
      const existing = await this.prisma.approval.findFirst({
        where: { targetType: 'REQUEST', targetId: id, status: 'PENDING' },
      });
      if (!existing) {
        await this.prisma.approval.create({
          data: { tenantId: request.tenantId, targetType: 'REQUEST', targetId: id, step: 1, status: 'PENDING' },
        });
      }
      const approvers = await this.prisma.user.findMany({
        where: { role: { in: ['TEAM_LEAD', 'MANAGER', 'ADMIN'] }, status: 'ACTIVE', deletedAt: null },
        select: { id: true },
      });
      await Promise.all(
        approvers.map((a) =>
          this.notifications.create({
            userId: a.id,
            type: 'APPROVAL',
            title: `Approval needed: ${request.title ?? request.number}`,
            body: `Request ${request.number ?? id} is waiting for approval.`,
            link: '/requests',
            tenantId: request.tenantId,
          }),
        ),
      );
    }

    await this.audit.log({ action: 'SUBMIT', resourceType: 'ServiceRequest', resourceId: id, user });
    await this.outbox.record({
      aggregateType: 'serviceRequest', aggregateId: id, eventType: 'request.submitted',
      payload: { id, number: request.number, requiresApproval }, tenantId: request.tenantId,
    });
    return this.detail(id, user);
  }

  async decideRequest(id: string, decision: Decision, comment: string | undefined, user: AuthUser) {
    const request = await this.loadRequest(id, user);
    const status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';

    const approval = await this.prisma.approval.findFirst({
      where: { targetType: 'REQUEST', targetId: id },
      orderBy: { createdAt: 'desc' },
    });
    if (approval) {
      await this.prisma.approval.update({
        where: { id: approval.id },
        data: { status, comment: comment ?? null, approverId: user.id, decidedAt: new Date() },
      });
    } else {
      await this.prisma.approval.create({
        data: {
          tenantId: request.tenantId, targetType: 'REQUEST', targetId: id, step: 1,
          status, comment: comment ?? null, approverId: user.id, decidedAt: new Date(),
        },
      });
    }

    await this.prisma.serviceRequest.update({
      where: { id },
      data: {
        approvalStatus: status,
        approvedById: user.id,
        approvedAt: new Date(),
        approvalComment: comment ?? null,
        status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
      },
    });

    await this.notifications.create({
      userId: request.requesterId,
      type: 'APPROVAL',
      title: `Your request was ${status.toLowerCase()}`,
      body: `${request.title ?? request.number}${comment ? ` — ${comment}` : ''}`,
      link: '/requests',
      tenantId: request.tenantId,
    });
    await this.audit.log({ action: `REQUEST_${status}`, resourceType: 'ServiceRequest', resourceId: id, user, metadata: { comment } });
    await this.outbox.record({
      aggregateType: 'serviceRequest', aggregateId: id, eventType: `request.${status.toLowerCase()}`,
      payload: { id, status }, tenantId: request.tenantId,
    });
    return this.detail(id, user);
  }

  async fulfill(id: string, notes: string | undefined, user: AuthUser) {
    const request = await this.loadRequest(id, user);
    const updated = await this.prisma.serviceRequest.update({
      where: { id },
      data: {
        status: 'FULFILLED',
        fulfillmentNotes: notes ?? request.fulfillmentNotes,
        fulfilledAt: new Date(),
      },
    });
    await this.notifications.create({
      userId: request.requesterId,
      type: 'FULFILMENT',
      title: `Request fulfilled: ${request.title ?? request.number}`,
      body: notes ?? 'Your service request has been completed.',
      link: '/requests',
      tenantId: request.tenantId,
    });
    await this.audit.log({ action: 'FULFILL', resourceType: 'ServiceRequest', resourceId: id, user });
    await this.outbox.record({
      aggregateType: 'serviceRequest', aggregateId: id, eventType: 'request.fulfilled',
      payload: { id }, tenantId: request.tenantId,
    });
    return updated;
  }

  async addComment(id: string, body: string, visibility: 'PUBLIC' | 'INTERNAL' | undefined, user: AuthUser) {
    const request = await this.loadRequest(id, user);
    const effectiveVisibility = visibility === 'INTERNAL' && this.isStaff(user) ? 'INTERNAL' : 'PUBLIC';
    const comment = await this.prisma.requestComment.create({
      data: { requestId: id, authorId: user.id, body, visibility: effectiveVisibility },
    });

    if (effectiveVisibility === 'PUBLIC') {
      const recipientId = user.id === request.requesterId ? request.assigneeId : request.requesterId;
      if (recipientId) {
        await this.notifications.create({
          userId: recipientId,
          type: 'COMMENT',
          title: `New comment on ${request.number ?? 'request'}`,
          body: body.slice(0, 140),
          link: '/requests',
          tenantId: request.tenantId,
        });
      }
    }
    return comment;
  }

  /** Decide a polymorphic approval row (used for both requests and changes). */
  async decideApproval(approvalId: string, decision: Decision, comment: string | undefined, user: AuthUser) {
    const approval = await this.prisma.approval.findUnique({ where: { id: approvalId } });
    if (!approval) throw new NotFoundException('Approval not found');
    if (approval.status !== 'PENDING') throw new BadRequestException(`Approval already ${approval.status.toLowerCase()}`);

    const status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    const updated = await this.prisma.approval.update({
      where: { id: approvalId },
      data: { status, comment: comment ?? null, approverId: user.id, decidedAt: new Date() },
    });

    if (approval.targetType === 'REQUEST') {
      await this.prisma.serviceRequest.updateMany({
        where: { id: approval.targetId },
        data: {
          approvalStatus: status, approvedById: user.id, approvedAt: new Date(),
          approvalComment: comment ?? null,
          status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        },
      });
      const request = await this.prisma.serviceRequest.findUnique({ where: { id: approval.targetId } });
      if (request) {
        await this.notifications.create({
          userId: request.requesterId, type: 'APPROVAL',
          title: `Your request was ${status.toLowerCase()}`,
          body: comment ?? request.title ?? '', link: '/requests', tenantId: request.tenantId,
        });
      }
    } else if (approval.targetType === 'CHANGE') {
      await this.prisma.changeRequest.updateMany({
        where: { id: approval.targetId },
        data: { approvalStatus: status, status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED' },
      });
      const change = await this.prisma.changeRequest.findUnique({ where: { id: approval.targetId } });
      if (change?.requesterId) {
        await this.notifications.create({
          userId: change.requesterId, type: 'APPROVAL',
          title: `Change ${change.number ?? ''} ${status.toLowerCase()}`,
          body: comment ?? change.title, link: '/changes', tenantId: change.tenantId,
        });
      }
    }

    await this.audit.log({
      action: `APPROVAL_${status}`, resourceType: approval.targetType === 'CHANGE' ? 'ChangeRequest' : 'ServiceRequest',
      resourceId: approval.targetId, user, metadata: { approvalId, comment },
    });
    await this.outbox.record({
      aggregateType: 'approval', aggregateId: approval.id, eventType: `approval.${status.toLowerCase()}`,
      payload: { targetType: approval.targetType, targetId: approval.targetId, status },
      tenantId: approval.tenantId,
    });
    return updated;
  }
}
