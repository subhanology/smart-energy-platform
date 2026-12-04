import { ReadingStatus } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/validation/pagination.dto';

export class ListReadingsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsUUID('all') meterId?: string;
  @IsOptional() @IsUUID('all') buildingId?: string;
  @IsOptional() @IsUUID('all') departmentId?: string;
  @IsOptional() @IsEnum(ReadingStatus) status?: ReadingStatus;
  @IsOptional() @IsISO8601({ strict: true }) from?: string;
  @IsOptional() @IsISO8601({ strict: true }) to?: string;
}
