import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, IsOptional } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'samira.patel@corp.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Str0ng!Pass123' })
  @IsString()
  @MinLength(12)
  password: string;

  @ApiProperty({ example: 'Samira' })
  @IsString()
  firstName: string;

  @ApiProperty({ example: 'Patel' })
  @IsString()
  lastName: string;

  @ApiProperty({ required: false, example: '+1-555-0100' })
  @IsOptional()
  @IsString()
  phone?: string;
}
