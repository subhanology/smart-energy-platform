import { IsISO8601, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { EmptyToUndefined, Trim, IsDatabaseUuid } from '../../common/validation/decorators';

/** Largest value a DECIMAL(18,4) column can hold. */
export const MAX_READING_VALUE = 99_999_999_999_999;

export class CreateReadingDto {
  @IsDatabaseUuid({ message: 'Choose a meter.' })
  meterId!: string;

  @IsNumber({ maxDecimalPlaces: 4 }, { message: 'Enter a number with at most 4 decimal places.' })
  @Min(0, { message: 'A reading cannot be negative.' })
  @Max(MAX_READING_VALUE, { message: 'That reading is too large.' })
  readingValue!: number;

  @IsISO8601({ strict: true }, { message: 'Enter a valid date and time.' })
  readingAt!: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(500, { message: 'Notes can be at most 500 characters.' })
  notes?: string;
}
