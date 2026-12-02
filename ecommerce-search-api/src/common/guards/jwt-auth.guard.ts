import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AUTH_COOKIE_NAME, parseCookies } from '../cookies';

// Verifies the JWT and attaches { userId, email, role } to req.user.
// Study note: this is deliberately simple — no Passport. The JWT payload
// is signed with JWT_SECRET and expires after JWT_EXPIRES_IN.
//
// Token source (in order):
//   1. the HttpOnly `shop_token` cookie — the current frontend sends
//      nothing else (credentials: 'include');
//   2. the Authorization: Bearer header — kept so already-deployed
//      frontends (and API clients) keep working.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const request = ctx.switchToHttp().getRequest();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }
    try {
      request.user = this.jwtService.verify(token);
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractToken(request: any): string | undefined {
    const fromCookie = parseCookies(request.headers?.cookie)[AUTH_COOKIE_NAME];
    if (fromCookie) return fromCookie;
    const header: string | undefined = request.headers?.authorization;
    if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);
    return undefined;
  }
}
