/**
 * KBCategoryRepository — custom query methods for KB categories.
 */
import { Repository, EntityRepository } from 'typeorm';
import { KBCategory } from '../entities/kb-category.entity';

@EntityRepository(KBCategory)
export class KBCategoryRepository extends Repository<KBCategory> {
  /**
   * Find categories for a tenant with hierarchy.
   */
  async findByTenant(tenantId: string) {
    return this.find({
      where: { tenantId, deletedAt: null },
      order: { sortOrder: 'ASC', name: 'ASC' },
      relations: ['parent', 'children'],
    });
  }

  /**
   * Get top-level categories only.
   */
  async getTopLevel(tenantId: string): Promise<KBCategory[]> {
    return this.find({
      where: { tenantId, parentId: null, deletedAt: null },
      order: { sortOrder: 'ASC', name: 'ASC' },
      relations: ['children'],
    });
  }
}
