import { IsInt, IsOptional, IsString, Length, Max, Matches, Min } from 'class-validator';
import { EmptyToUndefined, Trim } from '../../common/validation/decorators';

/** Status is changed through the dedicated activate/deactivate endpoints, which enforce business rules. */
export class UpdateBuildingDto {
  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 140, { message: 'Name must be 2-140 characters.' }) @Matches(/^[\p{L}\p{M}0-9 .,'()&/-]+$/u, { message: 'Use letters and numbers; the name must contain at least one letter.' }) @Matches(/\p{L}/u, { message: 'Name must contain at least one letter.' })
  name?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(1, 40, { message: 'Code must be 1-40 characters.' }) @Matches(/^[\p{L}\p{M}0-9_-]+$/u, { message: 'Code may contain letters, numbers, hyphens or underscores only.' })
  code?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 80) @Matches(/^[\p{L}\p{M}0-9 .,'()&/-]+$/u, { message: 'Use letters and numbers; the type must contain at least one letter.' }) @Matches(/\p{L}/u, { message: 'Type must contain at least one letter.' })
  buildingType?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 200) @Matches(/^[\p{L}\p{M}0-9 .,'#()&/-]+$/u, { message: 'Enter a valid street address.' }) @Matches(/\p{L}/u, { message: 'Address must contain at least one letter.' })
  address?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 100) @Matches(/^[\p{L}\p{M} .'-]+$/u, { message: 'City must contain letters only.' }) @Matches(/\p{L}/u, { message: 'Enter a valid city name.' })
  city?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 120) @Matches(/^[\p{L}\p{M} .'-]+$/u, { message: 'Country must contain letters only.' }) @Matches(/\p{L}/u, { message: 'Enter a valid country name.' })
  country?: string;

  @IsOptional() @IsInt() @Min(0) @Max(300)
  floors?: number;
}
