/**
 * SearchKbDto — query parameters for searching KB articles.
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsOptional, IsInt, Min, Max, IsEnum } from 'class-validator';
import { KBArticleStatus } from '../enums/kb-article-status.enum';
import { SortOrder } from '../../../common/enums/sort-order.enum';

export class SearchKbDto {
  @ApiPropertyOptional({ example: 'vpn password reset' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ example: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ enum: KBArticleStatus, example: 'published' })
  @IsOptional()
  @IsEnum(KBArticleStatus)
  status?: KBArticleStatus;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: SortOrder, example: 'DESC' })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder;

  @ApiPropertyOptional({ example: 'viewCount' })
  @IsOptional()
  @IsString()
  sortBy?: string;
}
