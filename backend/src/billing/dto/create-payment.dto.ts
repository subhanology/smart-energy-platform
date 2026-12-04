import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { EmptyToUndefined, Trim } from '../../common/validation/decorators';
export class CreatePaymentDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsDateString() paymentDate!: string;
  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(120) reference?: string;
  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(60) method?: string;
  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(1000) notes?: string;
}
