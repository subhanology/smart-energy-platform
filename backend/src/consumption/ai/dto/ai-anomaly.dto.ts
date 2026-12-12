import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsDatabaseUuid } from '../../../common/validation/decorators';

export class AiAnomalyDto {
  @IsIn(['METER', 'BUILDING', 'DEPARTMENT'], {
    message: 'Choose a valid anomaly detection scope.',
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

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  unit?: string;
}