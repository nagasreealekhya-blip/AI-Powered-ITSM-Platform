import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshDto {
  @ApiPropertyOptional({
    description:
      'Refresh token. Preferred source is the HttpOnly refresh_token cookie; body accepted for non-browser clients.',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
