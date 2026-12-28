/**
 * ProblemRepository — custom query methods for problems.
 * Tenant-scoped queries with dashboard aggregation.
 */
import { Repository, EntityRepository } from 'typeorm';
import { Problem } from '../entities/problem.entity';

@EntityRepository(Problem)
export class ProblemRepository extends Repository<Problem> {
  /**
   * Find problems for a tenant with filtering and pagination.
   */
  async findByTenant(
    tenantId: string,
    {
      page = 1,
      limit = 20,
      status,
      severity,
      search,
    }: {
      page?: number;
      limit?: number;
      status?: string;
      severity?: string;
      search?: string;
    },
  ) {
    const query = this.createQueryBuilder('problem')
      .where('problem.tenantId = :tenantId', { tenantId })
      .andWhere('problem.deletedAt IS NULL')
      .leftJoinAndSelect('problem.createdBy', 'createdBy')
      .leftJoinAndSelect('problem.knownError', 'knownError')
      .leftJoinAndSelect('problem.incidentLinks', 'incidentLinks')
      .leftJoinAndSelect('incidentLinks.incident', 'incident');

    if (status) {
      query.andWhere('problem.status = :status', { status });
    }
    if (severity) {
      query.andWhere('problem.severity = :severity', { severity });
    }
    if (search) {
      query.andWhere(
        '(problem.title ILIKE :search OR problem.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    query.orderBy('problem.createdAt', 'DESC');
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
   * Get problem dashboard stats — open, investigating, known_error, closed counts.
   */
  async getDashboardStats(tenantId: string) {
    const result = await this.createQueryBuilder('problem')
      .select('problem.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('problem.tenantId = :tenantId', { tenantId })
      .andWhere('problem.deletedAt IS NULL')
      .groupBy('problem.status')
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
   * Count linked incidents for a problem.
   */
  async countLinkedIncidents(problemId: string): Promise<number> {
    return this.createQueryBuilder('problem')
      .select('COUNT(il.id)', 'count')
      .innerJoin('problem.incidentLinks', 'il')
      .where('problem.id = :id', { id: problemId })
      .getRawOne()
      .then((row) => parseInt(row.count, 10));
  }

  /**
   * Generate the next problem number for a tenant (PRB-#### format).
   */
  async generateProblemNumber(tenantId: string): Promise<string> {
    const last = await this.createQueryBuilder('problem')
      .where('problem.tenantId = :tenantId', { tenantId })
      .orderBy('problem.createdAt', 'DESC')
      .getOne();

    const nextNumber = last
      ? parseInt(last.problemNumber.split('-')[1], 10) + 1
      : 1;
    return `PRB-${nextNumber.toString().padStart(4, '0')}`;
  }
}
