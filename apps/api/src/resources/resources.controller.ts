import {
  Body,
  Controller,
  Delete,
  Get,
  MethodNotAllowedException,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ResourcesService } from './resources.service';
import { getResource } from './resource.registry';
import { CurrentUser } from '../common/decorators';
import type { AuthUser } from '../common/auth-user';

@ApiTags('resources')
@ApiBearerAuth()
@Controller('resources')
export class ResourcesController {
  constructor(private readonly resources: ResourcesService) {}

  private meta(req: Request & { requestId?: string }) {
    return {
      ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip,
      userAgent: req.headers['user-agent'],
      requestId: req.requestId,
    };
  }

  @Get()
  @ApiOperation({ summary: 'List all available generic resources and their query fields' })
  index() {
    return this.resources.index();
  }

  @Get(':resource')
  @ApiOperation({ summary: 'List records of a resource (pagination, search, filters)' })
  list(
    @Param('resource') resource: string,
    @Query() query: any,
    @CurrentUser() user: AuthUser,
  ) {
    const config = getResource(resource);
    if (!config) throw new NotFoundException(`Unknown resource: ${resource}`);
    return this.resources.list(resource, config, query, user);
  }

  @Get(':resource/:id')
  @ApiOperation({ summary: 'Get a single resource record' })
  findOne(
    @Param('resource') resource: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const config = getResource(resource);
    if (!config) throw new NotFoundException(`Unknown resource: ${resource}`);
    return this.resources.findOne(resource, config, id, user);
  }

  @Post(':resource')
  @ApiOperation({ summary: 'Create a resource record' })
  create(
    @Param('resource') resource: string,
    @Body() body: any,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const config = getResource(resource);
    if (!config) throw new NotFoundException(`Unknown resource: ${resource}`);
    if (config.readonly) throw new MethodNotAllowedException(`${resource} is read-only`);
    return this.resources.create(resource, config, body, user, this.meta(req as any));
  }

  @Patch(':resource/:id')
  @Put(':resource/:id')
  @ApiOperation({ summary: 'Update a resource record' })
  update(
    @Param('resource') resource: string,
    @Param('id') id: string,
    @Body() body: any,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const config = getResource(resource);
    if (!config) throw new NotFoundException(`Unknown resource: ${resource}`);
    if (config.readonly) throw new MethodNotAllowedException(`${resource} is read-only`);
    return this.resources.update(resource, config, id, body, user, this.meta(req as any));
  }

  @Delete(':resource/:id')
  @ApiOperation({ summary: 'Delete (or soft-delete) a resource record' })
  remove(
    @Param('resource') resource: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const config = getResource(resource);
    if (!config) throw new NotFoundException(`Unknown resource: ${resource}`);
    if (config.readonly) throw new MethodNotAllowedException(`${resource} is read-only`);
    return this.resources.remove(resource, config, id, user, this.meta(req as any));
  }
}
