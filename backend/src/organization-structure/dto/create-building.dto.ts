import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { EmptyToUndefined, Trim } from '../../common/validation/decorators';

export class CreateBuildingDto {
  @Trim() @IsString() @Length(2, 140, { message: 'Name must be 2-140 characters.' })
  name!: string;

  @Trim() @IsString() @Length(1, 40, { message: 'Code must be 1-40 characters.' })
  code!: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 80)
  buildingType?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 200)
  address?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 100)
  city?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 120)
  country?: string;

  @IsOptional() @IsInt() @Min(0) @Max(300)
  floors?: number;
}
