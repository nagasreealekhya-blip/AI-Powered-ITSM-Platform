/**
 * UpdateKBArticleDto — DTO for updating a KB article (partial).
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  MaxLength,
  IsBoolean,
  IsArray,
  IsEnum,
} from 'class-validator';
import { KBArticleStatus } from '../enums/kb-article-status.enum';

export class UpdateKBArticleDto {
  @ApiPropertyOptional({ example: 'How to reset your VPN password' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ example: 'Updated content...' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({ example: 'Quick steps to reset VPN' })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({ example: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: ['vpn', 'password'] })
  @IsOptional()
  @IsArray()
  tags?: string[];

  @ApiPropertyOptional({ enum: KBArticleStatus })
  @IsOptional()
  @IsEnum(KBArticleStatus)
  status?: KBArticleStatus;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
