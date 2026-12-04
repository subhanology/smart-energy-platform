import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

/** Gives every request an id (echoed in the response header and in error bodies) for support/debugging. */
export function requestId(req: Request & { id?: string }, res: Response, next: NextFunction): void {
  req.id = randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}

/** Baseline security headers. (Swap for `helmet` once you can add the dependency.) */
export function securityHeaders(isProduction: boolean) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (isProduction) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    if (req.path.startsWith('/api/v1/auth')) res.setHeader('Cache-Control', 'no-store');
    next();
  };
}
