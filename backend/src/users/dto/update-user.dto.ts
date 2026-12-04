import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { NormalizeEmail, Trim } from '../../common/validation/decorators';

export class UpdateUserDto {
  @IsOptional() @Trim() @IsString() @Length(2, 120, { message: 'Full name must be 2-120 characters.' })
  fullName?: string;

  @IsOptional() @NormalizeEmail() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  email?: string;

  @IsOptional() @Trim() @IsString() @MaxLength(100)
  contactDetails?: string;
}
