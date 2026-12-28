/**
 * MarkReadDto — DTO for marking notifications as read.
 */
import { ApiProperty, IsArray, IsUUID } from 'class-validator';

export class MarkReadDto {
  @ApiProperty({ type: [String], example: ['uuid-1', 'uuid-2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  notificationIds: string[];
}
