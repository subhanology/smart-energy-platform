import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { DATABASE_UUID_PATTERN } from './decorators';

/** Validates PostgreSQL UUID text shape without requiring RFC version/variant bits. */
@Injectable()
export class ParseDatabaseUuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (typeof value !== 'string' || !DATABASE_UUID_PATTERN.test(value)) {
      throw new BadRequestException('Validation failed (database UUID is expected)');
    }
    return value;
  }
}
