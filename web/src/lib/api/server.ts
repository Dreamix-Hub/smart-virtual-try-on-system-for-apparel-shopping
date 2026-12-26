import { cookies } from "next/headers";
import { backendUrl } from "@/lib/env";
import type { User } from "./auth";

const SESSION_COOKIE = "senexa_session";

/**
 * The signed-in user, for server components. Forwards the session cookie to
 * the backend. Returns null when signed out or when the backend is unreachable.
 */
export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const response = await fetch(`${backendUrl}/api/auth/me`, {
      headers: { cookie: `${SESSION_COOKIE}=${token}`, accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const body = await response.json();
    return body.status ? (body.data as User) : null;
  } catch {
    return null;
  }
}
