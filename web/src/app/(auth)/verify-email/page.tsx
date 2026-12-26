import type { Metadata } from "next";
import { VerifyEmail } from "@/components/auth/verify-email";

export const metadata: Metadata = {
  title: "Confirm your email",
  // The token is in the URL: don't leak it to other sites through the Referer header.
  referrer: "no-referrer",
  robots: { index: false },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await searchParams).token;
  return <VerifyEmail token={typeof token === "string" ? token : ""} />;
}
