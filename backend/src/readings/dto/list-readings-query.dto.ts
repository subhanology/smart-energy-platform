import { ReadingStatus } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsDatabaseUuid } from 'class-validator';
import { IsDatabaseUuid } from '../../common/validation/decorators';
import { PaginationQueryDto } from '../../common/validation/pagination.dto';

export class ListReadingsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsDatabaseUuid() meterId?: string;
  @IsOptional() @IsDatabaseUuid() buildingId?: string;
  @IsOptional() @IsDatabaseUuid() departmentId?: string;
  @IsOptional() @IsEnum(ReadingStatus) status?: ReadingStatus;
  @IsOptional() @IsISO8601({ strict: true }) from?: string;
  @IsOptional() @IsISO8601({ strict: true }) to?: string;
}
