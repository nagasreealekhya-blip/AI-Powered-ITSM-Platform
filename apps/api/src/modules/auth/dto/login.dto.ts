import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'samira.patel@corp.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Str0ng!Pass123' })
  @IsString()
  @MinLength(12)
  password: string;
}
