/**
 * LinkIncidentDto — DTO for linking an incident to a problem.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class LinkIncidentDto {
  @ApiProperty({ example: 'uuid', description: 'Incident ID to link' })
  @IsUUID()
  @IsNotEmpty()
  incidentId: string;

  @ApiPropertyOptional({ example: 'Same root cause as PRB-1001' })
  @IsOptional()
  @IsString()
  linkReason?: string;
}
