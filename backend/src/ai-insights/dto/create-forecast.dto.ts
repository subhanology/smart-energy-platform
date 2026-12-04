import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreateForecastDto {
  @IsOptional() @IsUUID('all') buildingId?: string;
  @IsOptional() @IsUUID('all') departmentId?: string;
  @IsOptional() @IsUUID('all') meterId?: string;
  @IsOptional() @IsInt() @Min(7) @Max(30) horizonDays?: number;
}
