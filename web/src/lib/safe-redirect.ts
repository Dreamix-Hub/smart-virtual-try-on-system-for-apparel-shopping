/** Where people land after logging in when no other page was asked for. */
export const AFTER_LOGIN_PATH = "/dashboard";

/**
 * Only allow redirects to paths on this site, so ?next= can't send someone to
 * another domain after they log in ("//evil.com" and "/\evil.com" are rejected).
 */
export function safeNextPath(next: string | string[] | undefined, fallback = AFTER_LOGIN_PATH) {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}

/** `path`, plus ?next= only when it differs from the default, to keep links tidy. */
export function withNext(path: string, next: string) {
  return next === AFTER_LOGIN_PATH ? path : `${path}?next=${encodeURIComponent(next)}`;
}
