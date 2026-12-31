import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@resolveiq/shared';
import { AiService } from './ai.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/auth-user';

@ApiTags('ai')
@ApiBearerAuth()
@RequirePermissions(Permissions.AI_USE)
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('providers')
  @ApiOperation({ summary: 'List AI providers and their health' })
  providers() {
    return this.ai.providers();
  }

  @Post('triage')
  @ApiOperation({ summary: 'Classify category, priority and suggested assignee' })
  triage(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.triage(body ?? {}, user.id);
  }

  @Post('troubleshoot')
  @ApiOperation({ summary: 'Guided troubleshooting with KB citations' })
  troubleshoot(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.troubleshoot(body ?? {}, user.id);
  }

  @Post('root-cause')
  @ApiOperation({ summary: 'Root-cause analysis across related incidents' })
  rootCause(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.rootCause(body ?? {}, user.id);
  }

  @Post('knowledge-chat')
  @ApiOperation({ summary: 'RAG knowledge assistant with citations' })
  knowledgeChat(@Body() body: { message: string; history?: any[] }, @CurrentUser() user: AuthUser) {
    return this.ai.knowledgeChat(body ?? { message: '' }, user.id);
  }

  @Post('draft-reply')
  @ApiOperation({ summary: 'Draft a customer-facing reply' })
  draftReply(@Body() body: { incidentId: string; tone?: string }, @CurrentUser() user: AuthUser) {
    return this.ai.draftReply(body ?? { incidentId: '' }, user.id);
  }

  @Post('duplicates')
  @ApiOperation({ summary: 'Detect duplicate incidents by semantic similarity' })
  duplicates(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.detectDuplicates(body ?? {}, user.id);
  }

  @Post('insights')
  @ApiOperation({ summary: 'Operational insights and recommendations' })
  insights(@CurrentUser() user: AuthUser) {
    return this.ai.insights({}, user.id);
  }

  @Post('generate-kb')
  @ApiOperation({ summary: 'Generate a knowledge article draft' })
  generateKb(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.generateKb(body ?? {}, user.id);
  }

  @Post('copilot')
  @ApiOperation({ summary: 'Conversational service-desk copilot' })
  copilot(@Body() body: { message: string; history?: any[] }, @CurrentUser() user: AuthUser) {
    return this.ai.copilot(body ?? { message: '' }, user.id);
  }
}
