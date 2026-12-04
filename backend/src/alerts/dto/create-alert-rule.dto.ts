import { IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAlertRuleDto {
  @IsString() @MinLength(3) name!: string;
  @IsEnum(['METER','BUILDING','DEPARTMENT']) targetType!: 'METER'|'BUILDING'|'DEPARTMENT';
  @IsOptional() @IsUUID() meterId?: string;
  @IsOptional() @IsUUID() buildingId?: string;
  @IsOptional() @IsUUID() departmentId?: string;
  @IsEnum(['DAILY','WEEKLY','MONTHLY']) period!: 'DAILY'|'WEEKLY'|'MONTHLY';
  @Type(() => Number) @IsNumber() @Min(0.0001) threshold!: number;
  @IsOptional() @IsEnum(['INFO','WARNING','CRITICAL']) severity?: 'INFO'|'WARNING'|'CRITICAL';
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10080) cooldownMinutes?: number;
}