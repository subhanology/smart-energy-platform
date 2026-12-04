import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import {
  ApiErrorBody,
  codeForStatus,
  ErrorCode,
  FieldIssue,
  GENERIC_SERVER_MESSAGE,
} from '../http/api-error';

interface Normalized {
  status: number;
  code: ErrorCode;
  message: string;
  details?: FieldIssue[];
}

/**
 * Single choke point for every error. Guarantees that:
 *  - the response always has the same shape (ApiErrorBody);
 *  - database / stack / library internals are never sent to the client;
 *  - unexpected (5xx) failures are logged server-side with a request id.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { id?: string }>();
    const res = http.getResponse<Response>();

    const n = this.normalize(exception);

    if (n.status >= 500) {
      this.logger.error(
        `[${req.id}] ${req.method} ${req.url} -> ${n.status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorBody = {
      statusCode: n.status,
      code: n.code,
      message: n.status >= 500 ? GENERIC_SERVER_MESSAGE : n.message,
      ...(n.details?.length ? { details: n.details } : {}),
      requestId: req.id,
      timestamp: new Date().toISOString(),
    };

    if (res.headersSent) return;
    res.status(n.status).json(body);
  }

  private normalize(exception: unknown): Normalized {
    if (exception instanceof HttpException) return this.fromHttpException(exception);

    if (exception instanceof Prisma.PrismaClientKnownRequestError) return this.fromPrisma(exception);

    // body-parser / multer / http-errors style errors carry a numeric status.
    const e = exception as { status?: number; statusCode?: number; code?: string; type?: string } | null;
    if (e && typeof e === 'object') {
      if (e.code === 'LIMIT_FILE_SIZE') {
        return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'That file is too large.' };
      }
      if (e.type === 'entity.parse.failed') {
        return { status: 400, code: 'BAD_REQUEST', message: 'The request body is not valid JSON.' };
      }
      const status = e.status ?? e.statusCode;
      if (typeof status === 'number' && status >= 400 && status < 500) {
        return { status, code: codeForStatus(status), message: 'The request could not be processed.' };
      }
    }
    return { status: 500, code: 'INTERNAL_ERROR', message: GENERIC_SERVER_MESSAGE };
  }

  private fromHttpException(ex: HttpException): Normalized {
    const status = ex.getStatus();
    const response = ex.getResponse();
    let message = ex.message;
    let details: FieldIssue[] | undefined;
    let code: ErrorCode = codeForStatus(status);

    if (typeof response === 'object' && response !== null) {
      const r = response as { message?: unknown; code?: ErrorCode; details?: FieldIssue[] };
      if (r.code) code = r.code;
      if (r.details) details = r.details;
      if (typeof r.message === 'string') message = r.message;
      else if (Array.isArray(r.message)) message = String(r.message[0] ?? message);
    }
    // Nest's own defaults for bare 401/403/404 are terse; give users something readable.
    if (status === 401 && message === 'Unauthorized') message = 'Please sign in to continue.';
    if (status === 403 && message === 'Forbidden resource') message = 'You do not have permission to do that.';
    if (status === 404 && /^Cannot (GET|POST|PATCH|PUT|DELETE)/.test(message)) message = 'That resource does not exist.';
    return { status, code, message, details };
  }

  private fromPrisma(e: Prisma.PrismaClientKnownRequestError): Normalized {
    switch (e.code) {
      case 'P2002': {
        const target = (e.meta?.target as string[] | string | undefined) ?? [];
        const fields = (Array.isArray(target) ? target : [target]).filter((f) => f && f !== 'organizationId');
        const field = fields[fields.length - 1];
        const label = field ? humanizeField(field) : 'value';
        return {
          status: 409,
          code: 'CONFLICT',
          message: `A record with this ${label} already exists.`,
          details: field ? [{ field, message: `This ${label} is already in use.` }] : undefined,
        };
      }
      case 'P2025':
        return { status: 404, code: 'NOT_FOUND', message: 'That record no longer exists.' };
      case 'P2003':
        return {
          status: 409,
          code: 'CONFLICT',
          message: 'This record is linked to other data and cannot be changed or removed.',
        };
      case 'P2023': // malformed identifier
        return { status: 400, code: 'BAD_REQUEST', message: 'One of the supplied identifiers is invalid.' };
      default:
        return { status: 500, code: 'INTERNAL_ERROR', message: GENERIC_SERVER_MESSAGE };
    }
  }
}

function humanizeField(field: string): string {
  return field.replace(/([A-Z])/g, ' $1').toLowerCase().trim();
}
