import { IsOptional, IsString, Length, Matches, ValidateIf } from 'class-validator';
import { Trim, IsDatabaseUuid } from '../../common/validation/decorators';

export class UpdateDepartmentDto {
  @IsOptional() @Trim() @IsString() @Length(2, 140, { message: 'Name must be 2-140 characters.' }) @Matches(/^[\p{L}\p{M}0-9 .,'()&/-]+$/u, { message: 'Use letters, numbers, spaces and ordinary punctuation for the department name.' }) @Matches(/\p{L}/u, { message: 'Department name must contain at least one letter.' })
  name?: string;

  @IsOptional() @Trim() @IsString() @Length(1, 40, { message: 'Code must be 1-40 characters.' }) @Matches(/^[\p{L}\p{M}0-9_-]+$/u, { message: 'Code may contain letters, numbers, hyphens or underscores only.' })
  code?: string;

  @IsOptional() @Trim() @IsString() @Length(2, 500, { message: 'Description must be 2-500 characters.' })
  description?: string;

  /** `null` detaches the department from its building. */
  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsDatabaseUuid({ message: 'Choose a valid building.' })
  buildingId?: string | null;
}
