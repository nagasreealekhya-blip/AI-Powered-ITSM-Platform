/**
 * DashboardMetricsRepository — query methods for dashboard metrics.
 */
import { Repository, EntityRepository } from 'typeorm';
import { DashboardMetrics } from '../entities/dashboard-metrics.entity';

@EntityRepository(DashboardMetrics)
export class DashboardMetricsRepository extends Repository<DashboardMetrics> {
  async findByTenantAndDate(
    tenantId: string,
    date: Date,
  ): Promise<DashboardMetrics | null> {
    return this.findOne({
      where: { tenantId, metricDate: date },
    });
  }

  async findLatestByTenant(tenantId: string): Promise<DashboardMetrics | null> {
    return this.findOne({
      where: { tenantId },
      order: { metricDate: 'DESC' },
    });
  }
}
