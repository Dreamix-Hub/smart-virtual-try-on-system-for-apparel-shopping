import { cookies } from "next/headers";
import { backendUrl } from "@/lib/env";
import type { User } from "./auth";

const SESSION_COOKIE = "senexa_session";

/**
 * The signed-in user, for server components. Forwards the session cookie to
 * the backend. Returns null when signed out or when the backend is unreachable.
 */
export async function getCurrentUser(): Promise<User | null> {
  return backendGet<User>("/api/auth/me");
}

/**
 * GET a backend path as the signed-in user (forwards the session cookie). Returns the
 * envelope's data, or null when signed out, on errors, or when the backend is unreachable.
 */
export async function backendGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const response = await fetch(`${backendUrl}${path}`, {
      headers: { cookie: `${SESSION_COOKIE}=${token}`, accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const body = await response.json();
    return body.status ? (body.data as T) : null;
  } catch {
    return null;
  }
}

export type Providers = { password: boolean; google: boolean };

/** Which sign-in methods the backend has switched on. Google is hidden if unsure. */
export async function getProviders(): Promise<Providers> {
  try {
    const response = await fetch(`${backendUrl}/api/auth/providers`, {
      headers: { accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) throw new Error(String(response.status));
    const body = await response.json();
    return { password: true, google: Boolean(body.data?.google) };
  } catch {
    return { password: true, google: false };
  }
}
