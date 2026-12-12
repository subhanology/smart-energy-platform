import { MeterType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, Length, MaxLength, ValidateIf, IsNumber, Min, Max } from 'class-validator';
import { Trim, IsDatabaseUuid } from '../../common/validation/decorators';

/** For nullable fields, `null` clears the value and omitting the field leaves it unchanged. */
export class UpdateMeterDto {
  @IsOptional() @Trim() @IsString() @Length(2, 80, { message: 'Meter ID must be 2-80 characters.' })
  meterIdentifier?: string;

  @IsOptional() @Trim() @IsString() @Length(2, 120, { message: 'Meter name must be 2-120 characters.' })
  name?: string;

  @IsOptional() @IsEnum(MeterType, { message: 'Choose main meter or submeter.' })
  meterType?: MeterType;

  @IsOptional() @IsDatabaseUuid({ message: 'Choose a building.' })
  buildingId?: string;

  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsDatabaseUuid({ message: 'Choose a valid department.' })
  departmentId?: string | null;

  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsDatabaseUuid({ message: 'Choose a valid parent meter.' })
  parentMeterId?: string | null;

  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsDateString({}, { message: 'Enter a valid installation date.' })
  installationDate?: string | null;

  @IsOptional() @Trim() @IsString() @Length(1, 12)
  unit?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 6 }) @Min(0.000001) @Max(1000000)
  multiplier?: number;

  @IsOptional() @ValidateIf((_o, v) => v !== null) @Trim() @IsString() @MaxLength(1000)
  notes?: string | null;
}
