import { ApiProperty } from '@nestjs/swagger';

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGci...' })
  accessToken: string;

  @ApiProperty({ example: 'eyJhbGci...' })
  refreshToken: string;

  @ApiProperty({ example: { id: 'uuid', email: 'user@corp.com', roles: ['technician'] } })
  user: Record<string, unknown>;

  @ApiProperty({ example: ['tickets:read', 'tickets:update'] })
  permissions: string[];

  @ApiProperty({ example: { id: 'uuid', name: 'Acme Corp' } })
  tenant: Record<string, unknown>;
}
