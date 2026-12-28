/**
 * KBCategoryResponseDto — response shape for KB category data.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class KBCategoryResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  tenantId: string;

  @ApiPropertyOptional({ example: 'uuid' })
  parentId?: string | null;

  @ApiProperty({ example: 'Email & Collaboration' })
  name: string;

  @ApiProperty({ example: 'email-collaboration' })
  slug: string;

  @ApiPropertyOptional({ example: 'Articles about email and collaboration' })
  description?: string | null;

  @ApiProperty({ example: 1 })
  sortOrder: number;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
