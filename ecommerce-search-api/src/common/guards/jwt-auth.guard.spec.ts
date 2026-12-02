import { JwtAuthGuard } from './jwt-auth.guard';

function ctx(request: any): any {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  };
}

describe('JwtAuthGuard (cookie-first, Bearer fallback)', () => {
  const jwtService = {
    verify: jest.fn((token: string) => {
      if (token === 'good-token') return { userId: 'u1', email: 'a@b.com', role: 'CUSTOMER' };
      throw new Error('bad token');
    }),
  } as any;
  const guard = new JwtAuthGuard(jwtService);

  it('reads the token from the shop_token cookie first', () => {
    const request = { headers: { cookie: 'other=x; shop_token=good-token' } };
    expect(guard.canActivate(ctx(request))).toBe(true);
    expect(request).toHaveProperty('user.userId', 'u1');
    expect(jwtService.verify).toHaveBeenCalledWith('good-token');
  });

  it('prefers the cookie over the Bearer header when both are present', () => {
    const request = {
      headers: {
        cookie: 'shop_token=good-token',
        authorization: 'Bearer bad-token',
      },
    };
    expect(guard.canActivate(ctx(request))).toBe(true);
    expect(jwtService.verify).toHaveBeenCalledWith('good-token');
  });

  it('falls back to the Authorization Bearer header (old frontends)', () => {
    const request = { headers: { authorization: 'Bearer good-token' } };
    expect(guard.canActivate(ctx(request))).toBe(true);
    expect(jwtService.verify).toHaveBeenCalledWith('good-token');
  });

  it('rejects a request with neither cookie nor Bearer header', () => {
    expect(() => guard.canActivate(ctx({ headers: {} }))).toThrow(
      'Missing or invalid Authorization header',
    );
  });

  it('rejects an invalid token from the cookie', () => {
    expect(() =>
      guard.canActivate(ctx({ headers: { cookie: 'shop_token=bad-token' } })),
    ).toThrow('Invalid or expired token');
  });
});
