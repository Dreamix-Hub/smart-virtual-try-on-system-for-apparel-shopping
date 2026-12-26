import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getCurrentUser } from "@/lib/api/server";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Signed-in area. The middleware already sent visitors without a session cookie to log in;
 * this catches expired or revoked sessions (and unverified accounts, which the backend
 * never treats as signed in).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  return <DashboardShell initialUser={user}>{children}</DashboardShell>;
}
