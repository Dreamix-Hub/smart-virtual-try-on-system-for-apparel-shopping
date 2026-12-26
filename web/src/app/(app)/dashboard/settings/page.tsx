import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { PageHeader } from "@/components/dashboard/page-header";
import { getCurrentUser } from "@/lib/api/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/settings");
  return (
    <>
      <PageHeader title="Settings" description="Your profile, password and sign-in." />
      <AccountSettings initialUser={user} />
    </>
  );
}
