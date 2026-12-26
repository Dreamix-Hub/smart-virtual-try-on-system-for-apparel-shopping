/**
 * Server-side configuration. Not exposed to the browser: the browser talks to
 * the backend through the same-origin /api proxy (see next.config.ts), so the
 * session cookie is first-party.
 *
 * BACKEND_URL is the FastAPI base URL. NEXT_PUBLIC_API_BASE_URL is still read
 * as a fallback so existing .env.local files keep working.
 */
export const backendUrl = (
  process.env.BACKEND_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");
