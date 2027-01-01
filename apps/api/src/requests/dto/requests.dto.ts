import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;

  @IsOptional()
  @IsIn(['PUBLIC', 'INTERNAL'])
  visibility?: 'PUBLIC' | 'INTERNAL';
}

export class DecisionCommentDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}

export class FulfillRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class ApprovalDecisionDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
