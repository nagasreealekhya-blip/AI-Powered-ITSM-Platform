import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@resolveiq/shared';
import { RequestsService } from './requests.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/auth-user';
import { ApprovalDecisionDto, DecisionCommentDto, FulfillRequestDto, RequestCommentDto } from './dto/requests.dto';

@ApiTags('requests')
@ApiBearerAuth()
@Controller('requests')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Request detail with comments and approvals (scoped)' })
  detail(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.requests.detail(id, user);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Submit a draft request (starts approval if the service requires it)' })
  submit(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.requests.submit(id, user);
  }

  @Post(':id/approve')
  @RequirePermissions(Permissions.REQUEST_APPROVE)
  @ApiOperation({ summary: 'Approve a service request' })
  approve(@Param('id') id: string, @Body() dto: DecisionCommentDto, @CurrentUser() user: AuthUser) {
    return this.requests.decideRequest(id, 'APPROVED', dto.comment, user);
  }

  @Post(':id/reject')
  @RequirePermissions(Permissions.REQUEST_APPROVE)
  @ApiOperation({ summary: 'Reject a service request' })
  reject(@Param('id') id: string, @Body() dto: DecisionCommentDto, @CurrentUser() user: AuthUser) {
    return this.requests.decideRequest(id, 'REJECTED', dto.comment, user);
  }

  @Post(':id/fulfill')
  @RequirePermissions(Permissions.REQUEST_FULFILL)
  @ApiOperation({ summary: 'Mark an approved request as fulfilled' })
  fulfill(@Param('id') id: string, @Body() dto: FulfillRequestDto, @CurrentUser() user: AuthUser) {
    return this.requests.fulfill(id, dto.notes, user);
  }

  @Post(':id/comments')
  @ApiOperation({ summary: 'Add a public comment or staff-only internal note to a request' })
  comment(@Param('id') id: string, @Body() dto: RequestCommentDto, @CurrentUser() user: AuthUser) {
    return this.requests.addComment(id, dto.body, dto.visibility, user);
  }
}

@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly requests: RequestsService) {}

  @Post(':id/decide')
  @RequirePermissions(Permissions.REQUEST_APPROVE)
  @ApiOperation({ summary: 'Approve or reject a polymorphic approval (request or change)' })
  decide(@Param('id') id: string, @Body() dto: ApprovalDecisionDto, @CurrentUser() user: AuthUser) {
    return this.requests.decideApproval(id, dto.decision, dto.comment, user);
  }
}
