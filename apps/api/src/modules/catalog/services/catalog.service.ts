/**
 * CatalogService — service catalog business logic.
 * Handles service offerings, service requests with dynamic forms,
 * approval routing, fulfillment, and request tracking.
 */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Service } from '../entities/service.entity';
import { ServiceRequest } from '../entities/service-request.entity';
import { ServiceRepository } from '../repositories/service.repository';
import { ServiceRequestRepository } from '../repositories/service-request.repository';
import { User } from '../../auth/entities/user.entity';
import { CreateServiceDto } from '../dto/create-service.dto';
import { UpdateServiceDto } from '../dto/update-service.dto';
import { ServiceResponseDto } from '../dto/service-response.dto';
import { CreateServiceRequestDto } from '../dto/create-service-request.dto';
import { ServiceRequestResponseDto } from '../dto/service-request-response.dto';
import { ApproveServiceRequestDto } from '../dto/approve-service-request.dto';
import { FulfillServiceRequestDto } from '../dto/fulfill-service-request.dto';
import { ListServicesDto } from '../dto/list-services.dto';
import { ListServiceRequestsDto } from '../dto/list-service-requests.dto';
import { ServiceRequestStatus } from '../enums/service-request-status.enum';

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    @InjectRepository(Service)
    private readonly serviceRepo: ServiceRepository,
    @InjectRepository(ServiceRequest)
    private readonly serviceRequestRepo: ServiceRequestRepository,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource
  ) {}

  // ------------------------------------------------------------------
  // Service CRUD
  // ------------------------------------------------------------------
  async createService(dto: CreateServiceDto, tenantId: string): Promise<ServiceResponseDto> {
    const slug = dto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const service = this.serviceRepo.create({
      ...dto,
      tenantId,
      slug,
    });

    const saved = await this.serviceRepo.save(service);

    this.logger.log(`Service created: ${saved.name} (tenant: ${tenantId})`);

    return this.mapServiceToResponse(saved);
  }

  async getServices(dto: ListServicesDto, tenantId: string) {
    return this.serviceRepo.findByTenant(tenantId, {
      page: dto.page,
      limit: dto.limit,
      category: dto.category,
      search: dto.search,
      isActive: dto.isActive,
      sortBy: dto.sortBy,
      sortOrder: dto.sortOrder,
    });
  }

  async getService(id: string, tenantId: string): Promise<ServiceResponseDto> {
    const service = await this.serviceRepo.findOne({
      where: { id, tenantId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    return this.mapServiceToResponse(service);
  }

  async updateService(
    id: string,
    dto: UpdateServiceDto,
    tenantId: string
  ): Promise<ServiceResponseDto> {
    const service = await this.serviceRepo.findOne({
      where: { id, tenantId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    if (dto.name !== undefined) {
      service.name = dto.name;
      service.slug = dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }

    Object.assign(service, dto);
    const saved = await this.serviceRepo.save(service);

    return this.mapServiceToResponse(saved);
  }

  async deleteService(id: string, tenantId: string): Promise<{ success: boolean }> {
    const result = await this.serviceRepo.delete({ id, tenantId });
    if (result.affected === 0) {
      throw new NotFoundException('Service not found');
    }
    return { success: true };
  }

  async getServiceCategories(tenantId: string): Promise<string[]> {
    return this.serviceRepo.getCategories(tenantId);
  }

  // ------------------------------------------------------------------
  // Service Request Submission
  // ------------------------------------------------------------------
  async submitServiceRequest(
    dto: CreateServiceRequestDto,
    requester: User
  ): Promise<ServiceRequestResponseDto> {
    // Verify service exists and is active
    const service = await this.serviceRepo.findOne({
      where: { id: dto.serviceId, tenantId: requester.tenantId },
    });

    if (!service) {
      throw new NotFoundException('Service not found or inactive');
    }

    if (!service.isActive) {
      throw new BadRequestException('Service is not available');
    }

    // Validate form data against schema (basic validation)
    this.validateFormData(service.formSchema, dto.formData);

    const serviceRequest = this.serviceRequestRepo.create({
      tenantId: requester.tenantId,
      serviceId: dto.serviceId,
      requesterId: requester.id,
      formData: dto.formData,
      status: service.requiresApproval
        ? ServiceRequestStatus.SUBMITTED
        : ServiceRequestStatus.APPROVED,
    });

    const saved = await this.serviceRequestRepo.save(serviceRequest);

    this.logger.log(
      `Service request created: ${saved.id} for service ${service.name} by ${requester.email}`
    );

    return this.mapServiceRequestToResponse(saved);
  }

  async getServiceRequests(dto: ListServiceRequestsDto, user: User) {
    // Requesters only see their own requests unless they have global read
    const isRequesterOnly = user.roles?.some((r) => r.name === 'requester');
    const hasGlobalRead = user.roles?.some((r) =>
      r.permissions?.some(
        (p) => p.permission?.action === 'read' && p.permission?.resource === 'service_requests'
      )
    );

    let requesterFilter: string | undefined;
    if (isRequesterOnly && !hasGlobalRead) {
      requesterFilter = user.id;
    }

    return this.serviceRequestRepo.findByTenant(user.tenantId, {
      page: dto.page,
      limit: dto.limit,
      status: dto.status,
      serviceId: dto.serviceId,
      requesterId: requesterFilter ?? dto.requesterId,
      search: dto.search,
      sortBy: dto.sortBy,
      sortOrder: dto.sortOrder,
    });
  }

  async getServiceRequest(id: string, user: User): Promise<ServiceRequestResponseDto> {
    const sr = await this.serviceRequestRepo.findOne({
      where: { id },
      relations: ['service', 'requester'],
    });

    if (!sr) {
      throw new NotFoundException('Service request not found');
    }

    // RBAC: requester sees their own; others need global read
    const isRequester = sr.requesterId === user.id;
    const hasGlobalRead = user.roles?.some((r) =>
      r.permissions?.some(
        (p) => p.permission?.action === 'read' && p.permission?.resource === 'service_requests'
      )
    );

    if (!isRequester && !hasGlobalRead) {
      throw new ForbiddenException('You can only view your own service requests');
    }

    return this.mapServiceRequestToResponse(sr);
  }

  // ------------------------------------------------------------------
  // Approve / Reject Service Request
  // ------------------------------------------------------------------
  async approveServiceRequest(
    id: string,
    dto: ApproveServiceRequestDto,
    approver: User
  ): Promise<{ success: boolean; decision: string }> {
    const sr = await this.serviceRequestRepo.findOne({
      where: { id },
    });

    if (!sr) {
      throw new NotFoundException('Service request not found');
    }

    if (sr.status !== ServiceRequestStatus.SUBMITTED) {
      throw new BadRequestException(
        `Only submitted requests can be approved/rejected (current: ${sr.status})`
      );
    }

    // RBAC: approver must be manager/admin or fulfillment group member
    const canApprove =
      approver.roles?.some((r) => r.name === 'admin') ||
      approver.roles?.some((r) => r.name === 'manager') ||
      approver.roles?.some((r) =>
        r.permissions?.some(
          (p) => p.permission?.action === 'approve' && p.permission?.resource === 'service_requests'
        )
      );

    if (!canApprove) {
      throw new ForbiddenException('You are not authorized to approve this service request');
    }

    sr.status = dto.decision;

    if (dto.decision === ServiceRequestStatus.REJECTED) {
      sr.rejectionReason = dto.rejectionReason ?? dto.comments;
    } else {
      sr.approvedById = approver.id;
      sr.approvedAt = new Date();
    }

    await this.serviceRequestRepo.save(sr);

    this.logger.log(`Service request ${sr.id} ${dto.decision} by ${approver.email}`);

    return { success: true, decision: dto.decision };
  }

  // ------------------------------------------------------------------
  // Fulfill Service Request
  // ------------------------------------------------------------------
  async fulfillServiceRequest(
    id: string,
    dto: FulfillServiceRequestDto,
    fulfiller: User
  ): Promise<{ success: boolean }> {
    const sr = await this.serviceRequestRepo.findOne({
      where: { id },
    });

    if (!sr) {
      throw new NotFoundException('Service request not found');
    }

    if (
      sr.status !== ServiceRequestStatus.APPROVED &&
      sr.status !== ServiceRequestStatus.IN_FULFILLMENT
    ) {
      throw new BadRequestException(
        `Only approved or in_fulfillment requests can be fulfilled (current: ${sr.status})`
      );
    }

    // RBAC: fulfillment group members or admin/manager
    const canFulfill =
      userHasRole(fulfiller, ['admin', 'manager']) ||
      fulfiller.roles?.some((r) =>
        r.permissions?.some(
          (p) => p.permission?.action === 'fulfill' && p.permission?.resource === 'service_requests'
        )
      );

    if (!canFulfill) {
      throw new ForbiddenException('You are not authorized to fulfill this service request');
    }

    sr.status = ServiceRequestStatus.COMPLETED;
    sr.fulfillmentNotes = dto.fulfillmentNotes ?? undefined;

    await this.serviceRequestRepo.save(sr);

    this.logger.log(`Service request ${sr.id} completed by ${fulfiller.email}`);

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Cancel Service Request
  // ------------------------------------------------------------------
  async cancelServiceRequest(id: string, user: User): Promise<{ success: boolean }> {
    const sr = await this.serviceRequestRepo.findOne({
      where: { id },
    });

    if (!sr) {
      throw new NotFoundException('Service request not found');
    }

    // Only requester can cancel their own pending requests
    if (sr.requesterId !== user.id) {
      throw new ForbiddenException('You can only cancel your own service requests');
    }

    if (
      sr.status !== ServiceRequestStatus.SUBMITTED &&
      sr.status !== ServiceRequestStatus.APPROVED
    ) {
      throw new BadRequestException(`Cannot cancel request in ${sr.status} status`);
    }

    sr.status = ServiceRequestStatus.CANCELLED;

    await this.serviceRequestRepo.save(sr);

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Dashboard Stats
  // ------------------------------------------------------------------
  async getDashboardStats(tenantId: string) {
    return this.serviceRequestRepo.countByStatus(tenantId);
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private validateFormData(
    schema: Record<string, unknown>,
    formData: Record<string, unknown>
  ): void {
    const fields = Array.isArray(schema?.fields) ? schema.fields : [];

    for (const field of fields) {
      const fieldName = (field as Record<string, unknown>).name as string;
      const isRequired = (field as Record<string, unknown>).required === true;

      if (isRequired && !(fieldName in formData)) {
        throw new BadRequestException(`Required field missing: ${fieldName}`);
      }
    }
  }

  private mapServiceToResponse(service: Service): ServiceResponseDto {
    return {
      id: service.id,
      tenantId: service.tenantId,
      name: service.name,
      slug: service.slug,
      description: service.description,
      category: service.category,
      fulfillmentGroup: service.fulfillmentGroup,
      costCenter: service.costCenter ?? null,
      formSchema: service.formSchema,
      requiresApproval: service.requiresApproval,
      isActive: service.isActive,
      createdAt: service.createdAt.toISOString(),
      updatedAt: service.updatedAt.toISOString(),
    };
  }

  private mapServiceRequestToResponse(sr: ServiceRequest): ServiceRequestResponseDto {
    return {
      id: sr.id,
      serviceId: sr.serviceId,
      serviceName: sr.service?.name ?? 'Unknown',
      formData: sr.formData,
      status: sr.status,
      requester: {
        id: sr.requester?.id ?? '',
        name: sr.requester?.fullName ?? 'Unknown',
      },
      approvedBy: sr.approvedBy ? { id: sr.approvedBy.id, name: sr.approvedBy.fullName } : null,
      approvedAt: sr.approvedAt?.toISOString() ?? null,
      rejectionReason: sr.rejectionReason ?? null,
      fulfillmentNotes: sr.fulfillmentNotes ?? null,
      createdAt: sr.createdAt.toISOString(),
      updatedAt: sr.updatedAt.toISOString(),
    };
  }
}

function userHasRole(user: User, roles: string[]): boolean {
  const userRoleNames = (user.roles ?? []).map((r) => r.name);
  return roles.some((role) => userRoleNames.includes(role));
}
