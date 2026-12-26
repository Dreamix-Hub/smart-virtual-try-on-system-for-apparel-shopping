import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { getCurrentUser } from "@/lib/api/server";
import { FREE_TRYONS } from "@/lib/pricing";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Create your account",
  description: `Create a free SENEXA account and get ${FREE_TRYONS} try-ons on the house.`,
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeNextPath((await searchParams).next);
  if (await getCurrentUser()) redirect(next);

  return (
    <>
      <h1 className="font-display text-4xl text-foreground">Create your account</h1>
      <p className="mb-8 mt-2 text-muted-foreground">
        Get {FREE_TRYONS} free try-ons. No card needed.
      </p>
      <SignupForm next={next} />
    </>
  );
}
