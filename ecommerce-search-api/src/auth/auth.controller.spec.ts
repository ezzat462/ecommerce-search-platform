import { AuthController } from './auth.controller';

// NOTE: jest runs with NODE_ENV=test, so the cookie flags asserted here
// are the dev flags (Secure=false, SameSite=Lax). Production flags
// (Secure=true, SameSite=None) are covered by authCookieOptions() logic
// and must be verified against the live deployment, not unit tests.
describe('AuthController (cookie behaviour)', () => {
  function makeRes() {
    return { cookie: jest.fn(), clearCookie: jest.fn() };
  }

  function makeController() {
    const authService = {
      register: jest.fn().mockResolvedValue({
        user: { id: 'u1', email: 'new@shop.local', name: 'New', role: 'CUSTOMER' },
        accessToken: 'fake-jwt-token',
      }),
      login: jest.fn().mockResolvedValue({
        user: { id: 'u1', email: 'a@b.com', name: 'A', role: 'CUSTOMER' },
        accessToken: 'fake-jwt-token',
      }),
      me: jest.fn().mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        name: 'A',
        role: 'CUSTOMER',
      }),
    } as any;
    return { controller: new AuthController(authService), authService };
  }

  it('sets an HttpOnly shop_token cookie on login', async () => {
    const { controller } = makeController();
    const res = makeRes();
    const result = await controller.login(
      { email: 'a@b.com', password: 'Correct123' },
      res as any,
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'shop_token',
      'fake-jwt-token',
      expect.objectContaining({
        httpOnly: true,
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        secure: false,
        sameSite: 'lax',
      }),
    );
    // Backward compat: the token is still returned in the JSON body.
    expect(result.accessToken).toBe('fake-jwt-token');
  });

  it('sets an HttpOnly shop_token cookie on register', async () => {
    const { controller } = makeController();
    const res = makeRes();
    const result = await controller.register(
      { email: 'new@shop.local', password: 'Password123', name: 'New' },
      res as any,
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'shop_token',
      'fake-jwt-token',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
    expect(result.accessToken).toBe('fake-jwt-token');
  });

  it('clears the cookie on logout', () => {
    const { controller } = makeController();
    const res = makeRes();
    const result = controller.logout(res as any);
    expect(res.clearCookie).toHaveBeenCalledWith(
      'shop_token',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
    expect(result).toEqual({ ok: true });
  });

  it('me returns the current user from the JWT payload', async () => {
    const { controller, authService } = makeController();
    const result = await controller.me({ user: { userId: 'u1' } });
    expect(authService.me).toHaveBeenCalledWith('u1');
    expect(result.email).toBe('a@b.com');
  });
});
