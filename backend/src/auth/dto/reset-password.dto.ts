import { IsString, Length } from 'class-validator';
import { StrongPassword } from '../../common/validation/decorators';

export class ResetPasswordDto {
  @IsString() @Length(20, 200, { message: 'This reset link is not valid.' })
  token!: string;

  @StrongPassword()
  newPassword!: string;
}
