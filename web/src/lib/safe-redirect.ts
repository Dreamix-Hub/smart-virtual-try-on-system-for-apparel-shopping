/**
 * Only allow redirects to paths on this site, so ?next= can't send someone to
 * another domain after they log in ("//evil.com" and "/\evil.com" are rejected).
 */
export function safeNextPath(next: string | string[] | undefined, fallback = "/") {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
