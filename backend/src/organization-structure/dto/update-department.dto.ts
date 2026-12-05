import { IsOptional, IsString, IsDatabaseUuid, Length, MaxLength, ValidateIf } from 'class-validator';
import { IsDatabaseUuid, Trim } from '../../common/validation/decorators';

export class UpdateDepartmentDto {
  @IsOptional() @Trim() @IsString() @Length(2, 140, { message: 'Name must be 2-140 characters.' })
  name?: string;

  @IsOptional() @Trim() @IsString() @Length(1, 40, { message: 'Code must be 1-40 characters.' })
  code?: string;

  @IsOptional() @Trim() @IsString() @MaxLength(500)
  description?: string;

  /** `null` detaches the department from its building. */
  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsDatabaseUuid({ message: 'Choose a valid building.' })
  buildingId?: string | null;
}
