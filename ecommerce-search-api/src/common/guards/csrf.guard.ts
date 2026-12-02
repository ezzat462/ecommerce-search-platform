import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ALLOWED_ORIGINS } from '../allowed-origins';

// CSRF mitigation for the HttpOnly cookie migration.
//
// A cookie is sent by the browser automatically, so a malicious site
// could trigger a state-changing request (e.g. POST /orders) from the
// victim's browser and the cookie would ride along. The defence here
// is the Origin header: a real browser ALWAYS sends Origin on
// cross-site POST/PUT/PATCH/DELETE (and on same-site POSTs too), and
// a malicious site cannot forge its Origin — the browser sets it.
// So: state-changing requests whose Origin is present but NOT on the
// CORS allow-list are rejected. Requests with NO Origin header (curl,
// tests, server-to-server, non-browser clients) are allowed, because
// they cannot be a browser CSRF attack.
const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const request = ctx.switchToHttp().getRequest();
    const method: string = request.method ?? '';
    if (!STATE_CHANGING.has(method.toUpperCase())) return true;

    const origin: string | undefined = request.headers?.origin;
    if (!origin) return true; // non-browser client — no CSRF possible
    if (ALLOWED_ORIGINS.includes(origin)) return true;

    throw new ForbiddenException('Origin not allowed');
  }
}
