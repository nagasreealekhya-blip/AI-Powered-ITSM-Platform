/**
 * Problems Controller — REST API for problem management.
 * Endpoints: create, list, get, update, link/unlink incident, convert to known error, dashboard.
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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProblemService } from './services/problem.service';
import { CreateProblemDto } from './dto/create-problem.dto';
import { UpdateProblemDto } from './dto/update-problem.dto';
import { LinkIncidentDto } from './dto/link-incident.dto';
import { ProblemResponseDto } from './dto/problem-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';

@ApiTags('problems')
@ApiBearerAuth('access-token')
@Controller('problems')
export class ProblemsController {
  constructor(private readonly service: ProblemService) {}

  // ------------------------------------------------------------------
  // Create Problem
  // ------------------------------------------------------------------
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('problems:create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new problem record' })
  @ApiResponse({ status: 201, type: ProblemResponseDto })
  async create(
    @Body() dto: CreateProblemDto,
    @CurrentUser() user: User
  ): Promise<ProblemResponseDto> {
    return this.service.create(dto, user);
  }

  // ------------------------------------------------------------------
  // List Problems
  // ------------------------------------------------------------------
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('problems:read')
  @ApiOperation({ summary: 'List problems with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated problem list' })
  async list(
    @Query()
    query: {
      page?: number;
      limit?: number;
      status?: string;
      severity?: string;
      search?: string;
    },
    @CurrentUser() user: User
  ) {
    return this.service.list(query, user);
  }

  // ------------------------------------------------------------------
  // Get Problem by ID
  // ------------------------------------------------------------------
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('problems:read')
  @ApiOperation({ summary: 'Get problem by ID with linked incidents' })
  @ApiResponse({ status: 200, type: ProblemResponseDto })
  async findOne(@Param('id') id: string, @CurrentUser() user: User): Promise<ProblemResponseDto> {
    return this.service.findOne(id, user);
  }

  // ------------------------------------------------------------------
  // Update Problem
  // ------------------------------------------------------------------
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('problems:update')
  @ApiOperation({ summary: 'Update problem (root cause, workaround, status)' })
  @ApiResponse({ status: 200, type: ProblemResponseDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateProblemDto,
    @CurrentUser() user: User
  ): Promise<ProblemResponseDto> {
    return this.service.update(id, dto, user);
  }

  // ------------------------------------------------------------------
  // Link Incident to Problem
  // ------------------------------------------------------------------
  @Post(':id/incidents/link')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('problems:update')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Link an incident to this problem' })
  @ApiResponse({ status: 201, description: 'Incident linked' })
  async linkIncident(
    @Param('id') id: string,
    @Body() dto: LinkIncidentDto,
    @CurrentUser() user: User
  ): Promise<{ success: boolean; linkId: string }> {
    return this.service.linkIncident(id, dto, user);
  }

  // ------------------------------------------------------------------
  // Unlink Incident from Problem
  // ------------------------------------------------------------------
  @Delete(':id/incidents/:incidentId/unlink')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('problems:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unlink an incident from this problem' })
  @ApiResponse({ status: 200, description: 'Incident unlinked' })
  async unlinkIncident(
    @Param('id') id: string,
    @Param('incidentId') incidentId: string,
    @CurrentUser() user: User
  ): Promise<{ success: boolean }> {
    return this.service.unlinkIncident(id, incidentId, user);
  }

  // ------------------------------------------------------------------
  // Get Linked Incidents
  // ------------------------------------------------------------------
  @Get(':id/incidents')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('problems:read')
  @ApiOperation({ summary: 'Get incidents linked to this problem' })
  @ApiResponse({ status: 200, description: 'List of linked incidents' })
  async getLinkedIncidents(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.getLinkedIncidents(id, user);
  }

  // ------------------------------------------------------------------
  // Convert to Known Error
  // ------------------------------------------------------------------
  @Post(':id/convert-to-known-error')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('problems:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Convert problem to known error' })
  @ApiResponse({ status: 200, description: 'Problem converted to known error' })
  async convertToKnownError(
    @Param('id') id: string,
    @Body() body: { errorSummary: string; kbArticleId?: string },
    @CurrentUser() user: User
  ): Promise<{ success: boolean; knownErrorId: string }> {
    return this.service.convertToKnownError(id, body, user);
  }

  // ------------------------------------------------------------------
  // Problem Dashboard Stats
  // ------------------------------------------------------------------
  @Get('dashboard/stats')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('problems:read')
  @ApiOperation({ summary: 'Get problem dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Problem counts by status' })
  async getDashboardStats(@CurrentUser() user: User) {
    return this.service.getDashboardStats(user);
  }
}
