import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsDatabaseUuid } from '../../../common/validation/decorators';

export class AiForecastDto {
  @IsIn(['METER', 'BUILDING', 'DEPARTMENT'], {
    message: 'Choose a valid forecasting scope.',
  })
  scopeType!: 'METER' | 'BUILDING' | 'DEPARTMENT';

  @IsDatabaseUuid({
    message: 'Choose a valid scope identifier.',
  })
  scopeId!: string;

  @IsDateString({}, {
    message: 'Enter a valid start date.',
  })
  from!: string;

  @IsDateString({}, {
    message: 'Enter a valid end date.',
  })
  to!: string;

  @IsIn(['DAILY', 'WEEKLY', 'MONTHLY'], {
    message: 'Choose DAILY, WEEKLY or MONTHLY frequency.',
  })
  frequency!: 'DAILY' | 'WEEKLY' | 'MONTHLY';

  @IsInt()
  @Min(1)
  @Max(365)
  horizon!: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  unit?: string;
}