import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/api/server";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getCurrentUser()) redirect(next);

  return (
    <>
      <h1 className="font-display text-4xl text-foreground">Welcome back</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Log in to try on outfits and see your history.</p>
      <LoginForm
        next={next}
        notice={params.reset ? "Password updated. Log in with your new password." : undefined}
      />
    </>
  );
}
