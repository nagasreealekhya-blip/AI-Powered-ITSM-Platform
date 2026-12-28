/**
 * SLA Controller — SLA policy management, breach tracking, and dashboard metrics.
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
import { SLAService } from './services/sla.service';
import { CreateSLAPolicyDto } from './dto/create-sla-policy.dto';
import { UpdateSLAPolicyDto } from './dto/update-sla-policy.dto';
import { SLAPolicyResponseDto } from './dto/sla-policy-response.dto';
import { SLABreachResponseDto } from './dto/sla-breach-response.dto';
import { SLAMetricsDto } from './dto/sla-metrics.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';

@ApiTags('sla')
@ApiBearerAuth('access-token')
@Controller('sla')
export class SLAController {
  constructor(private readonly service: SLAService) {}

  // ------------------------------------------------------------------
  // SLA Policy CRUD
  // ------------------------------------------------------------------
  @Post('policies')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('sla:configure')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an SLA policy' })
  @ApiResponse({ status: 201, type: SLAPolicyResponseDto })
  async createPolicy(
    @Body() dto: CreateSLAPolicyDto,
    @CurrentUser() user: User,
  ): Promise<SLAPolicyResponseDto> {
    return this.service.createPolicy(dto, user.tenantId);
  }

  @Get('policies')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('sla:configure')
  @ApiOperation({ summary: 'List SLA policies for tenant' })
  @ApiResponse({ status: 200, type: [SLAPolicyResponseDto] })
  async getPolicies(@CurrentUser() user: User): Promise<SLAPolicyResponseDto[]> {
    return this.service.getPolicies(user.tenantId);
  }

  @Get('policies/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('sla:configure')
  @ApiOperation({ summary: 'Get SLA policy by ID' })
  @ApiResponse({ status: 200, type: SLAPolicyResponseDto })
  async getPolicy(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<SLAPolicyResponseDto> {
    return this.service.getPolicy(id, user.tenantId);
  }

  @Patch('policies/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('sla:configure')
  @ApiOperation({ summary: 'Update SLA policy' })
  @ApiResponse({ status: 200, type: SLAPolicyResponseDto })
  async updatePolicy(
    @Param('id') id: string,
    @Body() dto: UpdateSLAPolicyDto,
    @CurrentUser() user: User,
  ): Promise<SLAPolicyResponseDto> {
    return this.service.updatePolicy(id, dto, user.tenantId);
  }

  @Delete('policies/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('sla:configure')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete SLA policy' })
  @ApiResponse({ status: 200, description: 'Policy deleted' })
  async deletePolicy(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean }> {
    return this.service.deletePolicy(id, user.tenantId);
  }

  // ------------------------------------------------------------------
  // SLA Breach Detection & Management
  // ------------------------------------------------------------------
  @Post('breaches/detect')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('sla:configure')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run SLA breach detection (manual trigger)' })
  @ApiResponse({ status: 200, type: [SLABreachResponseDto] })
  async detectBreaches(@CurrentUser() user: User): Promise<SLABreachResponseDto[]> {
    return this.service.detectBreaches(user.tenantId);
  }

  @Get('breaches')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('sla:configure')
  @ApiOperation({ summary: 'List SLA breaches' })
  @ApiResponse({ status: 200, type: [SLABreachResponseDto] })
  async getBreaches(
    @CurrentUser() user: User,
    @Query('escalatedOnly') escalatedOnly: string = 'false',
  ): Promise<SLABreachResponseDto[]> {
    return this.service.getBreaches(user.tenantId, escalatedOnly === 'true');
  }

  @Post('breaches/:id/escalate')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('sla:configure')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Escalate an SLA breach' })
  @ApiResponse({ status: 200, description: 'Breach escalated' })
  async escalateBreach(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean; escalatedTo: string }> {
    return this.service.escalateBreach(id, user.tenantId);
  }

  // ------------------------------------------------------------------
  // SLA Metrics Dashboard
  // ------------------------------------------------------------------
  @Get('metrics')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('sla:configure')
  @ApiOperation({ summary: 'Get SLA compliance metrics for dashboard' })
  @ApiResponse({ status: 200, type: SLAMetricsDto })
  async getMetrics(@CurrentUser() user: User): Promise<SLAMetricsDto> {
    return this.service.getMetrics(user.tenantId);
  }
}
