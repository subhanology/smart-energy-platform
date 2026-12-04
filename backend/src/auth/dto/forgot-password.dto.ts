import { IsEmail, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../common/validation/decorators';

export class ForgotPasswordDto {
  @NormalizeEmail() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  email!: string;
}
