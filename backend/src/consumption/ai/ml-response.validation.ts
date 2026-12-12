import {
  plainToInstance,
  Type,
} from 'class-transformer';

import {
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
  validateSync,
} from 'class-validator';

import {
  MlAnomalyResponse,
  MlForecastResponse,
} from './ml-response.types';


export class MlForecastPredictionDto {
  @IsString()
  timestamp!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  predicted_consumption!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  lower_bound!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  upper_bound!: number;
}

export class MlForecastMetricsDto {
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  mae!: number | null;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  rmse!: number | null;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  mape!: number | null;
}

export class MlForecastResponseDto {
  @IsIn(['COMPLETED', 'INSUFFICIENT_DATA'])
  status!: string;

  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  organization_id!: string;

  @IsIn(['METER', 'BUILDING', 'DEPARTMENT', 'ORGANIZATION'])
  scope_type!: string;

  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  scope_id!: string;

  @IsString()
  unit!: string;

  @IsIn(['DAILY', 'WEEKLY', 'MONTHLY'])
  frequency!: string;

  @IsOptional()
  @IsString()
  model_name!: string | null;

  @IsString()
  generated_at!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MlForecastPredictionDto)
  predictions!: MlForecastPredictionDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => MlForecastMetricsDto)
  metrics!: MlForecastMetricsDto | null;

  @IsOptional()
  @IsString()
  message!: string | null;
}

export class MlDetectedAnomalyDto {
  @IsString()
  timestamp!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  actual_consumption!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  expected_consumption!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1)
  anomaly_score!: number;

  @IsIn(['LOW', 'MEDIUM', 'HIGH'])
  severity!: string;

  @IsString()
  explanation!: string;
}

export class MlAnomalyResponseDto {
  @IsIn(['COMPLETED', 'INSUFFICIENT_DATA'])
  status!: string;

  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  organization_id!: string;

  @IsIn(['METER', 'BUILDING', 'DEPARTMENT', 'ORGANIZATION'])
  scope_type!: string;

  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  scope_id!: string;

  @IsString()
  unit!: string;

  @IsString()
  generated_at!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MlDetectedAnomalyDto)
  anomalies!: MlDetectedAnomalyDto[];

  @IsOptional()
  @IsString()
  message!: string | null;
}

function validateResponse<T extends object>(
  payload: unknown,
  responseClass: new () => T,
): T {
  const instance = plainToInstance(responseClass, payload);

  const errors = validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  if (errors.length > 0) {
    throw new Error(
      `Invalid ML response: ${errors
        .map((error) => error.property)
        .join(', ')}`,
    );
  }

  return instance;
}

export function validateForecastResponse(
  payload: unknown,
): MlForecastResponse {
  return validateResponse(
    payload,
    MlForecastResponseDto,
  ) as MlForecastResponse;
}

export function validateAnomalyResponse(
  payload: unknown,
): MlAnomalyResponse {
  return validateResponse(
    payload,
    MlAnomalyResponseDto,
  ) as MlAnomalyResponse;
}
