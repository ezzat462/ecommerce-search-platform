import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { clearAuthCookie, setAuthCookie } from '../common/cookies';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Brute-force throttle: 20 registrations per IP per 15 minutes.
  @Post('register')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 20, windowMs: 15 * 60 * 1000 })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto);
    // HttpOnly cookie + the token in the body (old frontends keep working).
    setAuthCookie(res, result.accessToken);
    return result;
  }

  // Brute-force throttle: 10 login attempts per IP per 15 minutes.
  @Post('login')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowMs: 15 * 60 * 1000 })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto);
    // HttpOnly cookie + the token in the body (old frontends keep working).
    setAuthCookie(res, result.accessToken);
    return result;
  }

  // POST /auth/logout — clears the auth cookie. The frontend also
  // clears its own in-memory user state.
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  logout(@Res({ passthrough: true }) res: Response) {
    clearAuthCookie(res);
    return { ok: true };
  }

  // GET /auth/me — who is logged in right now. The frontend calls this
  // on load to restore the session from the HttpOnly cookie.
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: any) {
    return this.authService.me(req.user.userId);
  }
}
