import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { EmptyToUndefined, NormalizeEmail, StrongPassword, Trim } from '../../common/validation/decorators';

export const ORGANIZATION_TYPES = [
  'University',
  'Hospital',
  'Industrial Facility',
  'Corporate Campus',
  'Other',
] as const;

export class RegisterDto {
  @Trim() @IsString() @Length(2, 160, { message: 'Organization name must be 2-160 characters.' })
  organizationName!: string;

  @IsOptional() @IsIn(ORGANIZATION_TYPES, { message: 'Choose a valid organization type.' })
  organizationType?: (typeof ORGANIZATION_TYPES)[number];

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(120)
  country?: string;

  @Trim() @IsString() @Length(2, 120, { message: 'Full name must be 2-120 characters.' })
  fullName!: string;

  @NormalizeEmail() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  email!: string;

  @StrongPassword()
  password!: string;
}
