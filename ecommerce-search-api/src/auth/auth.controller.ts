import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Brute-force throttle: 20 registrations per IP per 15 minutes.
  @Post('register')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 20, windowMs: 15 * 60 * 1000 })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // Brute-force throttle: 10 login attempts per IP per 15 minutes.
  @Post('login')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowMs: 15 * 60 * 1000 })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
