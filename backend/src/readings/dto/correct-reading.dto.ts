import { IsNumber, IsString, Length, Max, Min } from 'class-validator';
import { Trim } from '../../common/validation/decorators';
import { MAX_READING_VALUE } from './create-reading.dto';

export class CorrectReadingDto {
  @IsNumber({ maxDecimalPlaces: 4 }, { message: 'Enter a number with at most 4 decimal places.' })
  @Min(0, { message: 'A reading cannot be negative.' })
  @Max(MAX_READING_VALUE, { message: 'That reading is too large.' })
  readingValue!: number;

  @Trim() @IsString() @Length(5, 500, { message: 'Explain the correction in 5-500 characters.' })
  reason!: string;
}
