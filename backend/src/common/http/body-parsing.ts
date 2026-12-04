import type { INestApplication } from '@nestjs/common';
import { json, NextFunction, Request, Response, urlencoded } from 'express';
import { ApiErrorBody } from './api-error';

/** Turns body-parser failures (bad JSON, oversized body) into the standard error shape. */
function bodyErrorHandler(err: unknown, req: Request & { id?: string }, res: Response, next: NextFunction): void {
  const e = err as { type?: string; status?: number } | undefined;
  if (!e || (e.type !== 'entity.parse.failed' && e.type !== 'entity.too.large')) return next(err);

  const tooLarge = e.type === 'entity.too.large';
  const body: ApiErrorBody = {
    statusCode: tooLarge ? 413 : 400,
    code: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST',
    message: tooLarge ? 'That request is too large.' : 'The request body is not valid JSON.',
    requestId: req.id,
    timestamp: new Date().toISOString(),
  };
  res.status(body.statusCode).json(body);
}

/**
 * Call on an app created with `{ bodyParser: false }`. Registering the parsers ourselves lets us
 * cap body size and format parse errors like every other error.
 */
export function useBodyParsing(app: INestApplication): void {
  app.use(json({ limit: '100kb' }), urlencoded({ extended: false, limit: '100kb' }), bodyErrorHandler);
}
