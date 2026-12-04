import { CanActivate, ExecutionContext, HttpException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

interface RateLimitOptions {
  limit: number;
  windowMs: number;
}
const RATE_LIMIT_KEY = 'rateLimit';

/** `@RateLimit(5, 60_000)` = at most 5 requests per client IP per minute on this route. */
export const RateLimit = (limit: number, windowMs: number) =>
  SetMetadata(RATE_LIMIT_KEY, { limit, windowMs } satisfies RateLimitOptions);

/**
 * Small fixed-window limiter held in process memory. Good for a single instance
 * (dev, demo, one container). If you scale to several instances, swap for
 * @nestjs/throttler with a shared (Redis) store - the decorator API can stay.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = Date.now();

  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const opts = this.reflector.get<RateLimitOptions | undefined>(RATE_LIMIT_KEY, ctx.getHandler());
    if (!opts) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const now = Date.now();
    this.sweep(now);

    const key = `${req.ip}|${req.method}|${req.route?.path ?? req.path}`;
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + opts.windowMs });
      return true;
    }
    entry.count += 1;
    if (entry.count > opts.limit) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      throw new HttpException(
        { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a moment and try again.' },
        429,
      );
    }
    return true;
  }

  private sweep(now: number): void {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [k, v] of this.hits) if (v.resetAt <= now) this.hits.delete(k);
  }
}
