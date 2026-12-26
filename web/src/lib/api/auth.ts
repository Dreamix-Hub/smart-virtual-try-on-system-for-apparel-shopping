import { apiFetch } from "./client";

/** Mirrors backend/models/user.py (UserRead). */
export type User = {
  id: string;
  email: string;
  full_name: string | null;
  is_email_verified: boolean;
  is_active: boolean;
  created_at: string;
};

export type SignupInput = { email: string; password: string; full_name?: string };
export type LoginInput = { email: string; password: string };

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export function signup(input: SignupInput) {
  return apiFetch<User>("/api/auth/signup", { method: "POST", body: JSON.stringify(input) });
}

export function login(input: LoginInput) {
  return apiFetch<User>("/api/auth/login", { method: "POST", body: JSON.stringify(input) });
}

export function logout() {
  return apiFetch<void>("/api/auth/logout", { method: "POST" });
}

export function getMe() {
  return apiFetch<User>("/api/auth/me");
}

/** The signed-in user or null. Always 200, so signed-out visitors don't log a 401. */
export function getSession() {
  return apiFetch<User | null>("/api/auth/session");
}

/** First name for greetings, falling back to the part of the email before @. */
export function displayName(user: User) {
  return user.full_name?.split(/\s+/)[0] || user.email.split("@")[0];
}

export function verifyEmail(token: string) {
  return apiFetch<User>("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });
}

/** Emails a new verification link. Always succeeds (202) whether or not the account exists. */
export function resendVerificationEmail(email: string) {
  return apiFetch<null>("/api/auth/verify-email/resend", { method: "POST", body: JSON.stringify({ email }) });
}

export function forgotPassword(email: string) {
  return apiFetch<null>("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

export function resetPassword(token: string, password: string) {
  return apiFetch<void>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}
