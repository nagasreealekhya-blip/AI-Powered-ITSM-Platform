/**
 * CreateKBArticleDto — DTO for creating a new KB article.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsBoolean,
  IsArray,
} from 'class-validator';
import { KBArticleStatus } from '../enums/kb-article-status.enum';

export class CreateKBArticleDto {
  @ApiProperty({ example: 'How to reset your VPN password' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ example: 'Step 1: Open the VPN client...' })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ example: 'Quick steps to reset VPN password' })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Category ID' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: ['vpn', 'password', 'reset'] })
  @IsOptional()
  @IsArray()
  tags?: string[];

  @ApiPropertyOptional({ enum: KBArticleStatus, example: 'draft' })
  @IsOptional()
  status?: KBArticleStatus;

  @ApiPropertyOptional({ example: false, description: 'AI-generated article' })
  @IsOptional()
  @IsBoolean()
  aiGenerated?: boolean;

  @ApiPropertyOptional({ example: 'uuid', description: 'Source ticket ID if AI-generated' })
  @IsOptional()
  @IsUUID()
  aiSourceTicketId?: string;
}
