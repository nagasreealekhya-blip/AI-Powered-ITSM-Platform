/**
 * ServiceRepository — custom query methods for services.
 * Tenant-scoped queries with category filtering and search.
 */
import { Repository, EntityRepository } from 'typeorm';
import { Service } from '../entities/service.entity';

@EntityRepository(Service)
export class ServiceRepository extends Repository<Service> {
  /**
   * Find services for a tenant with filtering, pagination, and search.
   */
  async findByTenant(
    tenantId: string,
    {
      page = 1,
      limit = 20,
      category,
      search,
      isActive = true,
      sortBy = 'name',
      sortOrder = 'ASC',
    }: {
      page?: number;
      limit?: number;
      category?: string;
      search?: string;
      isActive?: boolean;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    },
  ) {
    const query = this.createQueryBuilder('service')
      .where('service.tenantId = :tenantId', { tenantId })
      .andWhere('service.deletedAt IS NULL')
      .andWhere('service.isActive = :isActive', { isActive });

    if (category) {
      query.andWhere('service.category = :category', { category });
    }
    if (search) {
      query.andWhere(
        '(service.name ILIKE :search OR service.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    query.orderBy(`service.${sortBy}`, sortOrder);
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
   * Get distinct categories for a tenant.
   */
  async getCategories(tenantId: string): Promise<string[]> {
    const result = await this.createQueryBuilder('service')
      .select('DISTINCT service.category', 'category')
      .where('service.tenantId = :tenantId', { tenantId })
      .andWhere('service.deletedAt IS NULL')
      .andWhere('service.isActive = :isActive', { isActive: true })
      .getRawMany();

    return result.map((row) => row.category);
  }
}
