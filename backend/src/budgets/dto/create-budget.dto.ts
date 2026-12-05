import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsDatabaseUuid, Length, Max, Min } from 'class-validator';
import { Trim, IsDatabaseUuid } from '../../common/validation/decorators';

export class CreateBudgetDto {
  @IsDatabaseUuid() departmentId!: string;
  @Trim() @IsString() @Length(1, 100) name!: string;
  @IsDateString() periodStart!: string;
  @IsDateString() periodEnd!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsOptional() @Trim() @IsString() @Length(3, 3) currency?: string;
  @IsIn(['PER_UNIT_TARIFF', 'ALLOCATED_INVOICE']) allocationMethod!: 'PER_UNIT_TARIFF' | 'ALLOCATED_INVOICE';
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 6 }) @Min(0) tariffRate?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(100) warningThreshold?: number;
}
