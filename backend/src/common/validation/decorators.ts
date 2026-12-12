import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches, ValidationOptions } from 'class-validator';

/** Trims surrounding whitespace on string input (leaves non-strings for the validators to reject). */
export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** Trim + lower-case, for e-mail addresses. */
export const NormalizeEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

/** Blank strings become `undefined` so optional text fields can be cleared/omitted by forms. */
export const EmptyToUndefined = () =>
  Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value));

export const PASSWORD_HELP =
  'Password must be 12-72 characters and include an upper-case letter, a lower-case letter, a number and a symbol.';
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/;

/** Single source of truth for the password policy (bcrypt only reads the first 72 bytes). */
export const StrongPassword = () =>
  applyDecorators(
    IsString({ message: PASSWORD_HELP }),
    Length(12, 72, { message: PASSWORD_HELP }),
    Matches(PASSWORD_PATTERN, { message: PASSWORD_HELP }),
  );

/** PostgreSQL UUID text shape; unlike IsUUID, this permits legacy MD5-derived values. */
export const DATABASE_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const IsDatabaseUuid = (validationOptions?: ValidationOptions) =>
  Matches(DATABASE_UUID_PATTERN, validationOptions);
