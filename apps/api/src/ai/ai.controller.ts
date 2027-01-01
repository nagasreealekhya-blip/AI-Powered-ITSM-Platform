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
    return this.ai.triage(body ?? {}, user);
  }

  @Post('troubleshoot')
  @ApiOperation({ summary: 'Guided troubleshooting with KB citations' })
  troubleshoot(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.troubleshoot(body ?? {}, user);
  }

  @Post('root-cause')
  @ApiOperation({ summary: 'Root-cause analysis across related incidents' })
  rootCause(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.rootCause(body ?? {}, user);
  }

  @Post('knowledge-chat')
  @ApiOperation({ summary: 'RAG knowledge assistant with citations' })
  knowledgeChat(@Body() body: { message: string; history?: any[] }, @CurrentUser() user: AuthUser) {
    return this.ai.knowledgeChat(body ?? { message: '' }, user);
  }

  @Post('draft-reply')
  @ApiOperation({ summary: 'Draft a customer-facing reply' })
  draftReply(@Body() body: { incidentId: string; tone?: string }, @CurrentUser() user: AuthUser) {
    return this.ai.draftReply(body ?? { incidentId: '' }, user);
  }

  @Post('duplicates')
  @ApiOperation({ summary: 'Detect duplicate incidents by semantic similarity' })
  duplicates(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.detectDuplicates(body ?? {}, user);
  }

  @Post('insights')
  @ApiOperation({ summary: 'Operational insights and recommendations' })
  insights(@CurrentUser() user: AuthUser) {
    return this.ai.insights({}, user);
  }

  @Post('generate-kb')
  @ApiOperation({ summary: 'Generate a knowledge article draft' })
  generateKb(@Body() body: any, @CurrentUser() user: AuthUser) {
    return this.ai.generateKb(body ?? {}, user);
  }

  @Post('copilot')
  @ApiOperation({ summary: 'Conversational service-desk copilot' })
  copilot(@Body() body: { message: string; history?: any[] }, @CurrentUser() user: AuthUser) {
    return this.ai.copilot(body ?? { message: '' }, user);
  }
}
