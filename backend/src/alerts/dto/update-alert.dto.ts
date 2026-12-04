import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
export class UpdateAlertDto {
  @IsOptional() @IsEnum(['ACKNOWLEDGED','INVESTIGATING','RESOLVED','OPEN']) status?: 'ACKNOWLEDGED'|'INVESTIGATING'|'RESOLVED'|'OPEN';
  @IsOptional() @IsUUID() assignedToId?: string | null;
  @IsOptional() @IsString() @MinLength(3) note?: string;
}