import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min, MinLength } from 'class-validator';

export class UpdateAlertRuleDto {
  @IsOptional() @IsString() @MinLength(3) name?: string;
  @IsOptional() @IsIn(['METER','BUILDING','DEPARTMENT']) targetType?: 'METER'|'BUILDING'|'DEPARTMENT';
  @IsOptional() @IsUUID() meterId?: string;
  @IsOptional() @IsUUID() buildingId?: string;
  @IsOptional() @IsUUID() departmentId?: string;
  @IsOptional() @IsIn(['DAILY','WEEKLY','MONTHLY']) period?: 'DAILY'|'WEEKLY'|'MONTHLY';
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0.0001) threshold?: number;
  @IsOptional() @IsIn(['INFO','WARNING','CRITICAL']) severity?: 'INFO'|'WARNING'|'CRITICAL';
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10080) cooldownMinutes?: number;
  @IsOptional() @IsBoolean() enabled?: boolean;
}
