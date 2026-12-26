import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser, getProviders } from "@/lib/api/server";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Log in" };

/** Codes the backend puts in ?error= when Google sign-in doesn't work out. */
const SIGN_IN_ERRORS: Record<string, string> = {
  google_unavailable: "Google sign-in isn't available right now. Log in with your email instead.",
  google_cancelled: "Google sign-in was cancelled. Try again, or log in with your email.",
  google_failed: "We couldn't sign you in with Google. Please try again.",
  google_unverified: "Your Google account's email isn't verified, so it can't be used to sign in.",
  google_conflict:
    "This email is already linked to a different Google account. Use that Google account, or log in with your password.",
  account_disabled: "This account has been disabled. Contact support if you think this is a mistake.",
  rate_limited: "Too many attempts. Wait a few minutes and try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getCurrentUser()) redirect(next);
  const { google } = await getProviders();
  const errorCode = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <>
      <h1 className="font-display text-4xl text-foreground">Welcome back</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Log in to try on outfits and see your history.</p>
      <LoginForm
        next={next}
        notice={params.reset ? "Password updated. Log in with your new password." : undefined}
        initialError={errorCode ? (SIGN_IN_ERRORS[errorCode] ?? SIGN_IN_ERRORS.google_failed) : undefined}
        google={google}
      />
    </>
  );
}
