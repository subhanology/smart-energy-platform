import { IsUUID, ValidateIf } from 'class-validator';

export class AssignDepartmentDto {
  /** `null` removes the user from their department. */
  @ValidateIf((_o, v) => v !== null) @IsUUID('all', { message: 'Choose a valid department.' })
  departmentId!: string | null;
}
