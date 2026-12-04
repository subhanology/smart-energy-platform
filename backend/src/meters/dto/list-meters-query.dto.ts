import { MeterStatus, MeterType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Trim } from '../../common/validation/decorators';

export class ListMetersQueryDto {
  @IsOptional() @IsUUID('all') buildingId?: string;
  @IsOptional() @IsUUID('all') departmentId?: string;
  @IsOptional() @IsEnum(MeterType) type?: MeterType;
  @IsOptional() @IsEnum(MeterStatus) status?: MeterStatus;
  @IsOptional() @Trim() @IsString() @MaxLength(100) search?: string;
}
