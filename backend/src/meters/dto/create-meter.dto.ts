import { MeterType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, Length, MaxLength, IsNumber, Min, Max } from 'class-validator';
import { EmptyToUndefined, Trim, IsDatabaseUuid } from '../../common/validation/decorators';

export class CreateMeterDto {
  @Trim() @IsString() @Length(2, 80, { message: 'Meter ID must be 2-80 characters.' })
  meterIdentifier!: string;

  @Trim() @IsString() @Length(2, 120, { message: 'Meter name must be 2-120 characters.' })
  name!: string;

  @IsEnum(MeterType, { message: 'Choose main meter or submeter.' })
  meterType!: MeterType;

  @IsDatabaseUuid({ message: 'Choose a building.' })
  buildingId!: string;

  @IsOptional() @EmptyToUndefined() @IsDatabaseUuid({ message: 'Choose a valid department.' })
  departmentId?: string;

  @IsOptional() @EmptyToUndefined() @IsDatabaseUuid({ message: 'Choose a valid parent meter.' })
  parentMeterId?: string;

  @IsOptional() @EmptyToUndefined() @IsDateString({}, { message: 'Enter a valid installation date.' })
  installationDate?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(12)
  unit?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 6 }) @Min(0.000001) @Max(1000000)
  multiplier?: number;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(1000)
  notes?: string;
}
