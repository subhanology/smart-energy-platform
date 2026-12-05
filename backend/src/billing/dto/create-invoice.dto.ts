import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, IsDatabaseUuid, Length, Max, Min } from 'class-validator';
import { EmptyToUndefined, Trim, IsDatabaseUuid } from '../../common/validation/decorators';

export class CreateInvoiceDto {
  @Trim() @IsString() @Length(1, 80) invoiceNumber!: string;
  @Trim() @IsString() @Length(2, 160) provider!: string;
  @IsDateString() billingPeriodStart!: string;
  @IsDateString() billingPeriodEnd!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) billedUnits!: number;
  @IsOptional() @Trim() @IsString() @Length(1, 12) unit?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) energyCharges!: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) taxes?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) otherCharges?: number;
  @IsOptional() @Trim() @IsString() @Length(3, 3) currency?: string;
  @IsOptional() @IsDateString() issueDate?: string;
  @IsDateString() dueDate!: string;
  @IsOptional() @EmptyToUndefined() @IsDatabaseUuid() buildingId?: string;
  @IsOptional() @EmptyToUndefined() @IsDatabaseUuid() meterId?: string;
  @IsOptional() @Trim() @IsString() notes?: string;
}
