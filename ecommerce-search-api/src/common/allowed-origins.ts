// CORS allow-list — the ONLY browser origins allowed to call this API.
// Used both by the CORS setup in main.ts and by the CSRF guard, so the
// two can never drift apart. Vercel preview deployments are NOT on the
// list (they get a fresh *.vercel.app URL per deployment).
export const ALLOWED_ORIGINS: string[] = [
  'https://ecommerce-search-platform.vercel.app',
  'https://ecommerce-search-platform-cvvizzxuq-ezzat462.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
];
