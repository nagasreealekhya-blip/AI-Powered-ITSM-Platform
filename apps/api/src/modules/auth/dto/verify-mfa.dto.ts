import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class VerifyMfaDto {
  @ApiProperty({ example: 'challenge-uuid-here' })
  @IsString()
  @IsNotEmpty()
  mfaChallengeId: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  totpCode: string;
}
