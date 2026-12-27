import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { number } from "@/components/admin/format";
import { ActionLog } from "@/components/admin/parts";
import { TryOnsChart } from "@/components/admin/tryons-chart";
import { Stat } from "@/components/charts/daily-bar-chart";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdminStats } from "@/lib/api/admin";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminOverviewPage() {
  const stats = await backendGet<AdminStats>("/api/admin/stats");
  if (!stats) {
    return (
      <>
        <PageHeader title="Admin" />
        <p className="text-sm text-muted-foreground">Couldn&apos;t load the numbers. Refresh to try again.</p>
      </>
    );
  }
  const { users, tryons, api } = stats;
  const failRate = tryons.last_7d ? Math.round((tryons.failed_7d / tryons.last_7d) * 100) : 0;

  return (
    <>
      <PageHeader title="Admin" description="How SENEXA is doing across every account. Days are in Pakistan time." />
      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            label="Accounts"
            value={number.format(users.total)}
            note={`${number.format(users.verified)} verified · ${number.format(users.new_7d)} new this week`}
          />
          <Stat
            label="Try-ons, last 7 days"
            value={number.format(tryons.last_7d)}
            note={`${number.format(tryons.last_24h)} today · ${number.format(tryons.api_7d)} through the API`}
          />
          <Stat
            label="Failed, last 7 days"
            value={number.format(tryons.failed_7d)}
            note={tryons.last_7d ? `${failRate}% of try-ons` : undefined}
          />
          <Stat
            label="Credits spent, 7 days"
            value={number.format(stats.credits_spent_7d)}
            note={`${number.format(api.active_keys)} active API keys`}
          />
        </dl>

        <Card>
          <CardContent className="pt-6">
            <TryOnsChart days={stats.daily_tryons} />
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Needs a look</CardTitle>
              <CardDescription>Things an admin may want to act on.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <AttentionLink href="/dashboard/admin/tryons" label="Failed try-ons this week" count={tryons.failed_7d} />
              <AttentionLink
                href="/dashboard/admin/users?status=unverified"
                label="Accounts waiting to verify their email"
                count={users.total - users.verified}
              />
              <AttentionLink
                href="/dashboard/admin/users?status=disabled"
                label="Disabled accounts"
                count={users.disabled}
              />
              <AttentionLink href="/dashboard/admin/users?role=admin" label="Admins" count={users.admins} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle as="h2">Recent admin actions</CardTitle>
              <CardDescription>Credit changes, disabled accounts and role changes, by whom.</CardDescription>
            </CardHeader>
            <CardContent>
              <ActionLog actions={stats.recent_actions} showTarget />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function AttentionLink({ href, label, count }: { href: string; label: string; count: number }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border px-4 transition-colors hover:bg-muted"
    >
      <span className="text-foreground">{label}</span>
      <span className="flex items-center gap-2 tabular-nums text-muted-foreground">
        {number.format(count)}
        <ArrowRight aria-hidden="true" className="size-4" />
      </span>
    </Link>
  );
}
