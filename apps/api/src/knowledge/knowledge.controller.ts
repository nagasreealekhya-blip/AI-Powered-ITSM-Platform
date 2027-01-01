import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@resolveiq/shared';
import { KnowledgeService, type UpdateArticleInput } from './knowledge.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/auth-user';

@ApiTags('knowledge')
@ApiBearerAuth()
@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Patch('articles/:id')
  @RequirePermissions(Permissions.KB_CREATE)
  @ApiOperation({ summary: 'Update an article and snapshot the previous version' })
  update(
    @Param('id') id: string,
    @Body() body: UpdateArticleInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.knowledge.updateArticle(id, body, user);
  }

  @Get('articles/:id/versions')
  @RequirePermissions(Permissions.KB_CREATE)
  @ApiOperation({ summary: 'List an article’s saved versions' })
  versions(@Param('id') id: string) {
    return this.knowledge.versions(id);
  }
}
