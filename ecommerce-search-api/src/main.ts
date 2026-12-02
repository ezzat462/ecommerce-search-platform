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
  app.enableCors();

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

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`API running on http://localhost:${port} — docs at /api/docs`);
}
bootstrap();
