import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { CsrfGuard } from '../common/guards/csrf.guard';
import { ALLOWED_ORIGINS } from '../common/allowed-origins';

// HTTP-level tests for the HttpOnly cookie migration — no database:
// AuthService is mocked, but the controller, JwtAuthGuard, CsrfGuard
// and CORS run for real over HTTP, so the Set-Cookie header, the
// cookie-first auth and the Origin checks are verified end to end.
// (A live DB login cannot be tested from this VM: Neon is unreachable
// from here and there is no local Postgres.)
describe('Auth HTTP (cookie migration)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const SECRET = 'test-secret-for-http-spec';

  beforeAll(async () => {
    jwtService = new JwtService({ secret: SECRET, signOptions: { expiresIn: '7d' } });
    const token = jwtService.sign({ userId: 'u1', email: 'a@b.com', role: 'CUSTOMER' });
    const authServiceMock = {
      register: jest.fn().mockResolvedValue({
        user: { id: 'u1', email: 'a@b.com', name: 'A', role: 'CUSTOMER' },
        accessToken: token,
      }),
      login: jest.fn().mockResolvedValue({
        user: { id: 'u1', email: 'a@b.com', name: 'A', role: 'CUSTOMER' },
        accessToken: token,
      }),
      me: jest.fn().mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        name: 'A',
        role: 'CUSTOMER',
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: SECRET, signOptions: { expiresIn: '7d' } })],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        JwtAuthGuard,
        RateLimitGuard,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.enableCors({ origin: ALLOWED_ORIGINS, credentials: true });
    app.useGlobalGuards(new CsrfGuard());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const allowedOrigin = 'https://ecommerce-search-platform.vercel.app';

  function setCookies(res: request.Response): string[] {
    const h = res.headers['set-cookie'];
    if (!h) return [];
    return Array.isArray(h) ? h : [h];
  }

  it('POST /auth/login sets an HttpOnly shop_token cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Origin', allowedOrigin)
      .send({ email: 'a@b.com', password: 'Correct123' })
      .expect(201);
    const setCookie = setCookies(res);
    expect(setCookie.length).toBeGreaterThan(0);
    const cookie = setCookie.find((c) => c.startsWith('shop_token='));
    expect(cookie).toBeDefined();
    expect(cookie!).toMatch(/HttpOnly/i);
    expect(cookie!).toMatch(/Path=\//);
    expect(cookie!).toMatch(/Max-Age=604800/);
    // NODE_ENV=test (not production): no Secure, SameSite=Lax.
    expect(cookie!).not.toMatch(/Secure/i);
    expect(cookie!).toMatch(/SameSite=Lax/i);
    // Backward compat: token still in the JSON body.
    expect(res.body.accessToken).toBeDefined();
  });

  it('POST /auth/login from a disallowed Origin is rejected (CSRF)', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('Origin', 'https://evil.example.com')
      .send({ email: 'a@b.com', password: 'Correct123' })
      .expect(403);
  });

  it('GET /auth/me works with the cookie (no Bearer header)', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Origin', allowedOrigin)
      .send({ email: 'a@b.com', password: 'Correct123' })
      .expect(201);
    const cookie = setCookies(login).find((c) =>
      c.startsWith('shop_token='),
    )!;
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie.split(';')[0])
      .expect(200);
    expect(res.body.email).toBe('a@b.com');
  });

  it('GET /auth/me still works with a Bearer header (old clients)', async () => {
    const token = jwtService.sign({ userId: 'u1', email: 'a@b.com', role: 'CUSTOMER' });
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it('GET /auth/me without any token is 401', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('POST /auth/logout clears the cookie', async () => {
    const token = jwtService.sign({ userId: 'u1', email: 'a@b.com', role: 'CUSTOMER' });
    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Origin', allowedOrigin)
      .set('Cookie', `shop_token=${token}`)
      .expect(201);
    const setCookie = setCookies(res);
    const cookie = setCookie.find((c) => c.startsWith('shop_token='));
    expect(cookie).toBeDefined();
    expect(cookie!).toMatch(/Max-Age=0|Expires=/i);
    expect(res.body).toEqual({ ok: true });
  });

  it('answers CORS with credentials for an allowed origin', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Origin', allowedOrigin)
      .expect(401); // no token — but CORS headers must still be present
    expect(res.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
