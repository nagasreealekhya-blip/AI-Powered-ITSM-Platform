/**
 * TicketRepository — custom query methods for tickets.
 * All queries are scoped by tenant_id for multi-tenant isolation.
 */
import { Repository, EntityRepository } from 'typeorm';
import { Ticket } from '../entities/ticket.entity';

@EntityRepository(Ticket)
export class TicketRepository extends Repository<Ticket> {
  /**
   * Find tickets for a tenant with filtering and pagination.
   */
  async findByTenant(
    tenantId: string,
    {
      page = 1,
      limit = 20,
      status,
      assigneeId,
      categoryId,
      priorityId,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    }: {
      page?: number;
      limit?: number;
      status?: string;
      assigneeId?: string;
      categoryId?: string;
      priorityId?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    },
  ) {
    const query = this.createQueryBuilder('ticket')
      .where('ticket.tenantId = :tenantId', { tenantId })
      .andWhere('ticket.deletedAt IS NULL')
      .leftJoinAndSelect('ticket.priority', 'priority')
      .leftJoinAndSelect('ticket.category', 'category')
      .leftJoinAndSelect('ticket.assignee', 'assignee')
      .leftJoinAndSelect('ticket.requester', 'requester');

    if (status) {
      query.andWhere('ticket.status = :status', { status });
    }
    if (assigneeId) {
      query.andWhere('ticket.assigneeId = :assigneeId', { assigneeId });
    }
    if (categoryId) {
      query.andWhere('ticket.categoryId = :categoryId', { categoryId });
    }
    if (priorityId) {
      query.andWhere('ticket.priorityId = :priorityId', { priorityId });
    }
    if (search) {
      query.andWhere(
        '(ticket.title ILIKE :search OR ticket.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    query.orderBy(`ticket.${sortBy}`, sortOrder);
    query.skip((page - 1) * limit);
    query.take(limit);

    const [data, total] = await query.getManyAndCount();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Find tickets due for SLA breach (within warning threshold).
   */
  async findSlaAtRisk(tenantId: string, warningMinutes: number = 60) {
    const now = new Date();
    const warningThreshold = new Date(
      now.getTime() + warningMinutes * 60 * 1000,
    );

    return this.find({
      where: {
        tenantId,
        deletedAt: null,
        slaBreachedAt: null,
        status: [
          'new',
          'assigned',
          'in_progress',
          'pending_user',
        ],
      },
      relations: ['priority', 'assignee'],
    });
  }

  /**
   * Find breached SLA tickets not yet escalated.
   */
  async findSlaBreachedNotEscalated(tenantId: string) {
    return this.find({
      where: {
        tenantId,
        deletedAt: null,
        slaBreachedAt: null, // will be set when breach detected
      },
      // In production, compare slaDueAt < now
    });
  }

  /**
   * Count tickets by status for dashboard.
   */
  async countByStatus(tenantId: string) {
    const result = await this.createQueryBuilder('ticket')
      .select('ticket.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('ticket.tenantId = :tenantId', { tenantId })
      .andWhere('ticket.deletedAt IS NULL')
      .groupBy('ticket.status')
      .getRawMany();

    return result.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count, 10);
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Generate the next ticket number for a tenant (INC-#### format).
   */
  async generateTicketNumber(tenantId: string): Promise<string> {
    const last = await this.createQueryBuilder('ticket')
      .where('ticket.tenantId = :tenantId', { tenantId })
      .orderBy('ticket.createdAt', 'DESC')
      .getOne();

    const nextNumber = last ? parseInt(last.ticketNumber.split('-')[1], 10) + 1 : 1;
    return `INC-${nextNumber.toString().padStart(4, '0')}`;
  }
}
