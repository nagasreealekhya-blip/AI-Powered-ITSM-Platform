/**
 * ChangeService — change management business logic.
 * Handles change request lifecycle, approval workflow, CAB, rollback plans,
 * change calendar, and post-implementation review.
 */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity';
import { ChangeApproval } from '../entities/change-approval.entity';
import { ChangeRequestRepository } from '../repositories/change-request.repository';
import { Ticket } from '../incidents/entities/ticket.entity';
import { User } from '../auth/entities/user.entity';
import { CreateChangeRequestDto } from '../dto/create-change-request.dto';
import { UpdateChangeRequestDto } from '../dto/update-change-request.dto';
import { ChangeRequestResponseDto } from '../dto/change-request-response.dto';
import { ApproveChangeDto } from '../dto/approve-change.dto';
import { PostImplementationReviewDto } from '../dto/post-implementation-review.dto';
import { ListChangeRequestsDto } from '../dto/list-change-requests.dto';
import { ChangeStatus } from '../enums/change-status.enum';
import { ChangeType } from '../enums/change-type.enum';
import { CHANGE_STATUS_TRANSITIONS } from '../enums/change-status.enum';

interface ApprovalResult {
  decision: string;
  approver: Record<string, unknown>;
  comments?: string;
  decidedAt?: string;
}

@Injectable()
export class ChangeService {
  private readonly logger = new Logger(ChangeService.name);

  constructor(
    @InjectRepository(ChangeRequest)
    private readonly changeRepo: ChangeRequestRepository,
    @InjectRepository(ChangeApproval)
    private readonly approvalRepo: Repository<ChangeApproval>,
    @InjectRepository(Ticket)
    private readonly ticketRepo: Repository<Ticket>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  // ------------------------------------------------------------------
  // Create Change Request
  // ------------------------------------------------------------------
  async create(
    dto: CreateChangeRequestDto,
    requestedBy: User,
  ): Promise<ChangeRequestResponseDto> {
    // Validate planned dates
    const start = new Date(dto.plannedStart);
    const end = new Date(dto.plannedEnd);
    if (end <= start) {
      throw new BadRequestException('Planned end must be after planned start');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const changeNumber = await this.changeRepo.generateChangeNumber(
        requestedBy.tenantId,
      );

      const change = this.changeRepo.create({
        tenantId: requestedBy.tenantId,
        changeNumber,
        title: dto.title,
        description: dto.description,
        type: dto.type,
        risk: dto.risk,
        impact: dto.impact,
        rollbackPlan: dto.rollbackPlan,
        plannedStart: start,
        plannedEnd: end,
        status: ChangeStatus.DRAFT,
        requestedById: requestedBy.id,
        cabApproved: false,
      });

      const saved = await queryRunner.manager.save(change);

      this.logger.log(
        `Change request created: ${saved.changeNumber} by ${requestedBy.email}`,
      );

      await queryRunner.commitTransaction();

      return this.mapToResponse(saved);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // List Change Requests
  // ------------------------------------------------------------------
  async list(
    dto: ListChangeRequestsDto,
    user: User,
  ) {
    return this.changeRepo.findByTenant(user.tenantId, {
      page: dto.page,
      limit: dto.limit,
      status: dto.status,
      type: dto.type,
      changeManagerId: dto.changeManagerId,
      search: dto.search,
      sortBy: dto.sortBy,
      sortOrder: dto.sortOrder,
    });
  }

  // ------------------------------------------------------------------
  // Get Change Request by ID
  // ------------------------------------------------------------------
  async findOne(id: string, user: User): Promise<ChangeRequestResponseDto> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
      relations: [
        'requestedBy',
        'changeManager',
        'approvals',
        'approvals.approver',
      ],
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    // RBAC: all authenticated roles can view changes
    return this.mapToResponse(change);
  }

  // ------------------------------------------------------------------
  // Update Change Request
  // ------------------------------------------------------------------
  async update(
    id: string,
    dto: UpdateChangeRequestDto,
    user: User,
  ): Promise<ChangeRequestResponseDto> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    // RBAC: only requester, change manager, admin, manager can update
    const isRequester = change.requestedById === user.id;
    const isChangeManager = change.changeManagerId === user.id;
    const canManage =
      user.roles?.includes('admin') || user.roles?.includes('manager');

    if (!isRequester && !isChangeManager && !canManage) {
      throw new ForbiddenException(
        'You can only update change requests you requested or manage',
      );
    }

    // Cannot update implemented/closed/failed changes
    if (
      change.status === ChangeStatus.IMPLEMENTED ||
      change.status === ChangeStatus.CLOSED ||
      change.status === ChangeStatus.FAILED
    ) {
      throw new BadRequestException(
        `Cannot update change in ${change.status} status`,
      );
    }

    // Validate status transition
    if (dto.status && dto.status !== change.status) {
      const allowed =
        CHANGE_STATUS_TRANSITIONS[change.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw new BadRequestException(
          `Invalid status transition from ${change.status} to ${dto.status}`,
        );
      }
    }

    // Apply updates
    if (dto.title !== undefined) change.title = dto.title;
    if (dto.description !== undefined) change.description = dto.description;
    if (dto.type !== undefined) change.type = dto.type;
    if (dto.risk !== undefined) change.risk = dto.risk;
    if (dto.impact !== undefined) change.impact = dto.impact;
    if (dto.rollbackPlan !== undefined) change.rollbackPlan = dto.rollbackPlan;
    if (dto.plannedStart !== undefined)
      change.plannedStart = new Date(dto.plannedStart);
    if (dto.plannedEnd !== undefined) change.plannedEnd = new Date(dto.plannedEnd);
    if (dto.status !== undefined) change.status = dto.status;

    const saved = await this.changeRepo.save(change);

    this.logger.log(
      `Change request updated: ${saved.changeNumber} by ${user.email}`,
    );

    return this.mapToResponse(saved);
  }

  // ------------------------------------------------------------------
  // Approve / Reject Change Request
  // ------------------------------------------------------------------
  async approve(
    id: string,
    dto: ApproveChangeDto,
    approver: User,
  ): Promise<{ success: boolean; decision: string }> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
      relations: ['approvals'],
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    // Only submitted changes can be approved/rejected
    if (change.status !== ChangeStatus.SUBMITTED) {
      throw new BadRequestException(
        `Only submitted changes can be approved/rejected (current: ${change.status})`,
      );
    }

    // RBAC: approver must have appropriate role
    const canApprove =
      userHasRole(approver, ['admin', 'manager']) ||
      change.changeManagerId === approver.id;

    if (!canApprove) {
      throw new ForbiddenException('You are not authorized to approve this change');
    }

    // Check if already approved by this user
    const existingApproval = change.approvals?.find(
      (a) => a.approverId === approver.id,
    );
    if (existingApproval) {
      throw new BadRequestException('You have already voted on this change');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Save approval
      const approval = await queryRunner.manager.save(ChangeApproval, {
        changeRequestId: change.id,
        approverId: approver.id,
        decision: dto.decision,
        comments: dto.comments,
        decidedAt: new Date(),
      });

      // Determine if change should be approved/rejected based on votes
      const allApprovals = await this.approvalRepo.find({
        where: { changeRequestId: change.id },
      });

      const approvedCount = allApprovals.filter(
        (a) => a.decision === 'approved',
      ).length;
      const rejectedCount = allApprovals.filter(
        (a) => a.decision === 'rejected',
      ).length;

      // Simple majority: if any rejection, reject; if 2+ approvals, approve
      let newStatus = change.status;
      if (rejectedCount > 0) {
        newStatus = ChangeStatus.REJECTED;
      } else if (approvedCount >= 1) {
        // For normal changes, require at least 1 approval from manager/admin
        // For emergency, can be approved by change manager
        newStatus = ChangeStatus.APPROVED;
        change.cabApproved = true;
        change.cabApprovedAt = new Date();
        change.cabApprovedById = approver.id;
      }

      if (newStatus !== change.status) {
        change.status = newStatus;
        await queryRunner.manager.save(change);
      }

      await queryRunner.commitTransaction();

      this.logger.log(
        `Change ${change.changeNumber} ${dto.decision} by ${approver.email}`,
      );

      return { success: true, decision: dto.decision };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // Assign Change Manager
  // ------------------------------------------------------------------
  async assignChangeManager(
    id: string,
    changeManagerId: string,
    user: User,
  ): Promise<{ success: boolean }> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    // Only admin/manager can assign change manager
    if (
      !user.roles?.includes('admin') &&
      !user.roles?.includes('manager')
    ) {
      throw new ForbiddenException('Only admins and managers can assign change managers');
    }

    // Verify change manager exists
    const manager = await this.userRepo.findOne({
      where: { id: changeManagerId, deletedAt: null },
    });
    if (!manager) {
      throw new NotFoundException('Change manager not found');
    }

    change.changeManagerId = changeManagerId;
    await this.changeRepo.save(change);

    this.logger.log(
      `Change manager assigned to ${change.changeNumber}: ${manager.email}`,
    );

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Implement Change
  // ------------------------------------------------------------------
  async implement(
    id: string,
    user: User,
  ): Promise<{ success: boolean }> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    if (change.status !== ChangeStatus.APPROVED) {
      throw new BadRequestException(
        `Only approved changes can be implemented (current: ${change.status})`,
      );
    }

    // RBAC: change manager or admin
    const isChangeManager = change.changeManagerId === user.id;
    const isAdmin = user.roles?.includes('admin');

    if (!isChangeManager && !isAdmin) {
      throw new ForbiddenException('Only the change manager can implement this change');
    }

    change.status = ChangeStatus.IMPLEMENTED;
    change.actualStart = new Date();
    await this.changeRepo.save(change);

    this.logger.log(`Change ${change.changeNumber} implemented by ${user.email}`);

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Complete Change (mark as closed or failed)
  // ------------------------------------------------------------------
  async complete(
    id: string,
    dto: { status: ChangeStatus; actualEnd?: string },
    user: User,
  ): Promise<{ success: boolean }> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    if (change.status !== ChangeStatus.IMPLEMENTED) {
      throw new BadRequestException(
        `Only implemented changes can be completed (current: ${change.status})`,
      );
    }

    change.status = dto.status;
    if (dto.actualEnd) {
      change.actualEnd = new Date(dto.actualEnd);
    }

    await this.changeRepo.save(change);

    this.logger.log(
      `Change ${change.changeNumber} completed as ${dto.status} by ${user.email}`,
    );

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Post-Implementation Review
  // ------------------------------------------------------------------
  async postImplementationReview(
    id: string,
    dto: PostImplementationReviewDto,
    user: User,
  ): Promise<{ success: boolean }> {
    const change = await this.changeRepo.findOne({
      where: { id, deletedAt: null },
    });

    if (!change) {
      throw new NotFoundException('Change request not found');
    }

    // Only implemented or closed changes can have a review
    if (
      change.status !== ChangeStatus.IMPLEMENTED &&
      change.status !== ChangeStatus.CLOSED &&
      change.status !== ChangeStatus.FAILED
    ) {
      throw new BadRequestException(
        `Change must be implemented or closed before review (current: ${change.status})`,
      );
    }

    change.postImplementationReview = dto.review;
    if (dto.lessonsLearned) {
      change.lessonsLearned = dto.lessonsLearned;
    }

    await this.changeRepo.save(change);

    this.logger.log(
      `Post-implementation review added to ${change.changeNumber} by ${user.email}`,
    );

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Change Calendar
  // ------------------------------------------------------------------
  async getCalendar(
    tenantId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<ChangeRequest[]> {
    return this.changeRepo.getCalendar(tenantId, startDate, endDate);
  }

  // ------------------------------------------------------------------
  // Change Dashboard Stats
  // ------------------------------------------------------------------
  async getDashboardStats(tenantId: string) {
    return this.changeRepo.countByStatus(tenantId);
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private mapToResponse(change: ChangeRequest): ChangeRequestResponseDto {
    return {
      id: change.id,
      changeNumber: change.changeNumber,
      title: change.title,
      description: change.description,
      type: change.type,
      risk: change.risk,
      impact: change.impact,
      rollbackPlan: change.rollbackPlan,
      plannedStart: change.plannedStart.toISOString(),
      plannedEnd: change.plannedEnd.toISOString(),
      actualStart: change.actualStart?.toISOString() ?? null,
      actualEnd: change.actualEnd?.toISOString() ?? null,
      status: change.status,
      requestedBy: {
        id: change.requestedBy?.id ?? '',
        name: change.requestedBy?.fullName ?? 'Unknown',
      },
      changeManager: change.changeManager
        ? { id: change.changeManager.id, name: change.changeManager.fullName }
        : null,
      cabApproved: change.cabApproved,
      cabApprovedAt: change.cabApprovedAt?.toISOString() ?? null,
      postImplementationReview: change.postImplementationReview ?? null,
      lessonsLearned: change.lessonsLearned ?? null,
      approvals: (change.approvals ?? []).map((a) => ({
        id: a.id,
        approver: {
          id: a.approver?.id ?? '',
          name: a.approver?.fullName ?? 'Unknown',
        },
        decision: a.decision,
        comments: a.comments ?? null,
        decidedAt: a.decidedAt?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(),
      })),
      createdAt: change.createdAt.toISOString(),
      updatedAt: change.updatedAt.toISOString(),
    };
  }
}

function userHasRole(user: User, roles: string[]): boolean {
  return roles.some((role) => (user.roles as string[]).includes(role));
}
