/**
 * CreateServiceRequestDto — DTO for submitting a service request.
 */
import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsObject } from 'class-validator';

export class CreateServiceRequestDto {
  @ApiProperty({ example: 'uuid', description: 'Service ID from catalog' })
  @IsUUID()
  @IsNotEmpty()
  serviceId: string;

  @ApiProperty({
    example: { laptopModel: 'MacBook Pro', reason: 'New hire' },
    description: 'Submitted form values matching the service form schema',
  })
  @IsObject()
  formData: Record<string, unknown>;
}
