import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ImportOptionsDto {
  /** Minutes east of UTC for timestamps in the file that carry no zone (browser: -new Date().getTimezoneOffset()). */
  @IsOptional() @Type(() => Number) @IsInt() @Min(-840) @Max(840)
  utcOffsetMinutes: number = 0;
}
