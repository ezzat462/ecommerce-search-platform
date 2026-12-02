import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

// In-memory login/register throttle — no new dependency.
// Usage: @UseGuards(RateLimitGuard) + @RateLimit({ limit, windowMs })
// on a handler. Counts attempts per client IP per handler, inside a
// sliding window; over the limit the request is rejected with 429 and a
// Retry-After header. This is a demo-shop guard, not a distributed
// limiter: a restart clears the counters, and behind a load balancer
// it relies on `trust proxy` (see main.ts) so req.ip is the real
// client IP instead of the proxy's.
export const RATE_LIMIT_KEY = 'rateLimit';

export interface RateLimitOptions {
  /** Max attempts inside the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(RATE_LIMIT_KEY, options);

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (!options) return true;

    const http = ctx.switchToHttp();
    const req = http.getRequest();
    const ip: string =
      req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${ip}:${ctx.getHandler().name}`;
    const now = Date.now();

    let entry = this.hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + options.windowMs };
      this.hits.set(key, entry);
    }
    entry.count += 1;

    if (entry.count > options.limit) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      http.getResponse()?.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        'Too many attempts, please try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Lazy prune so the map cannot grow without bound.
    if (this.hits.size > 10000) {
      for (const [k, v] of this.hits) {
        if (now >= v.resetAt) this.hits.delete(k);
      }
    }
    return true;
  }
}
