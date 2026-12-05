import { IsEnum, IsOptional, IsString, IsDatabaseUuid, MinLength } from 'class-validator';
import { IsDatabaseUuid } from '../../common/validation/decorators';
export class UpdateAlertDto {
  @IsOptional() @IsEnum(['ACKNOWLEDGED','INVESTIGATING','RESOLVED','OPEN']) status?: 'ACKNOWLEDGED'|'INVESTIGATING'|'RESOLVED'|'OPEN';
  @IsOptional() @IsDatabaseUuid() assignedToId?: string | null;
  @IsOptional() @IsString() @MinLength(3) note?: string;
}