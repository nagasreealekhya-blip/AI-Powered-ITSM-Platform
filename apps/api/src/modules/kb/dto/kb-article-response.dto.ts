/**
 * KBArticleResponseDto — response shape for KB article data.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { KBArticleStatus } from '../enums/kb-article-status.enum';

export class KBArticleResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  tenantId: string;

  @ApiPropertyOptional({ example: 'uuid' })
  categoryId?: string | null;

  @ApiProperty({ example: 'How to reset your VPN password' })
  title: string;

  @ApiProperty({ example: 'how-to-reset-your-vpn-password' })
  slug: string;

  @ApiProperty({ example: 'Step 1: Open the VPN client...' })
  content: string;

  @ApiPropertyOptional({ example: 'Quick steps to reset VPN password' })
  summary?: string | null;

  @ApiProperty({ example: ['vpn', 'password', 'reset'] })
  tags: string[];

  @ApiProperty({ enum: KBArticleStatus, example: 'published' })
  status: KBArticleStatus;

  @ApiProperty({ example: { id: 'uuid', name: 'Jordan Reyes' } })
  author: Record<string, unknown>;

  @ApiProperty({ example: false })
  aiGenerated: boolean;

  @ApiPropertyOptional({ example: 'uuid' })
  aiSourceTicketId?: string | null;

  @ApiProperty({ example: 42 })
  viewCount: number;

  @ApiProperty({ example: 35 })
  helpfulCount: number;

  @ApiProperty({ example: 3 })
  notHelpfulCount: number;

  @ApiProperty({ example: 0.92 })
  helpfulnessScore: number;

  @ApiPropertyOptional({ example: '2026-12-27T10:00:00Z' })
  publishedAt?: string | null;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
