import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewAnomalyDto {
  @IsIn(['REVIEWED', 'CONFIRMED', 'DISMISSED']) status!: 'REVIEWED' | 'CONFIRMED' | 'DISMISSED';
  @IsOptional() @IsString() @MaxLength(1000) reviewNote?: string;
}
