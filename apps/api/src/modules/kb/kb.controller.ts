/**
 * KB Controller — REST API for knowledge base.
 * Endpoints: article CRUD, search, feedback, AI generation from ticket,
 * categories, most viewed.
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
import { KBService } from './services/kb.service';
import { CreateKBArticleDto } from './dto/create-kb-article.dto';
import { UpdateKBArticleDto } from './dto/update-kb-article.dto';
import { KBArticleResponseDto } from './dto/kb-article-response.dto';
import { KBFeedbackDto } from './dto/kb-feedback.dto';
import { SearchKbDto } from './dto/search-kb.dto';
import { GenerateKBFromTicketDto } from './dto/generate-kb-from-ticket.dto';
import { CreateKBCategoryDto } from './dto/create-kb-category.dto';
import { KBCategoryResponseDto } from './dto/kb-category-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';

@ApiTags('kb')
@ApiBearerAuth('access-token')
@Controller('kb')
export class KBController {
  constructor(private readonly service: KBService) {}

  // ------------------------------------------------------------------
  // Article CRUD
  // ------------------------------------------------------------------
  @Post('articles')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('kb:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new KB article' })
  @ApiResponse({ status: 201, type: KBArticleResponseDto })
  async createArticle(
    @Body() dto: CreateKBArticleDto,
    @CurrentUser() user: User,
  ): Promise<KBArticleResponseDto> {
    return this.service.createArticle(dto, user);
  }

  @Get('articles')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('kb:read')
  @ApiOperation({ summary: 'Search and list KB articles' })
  @ApiResponse({ status: 200, description: 'Paginated article list' })
  async getArticles(
    @Query() dto: SearchKbDto,
    @CurrentUser() user: User,
  ) {
    return this.service.getArticles(dto, user.tenantId);
  }

  @Get('articles/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('kb:read')
  @ApiOperation({ summary: 'Get KB article by ID (increments view count)' })
  @ApiResponse({ status: 200, type: KBArticleResponseDto })
  async getArticle(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<KBArticleResponseDto> {
    return this.service.getArticle(id, user);
  }

  @Patch('articles/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('kb:manage')
  @ApiOperation({ summary: 'Update a KB article' })
  @ApiResponse({ status: 200, type: KBArticleResponseDto })
  async updateArticle(
    @Param('id') id: string,
    @Body() dto: UpdateKBArticleDto,
    @CurrentUser() user: User,
  ): Promise<KBArticleResponseDto> {
    return this.service.updateArticle(id, dto, user);
  }

  @Delete('articles/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('kb:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a KB article' })
  @ApiResponse({ status: 200, description: 'Article deleted' })
  async deleteArticle(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean }> {
    return this.service.deleteArticle(id, user);
  }

  // ------------------------------------------------------------------
  // Article Feedback
  // ------------------------------------------------------------------
  @Post('articles/:id/feedback')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('kb:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit feedback on a KB article' })
  @ApiResponse({ status: 200, description: 'Feedback recorded' })
  async submitFeedback(
    @Param('id') id: string,
    @Body() dto: KBFeedbackDto,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean; helpfulnessScore: number }> {
    return this.service.submitFeedback(id, dto, user);
  }

  // ------------------------------------------------------------------
  // AI-Assisted Article Generation
  // ------------------------------------------------------------------
  @Post('articles/generate-from-ticket')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('kb:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Generate KB article draft from a resolved ticket' })
  @ApiResponse({ status: 201, type: KBArticleResponseDto })
  async generateFromTicket(
    @Body() dto: GenerateKBFromTicketDto,
    @CurrentUser() user: User,
  ): Promise<KBArticleResponseDto> {
    return this.service.generateArticleFromTicket(dto, user);
  }

  // ------------------------------------------------------------------
  // Most Viewed Articles
  // ------------------------------------------------------------------
  @Get('articles/most-viewed')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('kb:read')
  @ApiOperation({ summary: 'Get most viewed KB articles' })
  @ApiResponse({ status: 200, description: 'Most viewed articles' })
  async getMostViewed(
    @Query('limit') limit: string = '10',
    @CurrentUser() user: User,
  ): Promise<KBArticleResponseDto[]> {
    return this.service.getMostViewed(user.tenantId, parseInt(limit, 10));
  }

  // ------------------------------------------------------------------
  // Categories
  // ------------------------------------------------------------------
  @Post('categories')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('kb:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a KB category' })
  @ApiResponse({ status: 201, type: KBCategoryResponseDto })
  async createCategory(
    @Body() dto: CreateKBCategoryDto,
    @CurrentUser() user: User,
  ): Promise<KBCategoryResponseDto> {
    return this.service.createCategory(dto, user.tenantId);
  }

  @Get('categories')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('kb:read')
  @ApiOperation({ summary: 'List KB categories' })
  @ApiResponse({ status: 200, type: [KBCategoryResponseDto] })
  async getCategories(@CurrentUser() user: User): Promise<KBCategoryResponseDto[]> {
    return this.service.getCategories(user.tenantId);
  }

  @Get('categories/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('kb:read')
  @ApiOperation({ summary: 'Get KB category by ID' })
  @ApiResponse({ status: 200, type: KBCategoryResponseDto })
  async getCategory(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<KBCategoryResponseDto> {
    return this.service.getCategory(id, user.tenantId);
  }
}
