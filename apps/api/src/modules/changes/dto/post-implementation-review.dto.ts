/**
 * PostImplementationReviewDto — DTO for post-implementation review.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class PostImplementationReviewDto {
  @ApiProperty({ example: 'Change implemented successfully, no issues observed' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  review: string;

  @ApiPropertyOptional({ example: 'Document the rollback procedure for future reference' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  lessonsLearned?: string;
}
