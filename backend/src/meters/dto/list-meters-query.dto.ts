import { MeterStatus, MeterType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsDatabaseUuid, MaxLength } from 'class-validator';
import { IsDatabaseUuid, Trim } from '../../common/validation/decorators';

export class ListMetersQueryDto {
  @IsOptional() @IsDatabaseUuid() buildingId?: string;
  @IsOptional() @IsDatabaseUuid() departmentId?: string;
  @IsOptional() @IsEnum(MeterType) type?: MeterType;
  @IsOptional() @IsEnum(MeterStatus) status?: MeterStatus;
  @IsOptional() @Trim() @IsString() @MaxLength(100) search?: string;
}
