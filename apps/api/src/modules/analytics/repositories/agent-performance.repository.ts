/**
 * AgentPerformanceRepository — query methods for agent performance.
 */
import { Repository, EntityRepository } from 'typeorm';
import { AgentPerformance } from '../entities/agent-performance.entity';

@EntityRepository(AgentPerformance)
export class AgentPerformanceRepository extends Repository<AgentPerformance> {
  async findByTenantAndDate(
    tenantId: string,
    date: Date,
  ): Promise<AgentPerformance[]> {
    return this.find({
      where: { tenantId, metricDate: date },
      order: { ticketsResolved: 'DESC' },
    });
  }
}
