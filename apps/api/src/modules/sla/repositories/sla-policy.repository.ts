/**
 * SLAPolicyRepository — custom query methods for SLA policies.
 */
import { Repository, EntityRepository } from 'typeorm';
import { SLAPolicy } from '../entities/sla-policy.entity';

@EntityRepository(SLAPolicy)
export class SLAPolicyRepository extends Repository<SLAPolicy> {
  /**
   * Find the best matching SLA policy for a ticket's priority + category.
   * Priority: exact match (priority+category) > priority only > category only > all.
   */
  async findBestMatch(
    tenantId: string,
    priorityId?: string,
    categoryId?: string
  ): Promise<SLAPolicy | null> {
    // Try exact match (priority + category)
    if (priorityId && categoryId) {
      const exact = await this.findOne({
        where: {
          tenantId,
          priorityId,
          categoryId,
          isActive: true,
        },
      });
      if (exact) return exact;
    }

    // Try priority only
    if (priorityId) {
      const priorityOnly = await this.findOne({
        where: {
          tenantId,
          priorityId,
          categoryId: null as any,
          isActive: true,
        } as any,
      });
      if (priorityOnly) return priorityOnly;
    }

    // Try category only
    if (categoryId) {
      const categoryOnly = await this.findOne({
        where: {
          tenantId,
          priorityId: null as any,
          categoryId,
          isActive: true,
        } as any,
      });
      if (categoryOnly) return categoryOnly;
    }

    // Try catch-all (no priority, no category)
    const catchAll = await this.findOne({
      where: {
        tenantId,
        priorityId: null,
        categoryId: null,
        isActive: true,
      } as any,
    });
    if (catchAll) return catchAll;

    return null;
  }

  async findByTenant(tenantId: string) {
    return this.find({
      where: { tenantId, isActive: true },
      order: { name: 'ASC' },
    });
  }
}

@EntityRepository(SLAPolicy)
export class SLAPolicyReadRepository extends Repository<SLAPolicy> {}
