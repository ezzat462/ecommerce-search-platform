import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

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
  // plus local dev. The API uses Bearer tokens, so no credentials
  // are needed. Vercel preview deployments are not on the list.
  app.enableCors({
    origin: [
      'https://ecommerce-search-platform.vercel.app',
      'https://ecommerce-search-platform-cvvizzxuq-ezzat462.vercel.app',
      'http://localhost:5173',
      'http://localhost:3000',
    ],
  });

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
