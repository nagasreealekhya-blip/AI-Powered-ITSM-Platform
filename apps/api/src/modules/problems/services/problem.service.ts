/**
 * ProblemService — problem management business logic.
 * Handles problem lifecycle, incident linking, known error conversion, RCA.
 */
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Problem } from '../entities/problem.entity';
import { KnownError } from '../entities/known-error.entity';
import { ProblemIncidentLink } from '../entities/problem-incident-link.entity';
import { ProblemRepository } from '../repositories/problem.repository';
import { Ticket } from '../../incidents/entities/ticket.entity';
import { KBArticle } from '../../kb/entities/kb-article.entity';
import { User } from '../../auth/entities/user.entity';
import { CreateProblemDto } from '../dto/create-problem.dto';
import { UpdateProblemDto } from '../dto/update-problem.dto';
import { LinkIncidentDto } from '../dto/link-incident.dto';
import { ProblemResponseDto } from '../dto/problem-response.dto';
import { ProblemStatus, PROBLEM_STATUS_TRANSITIONS } from '../enums/problem-status.enum';

export interface LinkedIncident {
  id: string;
  ticketNumber: string;
  title: string;
  status: string;
}

@Injectable()
export class ProblemService {
  private readonly logger = new Logger(ProblemService.name);

  constructor(
    @InjectRepository(Problem)
    private readonly problemRepo: ProblemRepository,
    @InjectRepository(KnownError)
    private readonly knownErrorRepo: Repository<KnownError>,
    @InjectRepository(ProblemIncidentLink)
    private readonly linkRepo: Repository<ProblemIncidentLink>,
    @InjectRepository(Ticket)
    private readonly ticketRepo: Repository<Ticket>,
    @InjectRepository(KBArticle)
    private readonly kbArticleRepo: Repository<KBArticle>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource
  ) {}

  // ------------------------------------------------------------------
  // Create Problem
  // ------------------------------------------------------------------
  async create(dto: CreateProblemDto, createdBy: User): Promise<ProblemResponseDto> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const problemNumber = await this.problemRepo.generateProblemNumber(createdBy.tenantId);

      const problem = this.problemRepo.create({
        tenantId: createdBy.tenantId,
        problemNumber,
        title: dto.title,
        description: dto.description,
        status: ProblemStatus.OPEN,
        severity: dto.severity,
        createdById: createdBy.id,
      });

      const saved = await queryRunner.manager.save(problem);

      // Link incidents if provided
      if (dto.linkedIncidentIds && dto.linkedIncidentIds.length > 0) {
        for (const incidentId of dto.linkedIncidentIds) {
          const incident = await queryRunner.manager.findOne(Ticket, {
            where: { id: incidentId, tenantId: createdBy.tenantId },
          });
          if (!incident) {
            throw new BadRequestException('Linked incident not found for this tenant');
          }
          await queryRunner.manager.save(ProblemIncidentLink, {
            problemId: saved.id,
            incidentId,
            linkedAt: new Date(),
            linkedById: createdBy.id,
            linkReason: 'Linked during problem creation',
          });
        }
      }

      await queryRunner.commitTransaction();

      this.logger.log(`Problem created: ${saved.problemNumber} by ${createdBy.email}`);

      return this.mapToResponse(saved);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // List Problems
  // ------------------------------------------------------------------
  async list(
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
    user: User
  ) {
    return this.problemRepo.findByTenant(user.tenantId, {
      page,
      limit,
      status,
      severity,
      search,
    });
  }

  // ------------------------------------------------------------------
  // Get Problem by ID
  // ------------------------------------------------------------------
  async findOne(id: string, user: User): Promise<ProblemResponseDto> {
    const problem = await this.problemRepo.findOne({
      where: { id, tenantId: user.tenantId },
      relations: ['createdBy', 'knownError', 'incidentLinks', 'incidentLinks.incident'],
    });

    if (!problem || problem.tenantId !== user.tenantId) {
      throw new NotFoundException('Problem not found');
    }

    // RBAC: all authenticated roles can view problems
    return this.mapToResponse(problem);
  }

  // ------------------------------------------------------------------
  // Update Problem
  // ------------------------------------------------------------------
  async update(id: string, dto: UpdateProblemDto, user: User): Promise<ProblemResponseDto> {
    const problem = await this.problemRepo.findOne({
      where: { id, tenantId: user.tenantId },
    });

    if (!problem || problem.tenantId !== user.tenantId) {
      throw new NotFoundException('Problem not found');
    }

    // Validate status transition
    if (dto.status && dto.status !== problem.status) {
      const allowed = PROBLEM_STATUS_TRANSITIONS[problem.status as ProblemStatus] ?? [];
      if (!allowed.includes(dto.status as ProblemStatus)) {
        throw new BadRequestException(
          `Invalid status transition from ${problem.status} to ${dto.status}`
        );
      }
    }

    // Apply updates
    if (dto.rootCause !== undefined) problem.rootCause = dto.rootCause;
    if (dto.workaround !== undefined) problem.workaround = dto.workaround;
    if (dto.status !== undefined) {
      problem.status = dto.status;
      if (dto.status === ProblemStatus.CLOSED) {
        problem.closedAt = new Date();
      }
      if (dto.status === ProblemStatus.KNOWN_ERROR) {
        problem.resolvedAt = new Date();
      }
    }
    if (dto.severity !== undefined) problem.severity = dto.severity;

    const saved = await this.problemRepo.save(problem);

    this.logger.log(`Problem updated: ${saved.problemNumber} by ${user.email}`);

    return this.mapToResponse(saved);
  }

  // ------------------------------------------------------------------
  // Link Incident to Problem
  // ------------------------------------------------------------------
  async linkIncident(
    problemId: string,
    dto: LinkIncidentDto,
    user: User
  ): Promise<{ success: boolean; linkId: string }> {
    const problem = await this.problemRepo.findOne({
      where: { id: problemId, tenantId: user.tenantId },
    });
    if (!problem || problem.tenantId !== user.tenantId) {
      throw new NotFoundException('Problem not found');
    }

    const incident = await this.ticketRepo.findOne({
      where: { id: dto.incidentId, tenantId: user.tenantId },
    });
    if (!incident || incident.tenantId !== user.tenantId) {
      throw new NotFoundException('Incident not found');
    }

    // Check if already linked
    const existing = await this.linkRepo.findOne({
      where: { problemId, incidentId: dto.incidentId, tenantId: problem.tenantId },
    });
    if (existing) {
      throw new BadRequestException('Incident already linked to this problem');
    }

    const link = await this.linkRepo.save({
      problemId,
      incidentId: dto.incidentId,
      linkedAt: new Date(),
      linkedById: user.id,
      linkReason: dto.linkReason,
    });

    this.logger.log(`Incident ${incident.ticketNumber} linked to problem ${problem.problemNumber}`);

    return { success: true, linkId: link.id };
  }

  // ------------------------------------------------------------------
  // Unlink Incident from Problem
  // ------------------------------------------------------------------
  async unlinkIncident(
    problemId: string,
    incidentId: string,
    user: User
  ): Promise<{ success: boolean }> {
    const problem = await this.problemRepo.findOne({
      where: { id: problemId, tenantId: user.tenantId },
    });
    if (!problem) {
      throw new NotFoundException('Problem not found');
    }
    const result = await this.linkRepo.delete({
      problemId,
      incidentId,
    });

    if (result.affected === 0) {
      throw new NotFoundException('Link not found');
    }

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Convert Problem to Known Error
  // ------------------------------------------------------------------
  async convertToKnownError(
    problemId: string,
    dto: {
      errorSummary: string;
      kbArticleId?: string;
    },
    user: User
  ): Promise<{ success: boolean; knownErrorId: string }> {
    const problem = await this.problemRepo.findOne({
      where: { id: problemId, tenantId: user.tenantId },
      relations: ['knownError'],
    });
    if (!problem || problem.tenantId !== user.tenantId) {
      throw new NotFoundException('Problem not found');
    }
    if (dto.kbArticleId) {
      const article = await this.kbArticleRepo.findOne({
        where: { id: dto.kbArticleId, tenantId: user.tenantId },
      });
      if (!article) {
        throw new BadRequestException('KB article not found for this tenant');
      }
    }

    if (problem.isKnownError) {
      throw new BadRequestException('Problem already converted to known error');
    }

    if (!problem.rootCause) {
      throw new BadRequestException(
        'Root cause must be documented before converting to known error'
      );
    }

    // Update problem status
    problem.status = ProblemStatus.KNOWN_ERROR;
    problem.resolvedAt = new Date();
    await this.problemRepo.save(problem);

    // Create known error record
    const knownError = (await this.knownErrorRepo.save({
      problemId: problem.id,
      errorSummary: dto.errorSummary,
      kbArticleId: dto.kbArticleId ?? undefined,
      createdById: user.id,
    })) as unknown as KnownError;

    this.logger.log(`Problem ${problem.problemNumber} converted to known error by ${user.email}`);

    return { success: true, knownErrorId: knownError.id };
  }

  // ------------------------------------------------------------------
  // Get Linked Incidents for a Problem
  // ------------------------------------------------------------------
  async getLinkedIncidents(problemId: string, user: User): Promise<LinkedIncident[]> {
    const problem = await this.problemRepo.findOne({
      where: { id: problemId, tenantId: user.tenantId },
    });
    if (!problem) {
      throw new NotFoundException('Problem not found');
    }
    const links = await this.linkRepo.find({
      where: { problemId, tenantId: problem.tenantId },
      relations: ['incident'],
    });

    return links
      .filter((l) => l.incident)
      .map((l) => ({
        id: l.incident!.id,
        ticketNumber: l.incident!.ticketNumber,
        title: l.incident!.title,
        status: l.incident!.status,
      }));
  }

  // ------------------------------------------------------------------
  // Problem Dashboard Stats
  // ------------------------------------------------------------------
  async getDashboardStats(user: User) {
    return this.problemRepo.getDashboardStats(user.tenantId);
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private mapToResponse(problem: Problem): ProblemResponseDto {
    return {
      id: problem.id,
      problemNumber: problem.problemNumber,
      title: problem.title,
      description: problem.description,
      status: problem.status,
      severity: problem.severity ?? null,
      rootCause: problem.rootCause ?? null,
      workaround: problem.workaround ?? null,
      createdBy: {
        id: problem.createdBy?.id ?? '',
        name: problem.createdBy?.fullName ?? 'Unknown',
      },
      linkedIncidentCount: problem.linkedIncidentCount,
      knownError: problem.knownError
        ? {
            id: problem.knownError.id,
            errorSummary: problem.knownError.errorSummary,
            kbArticleId: problem.knownError.kbArticleId ?? null,
          }
        : null,
      createdAt: problem.createdAt.toISOString(),
      updatedAt: problem.updatedAt.toISOString(),
    };
  }
}
