/**
 * CustomReportRepository — query methods for custom reports.
 */
import { Repository, EntityRepository } from 'typeorm';
import { CustomReport } from '../entities/custom-report.entity';

@EntityRepository(CustomReport)
export class CustomReportRepository extends Repository<CustomReport> {
  async findByTenant(tenantId: string): Promise<CustomReport[]> {
    return this.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
  }

  async findActiveDueForRun(now: Date): Promise<CustomReport[]> {
    return this.find({
      where: { isActive: true },
    });
  }
}
