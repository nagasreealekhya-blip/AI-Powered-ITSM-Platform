/**
 * ServiceRequestRepository — custom query methods for service requests.
 * Tenant-scoped queries with status filtering and requester scoping.
 */
import { Repository, EntityRepository } from 'typeorm';
import { ServiceRequest } from '../entities/service-request.entity';

@EntityRepository(ServiceRequest)
export class ServiceRequestRepository extends Repository<ServiceRequest> {
  /**
   * Find service requests for a tenant with filtering and pagination.
   */
  async findByTenant(
    tenantId: string,
    {
      page = 1,
      limit = 20,
      status,
      serviceId,
      requesterId,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    }: {
      page?: number;
      limit?: number;
      status?: string;
      serviceId?: string;
      requesterId?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    },
  ) {
    const query = this.createQueryBuilder('sr')
      .where('sr.tenantId = :tenantId', { tenantId })
      .andWhere('sr.deletedAt IS NULL')
      .leftJoinAndSelect('sr.service', 'service')
      .leftJoinAndSelect('sr.requester', 'requester');

    if (status) {
      query.andWhere('sr.status = :status', { status });
    }
    if (serviceId) {
      query.andWhere('sr.serviceId = :serviceId', { serviceId });
    }
    if (requesterId) {
      query.andWhere('sr.requesterId = :requesterId', { requesterId });
    }
    if (search) {
      query.andWhere(
        '(service.name ILIKE :search OR sr.formData::text ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    query.orderBy(`sr.${sortBy}`, sortOrder);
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
   * Count requests by status for dashboard.
   */
  async countByStatus(tenantId: string) {
    const result = await this.createQueryBuilder('sr')
      .select('sr.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('sr.tenantId = :tenantId', { tenantId })
      .andWhere('sr.deletedAt IS NULL')
      .groupBy('sr.status')
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.status] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }
}
