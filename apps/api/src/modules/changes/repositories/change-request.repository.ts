/**
 * ChangeRequestRepository — custom query methods for change requests.
 * Tenant-scoped queries with calendar and dashboard aggregation.
 */
import { Repository, EntityRepository } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity';

@EntityRepository(ChangeRequest)
export class ChangeRequestRepository extends Repository<ChangeRequest> {
  /**
   * Find change requests for a tenant with filtering and pagination.
   */
  async findByTenant(
    tenantId: string,
    {
      page = 1,
      limit = 20,
      status,
      type,
      changeManagerId,
      search,
      sortBy = 'plannedStart',
      sortOrder = 'ASC',
    }: {
      page?: number;
      limit?: number;
      status?: string;
      type?: string;
      changeManagerId?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    },
  ) {
    const query = this.createQueryBuilder('change')
      .where('change.tenantId = :tenantId', { tenantId })
      .andWhere('change.deletedAt IS NULL')
      .leftJoinAndSelect('change.requestedBy', 'requestedBy')
      .leftJoinAndSelect('change.changeManager', 'changeManager')
      .leftJoinAndSelect('change.approvals', 'approvals')
      .leftJoinAndSelect('approvals.approver', 'approver');

    if (status) {
      query.andWhere('change.status = :status', { status });
    }
    if (type) {
      query.andWhere('change.type = :type', { type });
    }
    if (changeManagerId) {
      query.andWhere('change.changeManagerId = :changeManagerId', {
        changeManagerId,
      });
    }
    if (search) {
      query.andWhere(
        '(change.title ILIKE :search OR change.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    query.orderBy(`change.${sortBy}`, sortOrder);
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
   * Get change calendar — changes within a date range.
   */
  async getCalendar(
    tenantId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<ChangeRequest[]> {
    return this.createQueryBuilder('change')
      .where('change.tenantId = :tenantId', { tenantId })
      .andWhere('change.deletedAt IS NULL')
      .andWhere('change.plannedStart BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .orderBy('change.plannedStart', 'ASC')
      .leftJoinAndSelect('change.requestedBy', 'requestedBy')
      .leftJoinAndSelect('change.changeManager', 'changeManager')
      .getMany();
  }

  /**
   * Count changes by status for dashboard.
   */
  async countByStatus(tenantId: string) {
    const result = await this.createQueryBuilder('change')
      .select('change.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('change.tenantId = :tenantId', { tenantId })
      .andWhere('change.deletedAt IS NULL')
      .groupBy('change.status')
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.status] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Generate the next change number for a tenant (CHG-#### format).
   */
  async generateChangeNumber(tenantId: string): Promise<string> {
    const last = await this.createQueryBuilder('change')
      .where('change.tenantId = :tenantId', { tenantId })
      .orderBy('change.createdAt', 'DESC')
      .getOne();

    const nextNumber = last
      ? parseInt(last.changeNumber.split('-')[1], 10) + 1
      : 1;
    return `CHG-${nextNumber.toString().padStart(4, '0')}`;
  }
}
