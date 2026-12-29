/**
 * Changes Controller — REST API for change management.
 * Endpoints: create, list, get, update, approve/reject, assign manager,
 * implement, complete, post-implementation review, calendar, dashboard.
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ChangeService } from './services/change.service';
import { CreateChangeRequestDto } from './dto/create-change-request.dto';
import { UpdateChangeRequestDto } from './dto/update-change-request.dto';
import { ChangeRequestResponseDto } from './dto/change-request-response.dto';
import { ApproveChangeDto } from './dto/approve-change.dto';
import { PostImplementationReviewDto } from './dto/post-implementation-review.dto';
import { ListChangeRequestsDto } from './dto/list-change-requests.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';
import { ChangeStatus } from './enums/change-status.enum';

@ApiTags('changes')
@ApiBearerAuth('access-token')
@Controller('changes')
export class ChangesController {
  constructor(private readonly service: ChangeService) {}

  // ------------------------------------------------------------------
  // Create Change Request
  // ------------------------------------------------------------------
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new change request' })
  @ApiResponse({ status: 201, type: ChangeRequestResponseDto })
  async create(
    @Body() dto: CreateChangeRequestDto,
    @CurrentUser() user: User
  ): Promise<ChangeRequestResponseDto> {
    return this.service.create(dto, user);
  }

  // ------------------------------------------------------------------
  // List Change Requests
  // ------------------------------------------------------------------
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('changes:read')
  @ApiOperation({ summary: 'List change requests with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated change request list' })
  async list(@Query() dto: ListChangeRequestsDto, @CurrentUser() user: User) {
    return this.service.list(dto, user);
  }

  // ------------------------------------------------------------------
  // Get Change Request by ID
  // ------------------------------------------------------------------
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('changes:read')
  @ApiOperation({ summary: 'Get change request by ID with approvals' })
  @ApiResponse({ status: 200, type: ChangeRequestResponseDto })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: User
  ): Promise<ChangeRequestResponseDto> {
    return this.service.findOne(id, user);
  }

  // ------------------------------------------------------------------
  // Update Change Request
  // ------------------------------------------------------------------
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:update')
  @ApiOperation({ summary: 'Update change request' })
  @ApiResponse({ status: 200, type: ChangeRequestResponseDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateChangeRequestDto,
    @CurrentUser() user: User
  ): Promise<ChangeRequestResponseDto> {
    return this.service.update(id, dto, user);
  }

  // ------------------------------------------------------------------
  // Assign Change Manager
  // ------------------------------------------------------------------
  @Patch(':id/manager')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('changes:update')
  @ApiOperation({ summary: 'Assign change manager' })
  @ApiResponse({ status: 200, description: 'Change manager assigned' })
  async assignChangeManager(
    @Param('id') id: string,
    @Body() body: { changeManagerId: string },
    @CurrentUser() user: User
  ): Promise<{ success: boolean }> {
    return this.service.assignChangeManager(id, body.changeManagerId, user);
  }

  // ------------------------------------------------------------------
  // Submit Change (draft → submitted)
  // ------------------------------------------------------------------
  @Post(':id/submit')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit change request for approval' })
  @ApiResponse({ status: 200, description: 'Change submitted' })
  async submit(@Param('id') id: string, @CurrentUser() user: User): Promise<{ success: boolean }> {
    await this.service.update(id, { status: ChangeStatus.SUBMITTED }, user);
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Approve / Reject Change
  // ------------------------------------------------------------------
  @Post(':id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve or reject a change request' })
  @ApiResponse({ status: 200, description: 'Change approved or rejected' })
  async approve(
    @Param('id') id: string,
    @Body() dto: ApproveChangeDto,
    @CurrentUser() user: User
  ): Promise<{ success: boolean; decision: string }> {
    return this.service.approve(id, dto, user);
  }

  // ------------------------------------------------------------------
  // Implement Change
  // ------------------------------------------------------------------
  @Post(':id/implement')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark change as implemented' })
  @ApiResponse({ status: 200, description: 'Change implemented' })
  async implement(
    @Param('id') id: string,
    @CurrentUser() user: User
  ): Promise<{ success: boolean }> {
    return this.service.implement(id, user);
  }

  // ------------------------------------------------------------------
  // Complete Change (close or fail)
  // ------------------------------------------------------------------
  @Post(':id/complete')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete change (close or mark failed)' })
  @ApiResponse({ status: 200, description: 'Change completed' })
  async complete(
    @Param('id') id: string,
    @Body() body: { status: ChangeStatus; actualEnd?: string },
    @CurrentUser() user: User
  ): Promise<{ success: boolean }> {
    return this.service.complete(id, body, user);
  }

  // ------------------------------------------------------------------
  // Post-Implementation Review
  // ------------------------------------------------------------------
  @Post(':id/review')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('changes:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add post-implementation review' })
  @ApiResponse({ status: 200, description: 'Review added' })
  async postImplementationReview(
    @Param('id') id: string,
    @Body() dto: PostImplementationReviewDto,
    @CurrentUser() user: User
  ): Promise<{ success: boolean }> {
    return this.service.postImplementationReview(id, dto, user);
  }

  // ------------------------------------------------------------------
  // Change Calendar
  // ------------------------------------------------------------------
  @Get('calendar')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('changes:read')
  @ApiOperation({ summary: 'Get change calendar for date range' })
  @ApiResponse({ status: 200, description: 'Changes in date range' })
  async getCalendar(
    @Query('start') start: string,
    @Query('end') end: string,
    @CurrentUser() user: User
  ) {
    const startDate = start ? new Date(start) : new Date();
    const endDate = end ? new Date(end) : new Date();
    endDate.setDate(endDate.getDate() + 30); // default 30-day window

    return this.service.getCalendar(user.tenantId, startDate, endDate);
  }

  // ------------------------------------------------------------------
  // Change Dashboard Stats
  // ------------------------------------------------------------------
  @Get('dashboard/stats')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('changes:read')
  @ApiOperation({ summary: 'Get change dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Change counts by status' })
  async getDashboardStats(@CurrentUser() user: User) {
    return this.service.getDashboardStats(user.tenantId);
  }
}
