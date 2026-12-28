/**
 * CustomReportDto — custom report response.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReportFormat, ReportFrequency } from '../entities/custom-report.entity';

export class CustomReportResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Weekly Ticket Volume Report' })
  name: string;

  @ApiPropertyOptional({ example: 'Weekly summary of ticket volume by priority' })
  description?: string | null;

  @ApiProperty({ example: 'tickets' })
  reportType: string;

  @ApiProperty({ example: { status: ['open', 'in_progress'] } })
  filters: Record<string, unknown>;

  @ApiProperty({ enum: ReportFormat, example: 'csv' })
  format: ReportFormat;

  @ApiProperty({ enum: ReportFrequency, example: 'weekly' })
  frequency: ReportFrequency;

  @ApiProperty({ type: [String], example: ['manager@corp.com'] })
  recipients: string[];

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: '2026-12-27T08:00:00Z' })
  lastRunAt?: string | null;

  @ApiPropertyOptional({ example: '2027-01-03T08:00:00Z' })
  nextRunAt?: string | null;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;
}

export class CreateCustomReportDto {
  @ApiProperty({ example: 'Weekly Ticket Volume Report' })
  name: string;

  @ApiPropertyOptional({ example: 'Weekly summary' })
  description?: string;

  @ApiProperty({ example: 'tickets' })
  reportType: string;

  @ApiProperty({ example: { status: ['open', 'in_progress'] } })
  filters: Record<string, unknown>;

  @ApiProperty({ enum: ReportFormat, example: 'csv' })
  format: ReportFormat;

  @ApiProperty({ enum: ReportFrequency, example: 'weekly' })
  frequency: ReportFrequency;

  @ApiProperty({ type: [String], example: ['manager@corp.com'] })
  recipients: string[];
}
