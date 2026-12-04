import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { EmptyToUndefined, NormalizeEmail, StrongPassword, Trim } from '../../common/validation/decorators';

export class CreateUserDto {
  @Trim() @IsString() @Length(2, 120, { message: 'Full name must be 2-120 characters.' })
  fullName!: string;

  @NormalizeEmail() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  email!: string;

  @StrongPassword()
  temporaryPassword!: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(100)
  contactDetails?: string;
}
