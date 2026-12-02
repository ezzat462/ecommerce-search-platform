import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ALLOWED_ORIGINS } from './common/allowed-origins';
import { CsrfGuard } from './common/guards/csrf.guard';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Railway (and any reverse proxy) terminates TLS and forwards the
  // client IP in X-Forwarded-For. Trust the first proxy hop so req.ip
  // is the real client — the rate-limit guard counts per client IP.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // Reject requests that fail DTO validation (400) instead of letting bad
  // data reach the services.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );
  // CORS allow-list: only the store frontend (the production domain
  // and the older deployment URL still linked from the CV/portfolio)
  // plus local dev. credentials: true is REQUIRED for the HttpOnly
  // auth cookie: the frontend (Vercel) and the API (Railway) are on
  // different domains, so the browser only sends the cookie when the
  // server answers with Access-Control-Allow-Credentials. Vercel
  // preview deployments are not on the list.
  app.enableCors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  });

  // CSRF guard: state-changing requests from a browser Origin that is
  // not on the allow-list are rejected (a cookie rides along
  // automatically, so Origin is the defence). Requests without an
  // Origin header (curl, tests, server-to-server) are allowed.
  app.useGlobalGuards(new CsrfGuard());

  // Swagger docs are a dev tool — never serve them in production.
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('E-commerce Search API')
      .setDescription(
        'NestJS + PostgreSQL e-commerce API with full-text product search, cart, orders and reviews.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`API running on http://localhost:${port}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log('Swagger docs at /api/docs');
  }
}
bootstrap();
