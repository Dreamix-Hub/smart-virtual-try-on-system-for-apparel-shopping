import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "senexa_session";

/**
 * Fast path for signed-out visitors: no session cookie means straight to log in, with a
 * way back. Whether the cookie is still valid is checked by the dashboard layout.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/dashboard", "/dashboard/:path*"] };
