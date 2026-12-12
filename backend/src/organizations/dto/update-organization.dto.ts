import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { ORGANIZATION_TYPES } from '../../auth/dto/register.dto';
import { EmptyToUndefined, Trim } from '../../common/validation/decorators';

const NAME_PATTERN = /^[\p{L}\p{M}0-9 .,'()&/-]+$/u;
const ADDRESS_PATTERN = /^[\p{L}\p{M}0-9 .,'#()&/-]+$/u;
const PLACE_PATTERN = /^[\p{L}\p{M} .'-]+$/u;

export class UpdateOrganizationDto {
  @IsOptional() @Trim() @IsString() @Length(2, 160, { message: 'Organization name must be 2-160 characters.' }) @Matches(NAME_PATTERN, { message: 'Use letters, numbers, spaces and ordinary punctuation for the organization name.' }) @Matches(/\p{L}/u, { message: 'Organization name must contain at least one letter.' })
  name?: string;

  @IsOptional() @IsIn(ORGANIZATION_TYPES, { message: 'Choose a valid organization type.' })
  organizationType?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 200, { message: 'Address must be 2-200 characters.' }) @Matches(ADDRESS_PATTERN, { message: 'Enter a valid address using letters, numbers and ordinary address punctuation.' }) @Matches(/[\p{L}0-9]/u, { message: 'Address must contain at least one letter or number.' })
  address?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 100, { message: 'City must be 2-100 characters.' }) @Matches(PLACE_PATTERN, { message: 'City may contain letters, spaces, apostrophes or hyphens only.' }) @Matches(/\p{L}/u, { message: 'City must contain at least one letter.' })
  city?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(2, 120, { message: 'Country must be 2-120 characters.' }) @Matches(PLACE_PATTERN, { message: 'Country may contain letters, spaces, apostrophes or hyphens only.' }) @Matches(/\p{L}/u, { message: 'Country must contain at least one letter.' })
  country?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  contactEmail?: string;

  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @Length(7, 40, { message: 'Phone number must be 7-40 characters.' }) @Matches(/^\+?[0-9\s().-]+$/, { message: 'Enter a valid phone number.' }) @Matches(/[0-9]/, { message: 'Phone number must contain at least one digit.' })
  phone?: string;
}
