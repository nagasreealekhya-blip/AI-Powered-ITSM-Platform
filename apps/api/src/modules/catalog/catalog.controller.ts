/**
 * Catalog Controller — REST API for service catalog.
 * Endpoints: service CRUD, categories, service requests, approve/reject, fulfill, cancel, dashboard.
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CatalogService } from './services/catalog.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ServiceResponseDto } from './dto/service-response.dto';
import { CreateServiceRequestDto } from './dto/create-service-request.dto';
import { ServiceRequestResponseDto } from './dto/service-request-response.dto';
import { ApproveServiceRequestDto } from './dto/approve-service-request.dto';
import { FulfillServiceRequestDto } from './dto/fulfill-service-request.dto';
import { ListServicesDto } from './dto/list-services.dto';
import { ListServiceRequestsDto } from './dto/list-service-requests.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';

@ApiTags('catalog')
@ApiBearerAuth('access-token')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly service: CatalogService) {}

  // ------------------------------------------------------------------
  // Service CRUD
  // ------------------------------------------------------------------
  @Post('services')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('catalog:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new service catalog offering' })
  @ApiResponse({ status: 201, type: ServiceResponseDto })
  async createService(
    @Body() dto: CreateServiceDto,
    @CurrentUser() user: User,
  ): Promise<ServiceResponseDto> {
    return this.service.createService(dto, user.tenantId);
  }

  @Get('services')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('catalog:read')
  @ApiOperation({ summary: 'List services with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated service list' })
  async getServices(
    @Query() dto: ListServicesDto,
    @CurrentUser() user: User,
  ) {
    return this.service.getServices(dto, user.tenantId);
  }

  @Get('services/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('catalog:read')
  @ApiOperation({ summary: 'Get service by ID' })
  @ApiResponse({ status: 200, type: ServiceResponseDto })
  async getService(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<ServiceResponseDto> {
    return this.service.getService(id, user.tenantId);
  }

  @Patch('services/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('catalog:manage')
  @ApiOperation({ summary: 'Update a service catalog offering' })
  @ApiResponse({ status: 200, type: ServiceResponseDto })
  async updateService(
    @Param('id') id: string,
    @Body() dto: UpdateServiceDto,
    @CurrentUser() user: User,
  ): Promise<ServiceResponseDto> {
    return this.service.updateService(id, dto, user.tenantId);
  }

  @Delete('services/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('catalog:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a service catalog offering' })
  @ApiResponse({ status: 200, description: 'Service deleted' })
  async deleteService(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean }> {
    return this.service.deleteService(id, user.tenantId);
  }

  @Get('services/categories')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('catalog:read')
  @ApiOperation({ summary: 'Get distinct service categories' })
  @ApiResponse({ status: 200, description: 'List of categories' })
  async getServiceCategories(@CurrentUser() user: User): Promise<string[]> {
    return this.service.getServiceCategories(user.tenantId);
  }

  // ------------------------------------------------------------------
  // Service Requests
  // ------------------------------------------------------------------
  @Post('requests')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('service_requests:create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a service request' })
  @ApiResponse({ status: 201, type: ServiceRequestResponseDto })
  async submitServiceRequest(
    @Body() dto: CreateServiceRequestDto,
    @CurrentUser() user: User,
  ): Promise<ServiceRequestResponseDto> {
    return this.service.submitServiceRequest(dto, user);
  }

  @Get('requests')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('service_requests:read')
  @ApiOperation({ summary: 'List service requests with filtering' })
  @ApiResponse({ status: 200, description: 'Paginated service request list' })
  async getServiceRequests(
    @Query() dto: ListServiceRequestsDto,
    @CurrentUser() user: User,
  ) {
    return this.service.getServiceRequests(dto, user);
  }

  @Get('requests/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('service_requests:read')
  @ApiOperation({ summary: 'Get service request by ID' })
  @ApiResponse({ status: 200, type: ServiceRequestResponseDto })
  async getServiceRequest(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<ServiceRequestResponseDto> {
    return this.service.getServiceRequest(id, user);
  }

  @Post('requests/:id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('service_requests:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve or reject a service request' })
  @ApiResponse({ status: 200, description: 'Request approved or rejected' })
  async approveServiceRequest(
    @Param('id') id: string,
    @Body() dto: ApproveServiceRequestDto,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean; decision: string }> {
    return this.service.approveServiceRequest(id, dto, user);
  }

  @Post('requests/:id/fulfill')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('service_requests:fulfill')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark service request as completed' })
  @ApiResponse({ status: 200, description: 'Request fulfilled' })
  async fulfillServiceRequest(
    @Param('id') id: string,
    @Body() dto: FulfillServiceRequestDto,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean }> {
    return this.service.fulfillServiceRequest(id, dto, user);
  }

  @Post('requests/:id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('service_requests:create')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a service request' })
  @ApiResponse({ status: 200, description: 'Request cancelled' })
  async cancelServiceRequest(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean }> {
    return this.service.cancelServiceRequest(id, user);
  }

  // ------------------------------------------------------------------
  // Dashboard
  // ------------------------------------------------------------------
  @Get('dashboard/stats')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('service_requests:read')
  @ApiOperation({ summary: 'Get service request dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Request counts by status' })
  async getDashboardStats(@CurrentUser() user: User) {
    return this.service.getDashboardStats(user.tenantId);
  }
}
