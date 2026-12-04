import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { ORGANIZATION_TYPES } from '../../auth/dto/register.dto';
import { Trim } from '../../common/validation/decorators';

export class UpdateOrganizationDto {
  @IsOptional() @Trim() @IsString() @Length(2, 160, { message: 'Organization name must be 2-160 characters.' })
  name?: string;

  @IsOptional() @IsIn(ORGANIZATION_TYPES, { message: 'Choose a valid organization type.' })
  organizationType?: string;

  @IsOptional() @Trim() @IsString() @MaxLength(200)
  address?: string;

  @IsOptional() @Trim() @IsString() @MaxLength(100)
  city?: string;

  @IsOptional() @Trim() @IsString() @MaxLength(120)
  country?: string;

  @IsOptional() @Trim() @IsEmail({}, { message: 'Enter a valid e-mail address.' }) @MaxLength(254)
  contactEmail?: string;

  @IsOptional() @Trim() @IsString() @MaxLength(40)
  phone?: string;
}
