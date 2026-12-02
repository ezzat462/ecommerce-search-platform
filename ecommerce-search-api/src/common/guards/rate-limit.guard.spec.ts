import { HttpStatus } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard';

describe('RateLimitGuard (in-memory login/register throttle)', () => {
  function makeGuard(limit = 3) {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue({ limit, windowMs: 60_000 }),
    } as any;
    return new RateLimitGuard(reflector);
  }

  function mockCtx(ip = '1.2.3.4') {
    const res = { setHeader: jest.fn() };
    return {
      getHandler: () => ({ name: 'login' }),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ ip, socket: { remoteAddress: ip } }),
        getResponse: () => res,
      }),
      __res: res,
    } as any;
  }

  it('allows requests up to the limit', () => {
    const guard = makeGuard(3);
    const ctx = mockCtx();
    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects the request over the limit with 429 and a Retry-After header', () => {
    const guard = makeGuard(2);
    const ctx = mockCtx();
    guard.canActivate(ctx);
    guard.canActivate(ctx);
    let err: any;
    try {
      guard.canActivate(ctx);
    } catch (e) {
      err = e;
    }
    expect(err).toBeDefined();
    expect(err.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(ctx.__res.setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
  });

  it('counts different IPs separately', () => {
    const guard = makeGuard(1);
    expect(guard.canActivate(mockCtx('1.1.1.1'))).toBe(true);
    expect(guard.canActivate(mockCtx('2.2.2.2'))).toBe(true);
    expect(() => guard.canActivate(mockCtx('1.1.1.1'))).toThrow(
      'Too many attempts',
    );
  });

  it('lets requests through when no @RateLimit metadata is set', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as any;
    const guard = new RateLimitGuard(reflector);
    expect(guard.canActivate(mockCtx())).toBe(true);
  });
});
