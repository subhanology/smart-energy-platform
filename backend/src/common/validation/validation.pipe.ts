import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import { FieldIssue } from '../http/api-error';

function flatten(errors: ValidationError[], parent = ''): FieldIssue[] {
  return errors.flatMap((err) => {
    const field = parent ? `${parent}.${err.property}` : err.property;
    const own = err.constraints ? [{ field, message: Object.values(err.constraints)[0] }] : [];
    return [...own, ...flatten(err.children ?? [], field)];
  });
}

/** Strict, whitelist-only validation that reports problems per field instead of one raw string blob. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    exceptionFactory: (errors) =>
      new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Please correct the highlighted fields and try again.',
        details: flatten(errors),
      }),
  });
}
