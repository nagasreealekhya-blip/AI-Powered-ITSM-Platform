import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { IncidentsService } from './incidents.service';
import { CreateCommentDto, CreateIncidentDto, TransitionIncidentDto, UpdateIncidentDto } from './dto/incident.dto';
import { CurrentUser } from '../common/decorators';
import { incidentStorage } from '../common/upload.storage';
import { attachmentFileFilter } from '../common/upload.validation';
import { env } from '../config/env';
import type { AuthUser } from '../common/auth-user';

@ApiTags('incidents')
@ApiBearerAuth()
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new incident' })
  create(@Body() dto: CreateIncidentDto, @CurrentUser() user: AuthUser) {
    return this.incidents.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List incidents (scoped by role, filterable & paginated)' })
  list(@Query() query: any, @CurrentUser() user: AuthUser) {
    return this.incidents.list(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Incident detail with comments, history and attachments' })
  detail(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.incidents.detail(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update incident fields (status uses /transition)' })
  update(@Param('id') id: string, @Body() dto: UpdateIncidentDto, @CurrentUser() user: AuthUser) {
    return this.incidents.update(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete an incident (staff only)' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.incidents.remove(id, user);
  }

  @HttpCode(200)
  @Post(':id/transition')
  @ApiOperation({ summary: 'Move incident through the validated status workflow' })
  transition(@Param('id') id: string, @Body() dto: TransitionIncidentDto, @CurrentUser() user: AuthUser) {
    return this.incidents.transition(id, dto, user);
  }

  @Post(':id/comments')
  @ApiOperation({ summary: 'Add a public comment or internal note' })
  comment(@Param('id') id: string, @Body() dto: CreateCommentDto, @CurrentUser() user: AuthUser) {
    return this.incidents.addComment(id, dto, user);
  }

  @Post(':id/watch')
  @ApiOperation({ summary: 'Watch an incident' })
  watch(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.incidents.watch(id, user);
  }

  @Delete(':id/watch')
  @ApiOperation({ summary: 'Unwatch an incident' })
  unwatch(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.incidents.unwatch(id, user);
  }

  @Post(':id/attachments')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload an attachment to an incident' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: incidentStorage,
      limits: { fileSize: env.MAX_ATTACHMENT_SIZE_MB * 1024 * 1024 },
      fileFilter: attachmentFileFilter,
    }),
  )
  async upload(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthUser,
  ) {
    if (!file) throw new BadRequestException('A file is required under the "file" field');
    return this.incidents.addAttachment(id, file, user);
  }

  @Get('attachments/:attachmentId/download')
  @ApiOperation({ summary: 'Download an incident attachment (access-controlled)' })
  async download(
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const attachment = await this.incidents.getAttachment(attachmentId, user);
    // Serve strictly as a download; never let the browser render/sniff it.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${attachment.originalName.replace(/["\\]/g, '_')}"`);
    return res.download(attachment.path, attachment.originalName);
  }
}
