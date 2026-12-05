import { IsOptional, IsString, IsDatabaseUuid, Length, MaxLength, ValidateIf } from 'class-validator';
import { EmptyToUndefined, IsDatabaseUuid, Trim } from '../../common/validation/decorators';

export class CreateDepartmentDto {
  @Trim() @IsString() @Length(2, 140, { message: 'Name must be 2-140 characters.' })
  name!: string;

  @Trim() @IsString() @Length(1, 40, { message: 'Code must be 1-40 characters.' })
  code!: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(500)
  description?: string;

  /** `null` = not tied to a building. */
  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsDatabaseUuid({ message: 'Choose a valid building.' })
  buildingId?: string | null;
}
