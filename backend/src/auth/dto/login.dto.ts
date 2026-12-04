import { IsEmail, IsString, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../common/validation/decorators';

export class LoginDto {
  @NormalizeEmail() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  email!: string;

  // Deliberately no complexity rules here: never reveal the password policy to a login attempt.
  @IsString() @MaxLength(200)
  password!: string;
}
