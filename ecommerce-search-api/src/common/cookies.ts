// Cookie helpers for the HttpOnly auth cookie.
//
// The JWT lives in a cookie named `shop_token` instead of localStorage,
// so JavaScript on the page (including any injected script) cannot read
// it. The token is STILL returned in the JSON body of login/register so
// already-deployed frontends keep working until they are updated.
//
// Flags are environment-aware because the frontend and the API are on
// DIFFERENT domains (Vercel vs Railway), so the cookie is cross-site:
//   - production (NODE_ENV=production): Secure + SameSite=None — the
//     only combination browsers accept for cross-site cookies, and it
//     requires HTTPS (Railway serves HTTPS).
//   - dev / test (anything else): Secure=false + SameSite=Lax —
//     localhost is plain http, so a Secure cookie would never be set.
// Max-Age is 7 days, matching the JWT expiry (JWT_EXPIRES_IN default 7d).

export const AUTH_COOKIE_NAME = 'shop_token';
export const AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthCookieOptions {
  httpOnly: boolean;
  path: string;
  maxAge?: number;
  secure: boolean;
  sameSite: 'none' | 'lax';
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

/** Flags for setting the auth cookie (same in prod and dev except secure/sameSite). */
export function authCookieOptions(): AuthCookieOptions {
  const production = isProductionEnv();
  return {
    httpOnly: true,
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
    secure: production,
    sameSite: production ? 'none' : 'lax',
  };
}

/** Flags for clearing the auth cookie — path/secure/sameSite must match the set flags. */
export function clearAuthCookieOptions(): AuthCookieOptions {
  const production = isProductionEnv();
  return {
    httpOnly: true,
    path: '/',
    secure: production,
    sameSite: production ? 'none' : 'lax',
  };
}

/** Set the auth cookie on an Express response. */
export function setAuthCookie(
  res: { cookie: (name: string, value: string, options: AuthCookieOptions) => void },
  token: string,
): void {
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());
}

/** Clear the auth cookie on an Express response (Max-Age 0 via clearCookie). */
export function clearAuthCookie(res: {
  clearCookie: (name: string, options: AuthCookieOptions) => void;
}): void {
  res.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
}

/** Parse a raw `Cookie:` header into a name -> value map. No dependency. */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (name) out[name] = decodeURIComponent(value);
  }
  return out;
}
