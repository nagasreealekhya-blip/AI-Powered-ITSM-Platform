/**
 * SLAService — SLA policy management, breach detection, escalation, and metrics.
 *
 * SLA Clock Rules:
 * - Clock starts at ticket creation
 * - Pauses when ticket status = PENDING_USER
 * - Resumes when user replies (status changes from PENDING_USER)
 * - Breach when now > sla_due_at (accounting for paused time)
 * - Warning at 80% of SLA, escalation at breach + escalation_minutes
 */
import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { SLAPolicy } from '../entities/sla-policy.entity';
import { SLABreach } from '../entities/sla-breach.entity';
import { Escalation } from '../entities/escalation.entity';
import { Ticket } from '../../incidents/entities/ticket.entity';
import { TicketPriority } from '../../incidents/entities/ticket-priority.entity';
import { TicketCategory } from '../../incidents/entities/ticket-category.entity';
import { TicketStatus } from '../../incidents/enums/ticket-status.enum';
import { CreateSLAPolicyDto } from '../dto/create-sla-policy.dto';
import { UpdateSLAPolicyDto } from '../dto/update-sla-policy.dto';
import { SLAPolicyResponseDto } from '../dto/sla-policy-response.dto';
import { SLABreachResponseDto } from '../dto/sla-breach-response.dto';
import { SLAMetricsDto, SLAComplianceByPriorityDto } from '../dto/sla-metrics.dto';

@Injectable()
export class SLAService {
  private readonly logger = new Logger(SLAService.name);

  constructor(
    @InjectRepository(SLAPolicy)
    private readonly policyRepo: Repository<SLAPolicy>,
    @InjectRepository(SLABreach)
    private readonly breachRepo: Repository<SLABreach>,
    @InjectRepository(Escalation)
    private readonly escalationRepo: Repository<Escalation>,
    @InjectRepository(Ticket)
    private readonly ticketRepo: Repository<Ticket>,
    @InjectRepository(TicketPriority)
    private readonly priorityRepo: Repository<TicketPriority>,
    @InjectRepository(TicketCategory)
    private readonly categoryRepo: Repository<TicketCategory>,
    private readonly dataSource: DataSource
  ) {}

  // ------------------------------------------------------------------
  // SLA Policy CRUD
  // ------------------------------------------------------------------
  async createPolicy(dto: CreateSLAPolicyDto, tenantId: string): Promise<SLAPolicyResponseDto> {
    const policy = this.policyRepo.create({
      ...dto,
      tenantId,
    });
    const saved = await this.policyRepo.save(policy);
    this.logger.log(`SLA policy created: ${saved.name} (tenant: ${tenantId})`);
    return this.mapPolicyToResponse(saved);
  }

  async getPolicies(tenantId: string): Promise<SLAPolicyResponseDto[]> {
    const policies = await this.policyRepo.find({
      where: { tenantId },
      order: { name: 'ASC' },
    });
    return policies.map((p) => this.mapPolicyToResponse(p));
  }

  async getPolicy(id: string, tenantId: string): Promise<SLAPolicyResponseDto> {
    const policy = await this.policyRepo.findOne({
      where: { id, tenantId },
    });
    if (!policy) {
      throw new NotFoundException('SLA policy not found');
    }
    return this.mapPolicyToResponse(policy);
  }

  async updatePolicy(
    id: string,
    dto: UpdateSLAPolicyDto,
    tenantId: string
  ): Promise<SLAPolicyResponseDto> {
    const policy = await this.policyRepo.findOne({
      where: { id, tenantId },
    });
    if (!policy) {
      throw new NotFoundException('SLA policy not found');
    }

    Object.assign(policy, dto);
    const saved = await this.policyRepo.save(policy);
    return this.mapPolicyToResponse(saved);
  }

  async deletePolicy(id: string, tenantId: string): Promise<{ success: boolean }> {
    const result = await this.policyRepo.delete({ id, tenantId });
    if (result.affected === 0) {
      throw new NotFoundException('SLA policy not found');
    }
    return { success: true };
  }

  // ------------------------------------------------------------------
  // SLA Clock & Breach Detection
  // ------------------------------------------------------------------
  /**
   * Calculate SLA due date for a ticket based on its priority + category.
   * Called when ticket is created or priority changes.
   */
  async calculateSlaDueDate(
    tenantId: string,
    priorityId?: string,
    categoryId?: string,
    fromDate: Date = new Date()
  ): Promise<{ policy: SLAPolicy | null; dueAt: Date | null }> {
    const policy = await this.policyRepo
      .createQueryBuilder('policy')
      .where('policy.tenantId = :tenantId', { tenantId })
      .andWhere('policy.isActive = :isActive', { isActive: true })
      .getMany();

    // Find best match manually (priority+category > priority > category > all)
    let matched: SLAPolicy | null = null;

    if (priorityId && categoryId) {
      matched =
        policy.find((p) => p.priorityId === priorityId && p.categoryId === categoryId) ?? null;
    }
    if (!matched && priorityId) {
      matched = policy.find((p) => p.priorityId === priorityId && !p.categoryId) ?? null;
    }
    if (!matched && categoryId) {
      matched = policy.find((p) => !p.priorityId && p.categoryId === categoryId) ?? null;
    }
    if (!matched) {
      matched = policy.find((p) => !p.priorityId && !p.categoryId) ?? null;
    }

    if (!matched) {
      return { policy: null, dueAt: null };
    }

    const dueAt = new Date(fromDate.getTime() + matched.resolutionMinutes * 60 * 1000);

    return { policy: matched, dueAt };
  }

  /**
   * Check all active tickets for SLA breaches and create breach records.
   * Called periodically (e.g., every 5 minutes via cron).
   */
  async detectBreaches(tenantId: string): Promise<SLABreachResponseDto[]> {
    const now = new Date();

    // Find tickets that are past their SLA due date and not yet breached
    const atRiskTickets = await this.ticketRepo.find({
      where: {
        tenantId,

        status: In([
          TicketStatus.NEW,
          TicketStatus.ASSIGNED,
          TicketStatus.IN_PROGRESS,
          TicketStatus.PENDING_USER,
        ]),
      },
      relations: ['priority', 'category'],
    });

    const newBreaches: SLABreach[] = [];

    for (const ticket of atRiskTickets) {
      if (!ticket.slaDueAt || ticket.slaBreachedAt) continue;

      // Account for paused time
      let effectiveDueAt = ticket.slaDueAt;
      if (ticket.slaPausedAt && ticket.slaPausedDurationMinutes > 0) {
        effectiveDueAt = new Date(
          effectiveDueAt.getTime() + ticket.slaPausedDurationMinutes * 60 * 1000
        );
      }

      if (now > effectiveDueAt) {
        // Check if breach already recorded
        const existing = await this.breachRepo.findOne({
          where: { ticketId: ticket.id, ticket: { tenantId } },
          relations: ['ticket'],
        });
        if (existing) continue;

        const breach = this.breachRepo.create({
          ticketId: ticket.id,
          policyId: '', // will be set if we can find the policy
          breachType: 'resolution',
          breachedAt: now,
          escalated: false,
        });

        const saved = await this.breachRepo.save(breach);

        // Mark ticket as breached
        await this.ticketRepo.update(
          { id: ticket.id, tenantId },
          {
            slaBreachedAt: now,
          }
        );

        newBreaches.push(saved);

        this.logger.warn(
          `SLA BREACH: Ticket ${ticket.ticketNumber} breached at ${now.toISOString()}`
        );
      }
    }

    return newBreaches.map((b) => this.mapBreachToResponse(b));
  }

  /**
   * Get all SLA breaches for a tenant.
   */
  async getBreaches(
    tenantId: string,
    escalatedOnly: boolean = false
  ): Promise<SLABreachResponseDto[]> {
    const where: any = {
      ticket: { tenantId },
    };
    if (escalatedOnly) {
      where.escalated = true;
    }

    const breaches = await this.breachRepo.find({
      where,
      relations: ['ticket', 'policy'],
      order: { breachedAt: 'DESC' },
    });

    return breaches.map((b) => this.mapBreachToResponse(b));
  }

  /**
   * Escalate a breach — notify the appropriate role based on escalation rules.
   */
  async escalateBreach(
    breachId: string,
    tenantId: string
  ): Promise<{ success: boolean; escalatedTo: string }> {
    const breach = await this.breachRepo.findOne({
      where: { id: breachId, ticket: { tenantId } },
      relations: ['ticket'],
    });
    if (!breach || breach.ticket?.tenantId !== tenantId) {
      throw new NotFoundException('SLA breach not found');
    }

    if (breach.escalated) {
      return { success: true, escalatedTo: 'already escalated' };
    }

    // Find applicable escalation rule (lowest level not yet applied)
    const escalations = await this.escalationRepo.find({
      where: { tenantId, isActive: true },
      order: { level: 'ASC' },
    });

    // Default escalation: notify manager
    let escalatedTo = 'manager';
    if (escalations.length > 0) {
      escalatedTo = escalations[0].notifyRole;
    }

    await this.breachRepo.update(breachId, {
      escalated: true,
      escalatedAt: new Date(),
    });

    this.logger.warn(
      `SLA ESCALATION: Breach ${breachId} for ticket ${breach.ticket?.ticketNumber} escalated to ${escalatedTo}`
    );

    return { success: true, escalatedTo };
  }

  /**
   * Pause SLA clock (ticket goes to PENDING_USER).
   */
  async pauseSLA(ticketId: string, tenantId: string): Promise<void> {
    await this.ticketRepo.update(
      { id: ticketId, tenantId },
      {
        slaPausedAt: new Date(),
      }
    );
  }

  /**
   * Resume SLA clock (user replies, ticket leaves PENDING_USER).
   */
  async resumeSLA(ticketId: string, tenantId: string): Promise<void> {
    const ticket = await this.ticketRepo.findOne({
      where: { id: ticketId, tenantId },
    });
    if (!ticket || ticket.tenantId !== tenantId || !ticket.slaPausedAt) return;

    const pausedMinutes = Math.floor(
      (new Date().getTime() - ticket.slaPausedAt.getTime()) / (1000 * 60)
    );

    await this.ticketRepo.update(
      { id: ticketId, tenantId },
      {
        slaPausedAt: undefined,
        slaPausedDurationMinutes: (ticket.slaPausedDurationMinutes || 0) + pausedMinutes,
      }
    );
  }

  // ------------------------------------------------------------------
  // SLA Metrics (Dashboard)
  // ------------------------------------------------------------------
  async getMetrics(tenantId: string): Promise<SLAMetricsDto> {
    const now = new Date();

    // All non-deleted tickets for tenant
    const tickets = await this.ticketRepo.find({
      where: { tenantId },
      relations: ['priority'],
    });

    const totalTickets = tickets.length;
    const breachedTickets = tickets.filter((t) => t.isSlaBreached).length;
    const overallCompliance =
      totalTickets > 0
        ? Math.round(((totalTickets - breachedTickets) / totalTickets) * 1000) / 10
        : 100;

    // Group by priority
    const byPriorityMap = new Map<string, SLAComplianceByPriorityDto>();

    for (const ticket of tickets) {
      const priorityName = ticket.priority?.name ?? 'Uncategorized';
      if (!byPriorityMap.has(priorityName)) {
        byPriorityMap.set(priorityName, {
          priority: priorityName,
          compliancePercent: 100,
          totalTickets: 0,
          breachedTickets: 0,
          avgResolutionHours: 0,
        });
      }

      const entry = byPriorityMap.get(priorityName)!;
      entry.totalTickets++;
      if (ticket.isSlaBreached) {
        entry.breachedTickets++;
      }

      // Calculate resolution hours if resolved
      if (ticket.resolvedAt && ticket.createdAt) {
        const hours = (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) / (1000 * 60 * 60);
        entry.avgResolutionHours =
          (entry.avgResolutionHours * (entry.totalTickets - 1) + hours) / entry.totalTickets;
      }

      entry.compliancePercent =
        entry.totalTickets > 0
          ? Math.round(((entry.totalTickets - entry.breachedTickets) / entry.totalTickets) * 1000) /
            10
          : 100;
    }

    // Calculate averages
    const resolvedTickets = tickets.filter((t) => t.resolvedAt && t.createdAt);
    const avgResponseHours = 0;
    let avgResolutionHours = 0;

    if (resolvedTickets.length > 0) {
      avgResolutionHours =
        resolvedTickets.reduce(
          (sum, t) => sum + (t.resolvedAt!.getTime() - t.createdAt.getTime()) / (1000 * 60 * 60),
          0
        ) / resolvedTickets.length;
    }

    const byPriority = Array.from(byPriorityMap.values());

    return {
      overallCompliancePercent: overallCompliance,
      totalTickets,
      breachedTickets,
      avgResponseHours: Math.round(avgResponseHours * 10) / 10,
      avgResolutionHours: Math.round(avgResolutionHours * 10) / 10,
      byPriority,
      generatedAt: now.toISOString(),
    };
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private mapPolicyToResponse(policy: SLAPolicy): SLAPolicyResponseDto {
    return {
      id: policy.id,
      tenantId: policy.tenantId,
      name: policy.name,
      priorityId: policy.priorityId ?? null,
      categoryId: policy.categoryId ?? null,
      responseMinutes: policy.responseMinutes,
      resolutionMinutes: policy.resolutionMinutes,
      businessHoursOnly: policy.businessHoursOnly,
      escalationMinutes: policy.escalationMinutes,
      isActive: policy.isActive,
      createdAt: policy.createdAt.toISOString(),
      updatedAt: policy.updatedAt.toISOString(),
    };
  }

  private mapBreachToResponse(breach: SLABreach): SLABreachResponseDto {
    return {
      id: breach.id,
      ticketId: breach.ticketId,
      ticketNumber: breach.ticket?.ticketNumber ?? 'Unknown',
      breachType: breach.breachType,
      breachedAt: breach.breachedAt.toISOString(),
      escalated: breach.escalated,
      escalatedAt: breach.escalatedAt?.toISOString() ?? null,
      createdAt: breach.createdAt.toISOString(),
    };
  }
}
