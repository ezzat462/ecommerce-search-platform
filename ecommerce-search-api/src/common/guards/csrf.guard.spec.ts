import { CsrfGuard } from './csrf.guard';

function ctx(method: string, origin?: string): any {
  const headers: Record<string, string> = {};
  if (origin !== undefined) headers.origin = origin;
  return {
    switchToHttp: () => ({ getRequest: () => ({ method, headers }) }),
  };
}

describe('CsrfGuard', () => {
  const guard = new CsrfGuard();

  it('allows GET requests from any Origin (safe method)', () => {
    expect(guard.canActivate(ctx('GET', 'https://evil.example.com'))).toBe(true);
  });

  it('allows a POST with no Origin header (curl / tests / non-browser)', () => {
    expect(guard.canActivate(ctx('POST'))).toBe(true);
  });

  it('allows a POST from an allowed frontend origin', () => {
    expect(
      guard.canActivate(ctx('POST', 'https://ecommerce-search-platform.vercel.app')),
    ).toBe(true);
    expect(guard.canActivate(ctx('DELETE', 'http://localhost:5173'))).toBe(true);
  });

  it('blocks a POST from a disallowed Origin', () => {
    expect(() => guard.canActivate(ctx('POST', 'https://evil.example.com'))).toThrow(
      'Origin not allowed',
    );
  });

  it('blocks PUT/PATCH/DELETE from a disallowed Origin', () => {
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      expect(() => guard.canActivate(ctx(method, 'https://attacker.test'))).toThrow(
        'Origin not allowed',
      );
    }
  });
});
