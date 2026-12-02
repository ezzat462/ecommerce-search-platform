import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        // Fail loudly at boot instead of signing tokens with the
        // well-known placeholder: in production a real secret must be
        // set (Railway env vars). Local dev keeps the placeholder so
        // the project still runs out of the box.
        if (
          config.get<string>('NODE_ENV') === 'production' &&
          (!secret || secret === 'change-me-to-a-long-random-secret')
        ) {
          throw new Error(
            'JWT_SECRET must be set to a long random value in production',
          );
        }
        return {
          secret: secret ?? 'change-me-to-a-long-random-secret',
          signOptions: {
            expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as `${number}d`,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, RolesGuard, RateLimitGuard],
  exports: [JwtAuthGuard, RolesGuard, JwtModule],
})
export class AuthModule {}
