/**
 * ListChangeRequestsDto — query parameters for listing change requests.
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsOptional, IsEnum, IsInt, Min, Max } from 'class-validator';
import { ChangeStatus } from '../enums/change-status.enum';
import { ChangeType } from '../enums/change-type.enum';
import { SortOrder } from '../../../common/enums/sort-order.enum';

export class ListChangeRequestsDto {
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

  @ApiPropertyOptional({ enum: ChangeStatus })
  @IsOptional()
  @IsEnum(ChangeStatus)
  status?: ChangeStatus;

  @ApiPropertyOptional({ enum: ChangeType })
  @IsOptional()
  @IsEnum(ChangeType)
  type?: ChangeType;

  @ApiPropertyOptional({ example: 'uuid' })
  @IsOptional()
  @IsUUID()
  changeManagerId?: string;

  @ApiPropertyOptional({ example: 'Exchange' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: SortOrder, example: 'DESC' })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder;

  @ApiPropertyOptional({ example: 'plannedStart' })
  @IsOptional()
  @IsString()
  sortBy?: string;
}
