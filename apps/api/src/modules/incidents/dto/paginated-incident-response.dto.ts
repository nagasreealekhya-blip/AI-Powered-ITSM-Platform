/**
 * PaginatedIncidentResponseDto — paginated list response with meta.
 */
import { ApiProperty } from '@nestjs/swagger';
import { IncidentResponseDto } from './incident-response.dto';

export class PaginatedIncidentResponseDto {
  @ApiProperty({ type: [IncidentResponseDto] })
  data: IncidentResponseDto[];

  @ApiProperty()
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
