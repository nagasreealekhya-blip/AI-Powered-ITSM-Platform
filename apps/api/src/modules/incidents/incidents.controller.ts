/**
 * Incidents Controller — REST API for incident ticket management.
 * Endpoints: create, list, get, update, comment, attachment.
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
  UploadedFile,
  UseInterceptors,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { IncidentsService } from './incidents.service';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';
import { ListIncidentsDto } from './dto/list-incidents.dto';
import { AddCommentDto } from './dto/add-comment.dto';
import { IncidentResponseDto } from './dto/incident-response.dto';
import { PaginatedIncidentResponseDto } from './dto/paginated-incident-response.dto';
import { TicketComment } from './entities/ticket-comment.entity';
import { TicketCategory } from './entities/ticket-category.entity';
import { TicketPriority } from './entities/ticket-priority.entity';
import { TicketAttachment } from './entities/ticket-attachment.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';

@ApiTags('incidents')
@ApiBearerAuth('access-token')
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly service: IncidentsService) {}

  // ------------------------------------------------------------------
  // Create Ticket
  // ------------------------------------------------------------------
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('tickets:create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new incident ticket' })
  @ApiResponse({ status: 201, type: IncidentResponseDto })
  async create(
    @Body() dto: CreateIncidentDto,
    @CurrentUser() user: User,
  ): Promise<IncidentResponseDto> {
    return this.service.create(dto, user);
  }

  // ------------------------------------------------------------------
  // List Tickets
  // ------------------------------------------------------------------
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('tickets:read')
  @ApiOperation({ summary: 'List tickets with filtering and pagination' })
  @ApiResponse({ status: 200, type: PaginatedIncidentResponseDto })
  async list(
    @Query() dto: ListIncidentsDto,
    @CurrentUser() user: User,
  ): Promise<PaginatedIncidentResponseDto> {
    return this.service.list(dto, user);
  }

  // ------------------------------------------------------------------
  // Get Ticket by ID
  // ------------------------------------------------------------------
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('tickets:read')
  @ApiOperation({ summary: 'Get ticket by ID with full history' })
  @ApiResponse({ status: 200, type: IncidentResponseDto })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<IncidentResponseDto> {
    return this.service.findOne(id, user);
  }

  // ------------------------------------------------------------------
  // Update Ticket
  // ------------------------------------------------------------------
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('tickets:update')
  @ApiOperation({ summary: 'Update ticket (status, priority, assignee, etc.)' })
  @ApiResponse({ status: 200, type: IncidentResponseDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateIncidentDto,
    @CurrentUser() user: User,
  ): Promise<IncidentResponseDto> {
    return this.service.update(id, dto, user);
  }

  // ------------------------------------------------------------------
  // List Categories (dropdown lookup)
  // ------------------------------------------------------------------
  @Get('categories')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('tickets:read')
  @ApiOperation({ summary: 'List active ticket categories for a tenant' })
  @ApiResponse({ status: 200, type: [TicketCategory] })
  async listCategories(
    @CurrentUser() user: User,
  ): Promise<TicketCategory[]> {
    return this.service.getCategories(user.tenantId);
  }

  // ------------------------------------------------------------------
  // List Priorities (dropdown lookup)
  // ------------------------------------------------------------------
  @Get('priorities')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('tickets:read')
  @ApiOperation({ summary: 'List active ticket priorities for a tenant' })
  @ApiResponse({ status: 200, type: [TicketPriority] })
  async listPriorities(
    @CurrentUser() user: User,
  ): Promise<TicketPriority[]> {
    return this.service.getPriorities(user.tenantId);
  }

  // ------------------------------------------------------------------
  // Add Comment
  // ------------------------------------------------------------------
  @Post(':id/comments')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('tickets:update')
  @ApiOperation({ summary: 'Add public comment or internal note to ticket' })
  @ApiResponse({ status: 201, type: TicketComment })
  async addComment(
    @Param('id') id: string,
    @Body() dto: AddCommentDto,
    @CurrentUser() user: User,
  ): Promise<TicketComment> {
    return this.service.addComment(id, dto, user);
  }

  // ------------------------------------------------------------------
  // Upload Attachment
  // ------------------------------------------------------------------
  @Post(':id/attachments')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('tickets:update')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload attachment to ticket (max 25MB, virus scanned)' })
  @ApiResponse({ status: 201, type: TicketAttachment })
  async uploadAttachment(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
  ): Promise<TicketAttachment> {
    if (!file) {
      throw new NotFoundException('No file uploaded');
    }
    return this.service.uploadAttachment(id, file, user);
  }
}
