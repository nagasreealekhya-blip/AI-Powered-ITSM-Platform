/**
 * IncidentsService — core incident management business logic.
 * Handles ticket lifecycle, SLA clock, AI triage integration, audit trail.
 */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Ticket } from './entities/ticket.entity';
import { TicketRepository } from './repositories/ticket.repository';
import { TicketPriority } from './entities/ticket-priority.entity';
import { TicketCategory } from './entities/ticket-category.entity';
import { TicketComment } from './entities/ticket-comment.entity';
import { TicketAttachment } from './entities/ticket-attachment.entity';
import { TicketAudit } from './entities/ticket-audit.entity';
import { TICKET_STATUS_TRANSITIONS } from './enums/ticket-status.enum';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';
import { TicketStatus } from './enums/ticket-status.enum';
import { ListIncidentsDto } from './dto/list-incidents.dto';
import { AddCommentDto } from './dto/add-comment.dto';
import { IncidentResponseDto } from './dto/incident-response.dto';
import { PaginatedIncidentResponseDto } from './dto/paginated-incident-response.dto';
import { AiClientService, AITriageResult } from '../ai-client/ai-client.service';
import { User } from '../auth/entities/user.entity';
import { EventService } from '../events/event.service';
import { OutboxService } from '../events/services/outbox.service';
import { AttachmentsService } from '../attachments/attachments.service';
import { hasPermission, hasRole } from '../../common/utils/user-context';

interface TicketFieldChange {
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

@Injectable()
export class IncidentsService {
  private readonly logger = new Logger(IncidentsService.name);

  constructor(
    @InjectRepository(Ticket)
    private readonly ticketRepo: TicketRepository,
    @InjectRepository(TicketPriority)
    private readonly priorityRepo: Repository<TicketPriority>,
    @InjectRepository(TicketCategory)
    private readonly categoryRepo: Repository<TicketCategory>,
    @InjectRepository(TicketComment)
    private readonly commentRepo: Repository<TicketComment>,
    @InjectRepository(TicketAttachment)
    private readonly attachmentRepo: Repository<TicketAttachment>,
    @InjectRepository(TicketAudit)
    private readonly auditRepo: Repository<TicketAudit>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly aiClient: AiClientService,
    private readonly dataSource: DataSource,
    private readonly eventService: EventService,
    private readonly outboxService: OutboxService,
    private readonly attachmentsService: AttachmentsService
  ) {}

  // ------------------------------------------------------------------
  // Create Ticket
  // ------------------------------------------------------------------
  async create(dto: CreateIncidentDto, requester: User): Promise<IncidentResponseDto> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Resolve priority (default P3 if not specified)
      let priority = null;
      if (dto.priorityId) {
        priority = await this.priorityRepo.findOne({
          where: { id: dto.priorityId, tenantId: requester.tenantId },
        });
      }
      if (!priority) {
        priority = await this.priorityRepo.findOne({
          where: { name: 'P3 - Medium', tenantId: requester.tenantId },
        });
      }

      // Resolve category
      let category = null;
      if (dto.categoryId) {
        category = await this.categoryRepo.findOne({
          where: { id: dto.categoryId, tenantId: requester.tenantId },
        });
      }

      // Generate ticket number
      const ticketNumber = await this.ticketRepo.generateTicketNumber(requester.tenantId);

      // Calculate SLA due date
      const slaDueAt = this.calculateSlaDueDate(priority);

      // Create ticket
      const ticket = this.ticketRepo.create({
        tenantId: requester.tenantId,
        ticketNumber,
        title: dto.title,
        description: dto.description,
        requesterId: requester.id,
        categoryId: category?.id ?? null,
        priorityId: priority?.id ?? null,
        status: TicketStatus.NEW,
        source: dto.source ?? 'portal',
        slaDueAt,
        aiConfidence: {},
        aiRequiresConfirmation: true,
      } as any);

      const savedTicket = (await queryRunner.manager.save(ticket)) as unknown as Ticket;

      // Audit: ticket created
      await this.auditChange(
        queryRunner,
        savedTicket.id,
        'status',
        null,
        TicketStatus.NEW,
        requester.id
      );

      // Save ticket created event to outbox (same transaction as ticket)
      await this.outboxService.saveEventInTransaction(queryRunner, {
        aggregateType: 'Ticket',
        aggregateId: savedTicket.id,
        eventType: 'ticket.created',
        payload: {
          ticketId: savedTicket.id,
          ticketNumber: savedTicket.ticketNumber,
          title: savedTicket.title,
          description: savedTicket.description ?? '',
          requesterId: savedTicket.requesterId,
          requesterEmail: savedTicket.requester?.email ?? '',
          categoryId: savedTicket.categoryId ?? null,
          priorityId: savedTicket.priorityId ?? null,
          tenantId: savedTicket.tenantId,
          slaDueAt: savedTicket.slaDueAt?.toISOString() ?? '',
          createdAt: savedTicket.createdAt.toISOString(),
          source: savedTicket.source,
        },
        tenantId: savedTicket.tenantId,
      });

      await queryRunner.commitTransaction();

      await queryRunner.commitTransaction();

      // Trigger AI triage asynchronously (fire and forget, outside transaction)
      this.aiClient
        .triage(savedTicket.id, dto.title, dto.description, requester.tenantId)
        .then((result: AITriageResult) => {
          this.applyAiSuggestions(savedTicket.id, requester.tenantId, result).catch((err) =>
            this.logger.error(`AI triage apply failed: ${err.message}`)
          );
        })
        .catch((err) => {
          this.logger.warn(`AI triage call failed: ${err.message}`);
        });

      this.logger.log(`Ticket created: ${savedTicket.ticketNumber} by ${requester.email}`);
      return this.mapToResponse(savedTicket);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // List Tickets
  // ------------------------------------------------------------------
  async list(dto: ListIncidentsDto, user: User): Promise<PaginatedIncidentResponseDto> {
    // RBAC: requester only sees their own tickets unless they have global read
    const isRequester = hasRole(user as any, 'requester');
    const hasGlobalRead = hasPermission(user as any, 'tickets', 'read');

    let assigneeFilter: string | undefined;
    if (isRequester && !hasGlobalRead) {
      assigneeFilter = user.id; // requester sees own tickets only
    }

    const result = await this.ticketRepo.findByTenant(user.tenantId, {
      page: dto.page,
      limit: dto.limit,
      status: dto.status,
      assigneeId: assigneeFilter ?? dto.assigneeId,
      categoryId: dto.categoryId,
      priorityId: dto.priorityId,
      search: dto.search,
      sortBy: dto.sortBy,
      sortOrder: dto.sortOrder,
    });

    // Enrich with AI suggestion flags
    const data = result.data.map((ticket) => this.mapToResponse(ticket));

    return {
      data,
      meta: result.meta,
    };
  }

  // ------------------------------------------------------------------
  // Get Ticket by ID
  // ------------------------------------------------------------------
  async findOne(id: string, user: User): Promise<IncidentResponseDto> {
    const ticket = await this.ticketRepo.findOne({
      where: { id, tenantId: user.tenantId },
      relations: [
        'priority',
        'category',
        'assignee',
        'requester',
        'comments',
        'attachments',
        'audit',
      ],
    });

    if (!ticket || ticket.tenantId !== user.tenantId) {
      throw new NotFoundException('Ticket not found');
    }

    // RBAC: requester can only view their own tickets unless global read
    const isRequester = hasRole(user as any, 'requester');
    const hasGlobalRead = hasPermission(user as any, 'tickets', 'read');
    if (isRequester && !hasGlobalRead && ticket.requesterId !== user.id) {
      throw new ForbiddenException('You can only view your own tickets');
    }

    return this.mapToResponse(ticket);
  }

  // ------------------------------------------------------------------
  // Update Ticket
  // ------------------------------------------------------------------
  async update(id: string, dto: UpdateIncidentDto, user: User): Promise<IncidentResponseDto> {
    const ticket = await this.ticketRepo.findOne({
      where: { id, tenantId: user.tenantId },
    });

    if (!ticket || ticket.tenantId !== user.tenantId) {
      throw new NotFoundException('Ticket not found');
    }

    // RBAC: technicians can only update assigned tickets; requesters cannot update
    const isRequester = hasRole(user as any, 'requester');
    if (isRequester) {
      throw new ForbiddenException('Requesters cannot update tickets');
    }

    const isAssignee = ticket.assigneeId === user.id;
    const canUpdateAll = hasPermission(user as any, 'tickets', 'update');
    if (!canUpdateAll && !isAssignee) {
      throw new ForbiddenException('You can only update tickets assigned to you');
    }

    const changes: TicketFieldChange[] = [];

    // Track status changes
    if (dto.status && dto.status !== ticket.status) {
      this.validateStatusTransition(ticket.status, dto.status);
      changes.push({
        field: 'status',
        oldValue: ticket.status,
        newValue: dto.status,
      });
    }

    // Track assignee changes
    if (dto.assigneeId && dto.assigneeId !== ticket.assigneeId) {
      changes.push({
        field: 'assigneeId',
        oldValue: ticket.assigneeId,
        newValue: dto.assigneeId,
      });
    }

    // Track category changes
    if (dto.categoryId && dto.categoryId !== ticket.categoryId) {
      changes.push({
        field: 'categoryId',
        oldValue: ticket.categoryId,
        newValue: dto.categoryId,
      });
    }

    // Track priority changes
    if (dto.priorityId && dto.priorityId !== ticket.priorityId) {
      changes.push({
        field: 'priorityId',
        oldValue: ticket.priorityId,
        newValue: dto.priorityId,
      });
    }

    // Cross-entity FK validation: referenced records must belong to the same tenant.
    if (dto.assigneeId) {
      const assignee = await this.userRepo.findOne({
        where: { id: dto.assigneeId, tenantId: ticket.tenantId },
      });
      if (!assignee) {
        throw new BadRequestException('Assignee not found for this tenant');
      }
    }
    if (dto.categoryId) {
      const category = await this.categoryRepo.findOne({
        where: { id: dto.categoryId, tenantId: ticket.tenantId },
      });
      if (!category) {
        throw new BadRequestException('Category not found for this tenant');
      }
    }
    if (dto.priorityId) {
      const priority = await this.priorityRepo.findOne({
        where: { id: dto.priorityId, tenantId: ticket.tenantId },
      });
      if (!priority) {
        throw new BadRequestException('Priority not found for this tenant');
      }
    }

    // Apply updates
    const updateData: Record<string, unknown> = {};
    if (dto.status) {
      updateData.status = dto.status;
      if (dto.status === TicketStatus.RESOLVED) {
        updateData.resolvedAt = new Date();
      }
      if (dto.status === TicketStatus.CLOSED) {
        updateData.closedAt = new Date();
      }
      if (dto.status === TicketStatus.REOPENED) {
        updateData.resolvedAt = null;
        updateData.closedAt = null;
        updateData.slaBreachedAt = null;
      }
    }
    if (dto.assigneeId) updateData.assigneeId = dto.assigneeId;
    if (dto.categoryId) updateData.categoryId = dto.categoryId;
    if (dto.priorityId) {
      updateData.priorityId = dto.priorityId;
      // Recalculate SLA due date on priority change
      const priority = await this.priorityRepo.findOne({
        where: { id: dto.priorityId, tenantId: ticket.tenantId },
      });
      if (priority) {
        updateData.slaDueAt = this.calculateSlaDueDate(priority, ticket.createdAt);
      }
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(Ticket, { id, tenantId: ticket.tenantId }, updateData);

      // Audit each change
      for (const change of changes) {
        await this.auditChange(
          queryRunner,
          id,
          change.field,
          change.oldValue,
          change.newValue,
          user.id,
          dto.reason
        );
      }

      await queryRunner.commitTransaction();

      const updated = await this.ticketRepo.findOne({
        where: { id, tenantId: ticket.tenantId },
        relations: ['priority', 'category', 'assignee', 'requester'],
      });

      if (!updated) {
        throw new NotFoundException('Ticket not found');
      }

      return this.mapToResponse(updated);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // Add Comment
  // ------------------------------------------------------------------
  async addComment(ticketId: string, dto: AddCommentDto, author: User): Promise<TicketComment> {
    const ticket = await this.ticketRepo.findOne({
      where: { id: ticketId, tenantId: author.tenantId },
    });
    if (!ticket || ticket.tenantId !== author.tenantId) {
      throw new NotFoundException('Ticket not found');
    }

    // Requesters cannot add internal notes
    if (dto.isInternal && hasRole(author as any, 'requester')) {
      throw new ForbiddenException('Requesters cannot add internal notes');
    }

    const comment = this.commentRepo.create({
      ticketId,
      authorId: author.id,
      body: dto.body,
      isInternal: dto.isInternal ?? false,
    });

    const saved = await this.commentRepo.save(comment);

    // SLA: customer reply pauses SLA clock
    if (!dto.isInternal && ticket.status === TicketStatus.PENDING_USER) {
      await this.ticketRepo.update(
        { id: ticketId, tenantId: author.tenantId },
        {
          status: TicketStatus.IN_PROGRESS,
          slaPausedAt: undefined,
        }
      );
    }

    return saved;
  }

  // ------------------------------------------------------------------
  // Upload Attachment — streams file to MinIO + saves metadata
  // ------------------------------------------------------------------
  async uploadAttachment(
    ticketId: string,
    file: Express.Multer.File,
    uploader: User
  ): Promise<TicketAttachment> {
    const ticket = await this.ticketRepo.findOne({
      where: { id: ticketId, tenantId: uploader.tenantId },
    });
    if (!ticket || ticket.tenantId !== uploader.tenantId) {
      throw new NotFoundException('Ticket not found');
    }

    // Max 25MB
    const maxSize = 25 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new BadRequestException('File exceeds 25MB limit');
    }

    // Stream file to MinIO
    const storagePath = `attachments/${ticketId}/${file.filename}`;
    const uploadResult = await this.attachmentsService.uploadFile(
      require('fs').createReadStream(file.path),
      file.size,
      storagePath,
      file.mimetype
    );

    // Virus scan
    const { status: virusStatus } = await this.attachmentsService.scanForViruses(
      storagePath
    );

    const attachment = this.attachmentRepo.create({
      ticketId,
      uploaderId: uploader.id,
      filename: uploadResult.filename,
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storagePath: uploadResult.storagePath,
      virusScanStatus: virusStatus,
    });

    const saved = await this.attachmentRepo.save(attachment);

    this.logger.log(`Attachment uploaded: ${saved.originalFilename} to ticket ${ticketId}`);

    return saved;
  }

  // ------------------------------------------------------------------
  // Apply AI Suggestions (called after AI triage completes)
  // ------------------------------------------------------------------
  private async applyAiSuggestions(
    ticketId: string,
    tenantId: string,
    result: AITriageResult
  ): Promise<void> {
    const updates: Record<string, unknown> = {
      aiConfidence: result.suggestions.confidence,
      aiRequiresConfirmation: result.requiresConfirmation,
    };

    // Only auto-apply if confidence is above threshold and not fallback
    if (!result.fallback && !result.requiresConfirmation) {
      if (result.suggestions.categoryId) updates.categoryId = result.suggestions.categoryId;
      if (result.suggestions.priorityId) updates.priorityId = result.suggestions.priorityId;
      if (result.suggestions.assigneeId) updates.assigneeId = result.suggestions.assigneeId;
    }

    await this.ticketRepo.update({ id: ticketId, tenantId }, updates);
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private calculateSlaDueDate(priority: TicketPriority | null, fromDate: Date = new Date()): Date {
    if (!priority) return fromDate;
    return new Date(fromDate.getTime() + priority.slaResolutionMinutes * 60 * 1000);
  }

  private validateStatusTransition(from: TicketStatus, to: TicketStatus): void {
    const allowed = (TICKET_STATUS_TRANSITIONS as Record<string, TicketStatus[]>)[from];
    if (!allowed || !allowed.includes(to)) {
      throw new BadRequestException(`Invalid status transition from ${from} to ${to}`);
    }
  }

  private async auditChange(
    queryRunner: any,
    ticketId: string,
    field: string,
    oldValue: unknown,
    newValue: unknown,
    changedBy: string,
    reason?: string
  ): Promise<void> {
    await queryRunner.manager.save(TicketAudit, {
      ticketId,
      changedBy,
      changedAt: new Date(),
      field,
      oldValue: oldValue !== null ? oldValue : null,
      newValue,
      reason,
    });
  }

  // ------------------------------------------------------------------
  // List Categories (for dropdowns)
  // ------------------------------------------------------------------
  async getCategories(tenantId: string): Promise<TicketCategory[]> {
    return this.categoryRepo.find({
      where: { tenantId, isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  // ------------------------------------------------------------------
  // List Priorities (for dropdowns)
  // ------------------------------------------------------------------
  async getPriorities(tenantId: string): Promise<TicketPriority[]> {
    return this.priorityRepo.find({
      where: { tenantId, isActive: true },
      order: { level: 'ASC' },
    });
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------

  private mapToResponse(ticket: Ticket): IncidentResponseDto {
    return {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      title: ticket.title,
      description: ticket.description ?? '',
      status: ticket.status,
      priority: ticket.priority
        ? { id: ticket.priority.id, name: ticket.priority.name, level: ticket.priority.level }
        : { id: null, name: null, level: null },
      category: ticket.category
        ? { id: ticket.category.id, name: ticket.category.name }
        : { id: null, name: null },
      requester: {
        id: ticket.requester?.id ?? '',
        name: ticket.requester?.fullName ?? 'Unknown',
      },
      assignee: ticket.assignee ? { id: ticket.assignee.id, name: ticket.assignee.fullName } : null,
      aiSuggestions: ticket.aiConfidence,
      aiRequiresConfirmation: ticket.aiRequiresConfirmation,
      slaDueAt: ticket.slaDueAt?.toISOString() ?? '',
      slaBreached: ticket.isSlaBreached,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
    };
  }
}
