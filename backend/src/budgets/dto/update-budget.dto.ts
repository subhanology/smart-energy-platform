import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { Trim } from '../../common/validation/decorators';

export class UpdateBudgetDto {
  @IsOptional() @IsUUID('all') departmentId?: string;
  @IsOptional() @Trim() @IsString() @Length(1, 100) name?: string;
  @IsOptional() @IsDateString() periodStart?: string;
  @IsOptional() @IsDateString() periodEnd?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount?: number;
  @IsOptional() @Trim() @IsString() @Length(3, 3) currency?: string;
  @IsOptional() @IsIn(['PER_UNIT_TARIFF', 'ALLOCATED_INVOICE']) allocationMethod?: 'PER_UNIT_TARIFF' | 'ALLOCATED_INVOICE';
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 6 }) @Min(0) tariffRate?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(100) warningThreshold?: number;
  @Trim() @IsString() @Length(3, 500) changeReason!: string;
}
