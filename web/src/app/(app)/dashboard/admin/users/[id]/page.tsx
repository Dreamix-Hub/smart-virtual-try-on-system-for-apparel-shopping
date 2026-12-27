import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { accountName, categoryLabel, dateFormat, dateTimeFormat, number } from "@/components/admin/format";
import { AccountBadges, ActionLog, TryOnStatusBadge } from "@/components/admin/parts";
import { AccountControls, AdjustCreditsForm } from "@/components/admin/user-actions";
import { Stat } from "@/components/charts/daily-bar-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdminUserDetail } from "@/lib/api/admin";
import { backendGet, getCurrentUser } from "@/lib/api/server";

export const metadata: Metadata = { title: "Account · Admin" };

const kindLabel = {
  signup_bonus: "Free credits",
  purchase: "Purchase",
  tryon: "Try-on",
  refund: "Refund",
  adjustment: "Admin change",
} as const;

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [detail, me] = await Promise.all([backendGet<AdminUserDetail>(`/api/admin/users/${id}`), getCurrentUser()]);
  if (!detail) notFound();
  const { user } = detail;

  return (
    <>
      <Link
        href="/dashboard/admin/users"
        className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> All accounts
      </Link>
      <div className="mb-8 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">{accountName(user)}</h1>
          <AccountBadges user={user} />
        </div>
        <p className="break-all text-muted-foreground">{user.email}</p>
        <p className="text-sm text-muted-foreground">
          Joined {dateFormat.format(new Date(user.created_at))} ·{" "}
          {user.last_login_at
            ? `last signed in ${dateTimeFormat.format(new Date(user.last_login_at))}`
            : "never signed in"}{" "}
          ·{" "}
          {[detail.has_password && "password", detail.google_linked && "Google"].filter(Boolean).join(" and ") ||
            "no sign-in method"}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Credits" value={number.format(user.credit_balance)} />
          <Stat
            label="Try-ons"
            value={number.format(detail.tryons_total)}
            note={`${number.format(detail.tryons_done)} done · ${number.format(detail.tryons_failed)} failed`}
          />
          <Stat label="Through the API" value={number.format(detail.tryons_api)} note="try-ons" />
          <Stat label="Active API keys" value={number.format(detail.active_api_keys)} />
        </dl>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Change credits</CardTitle>
              <CardDescription>Up to 1,000 at a time. Every change is recorded with your name.</CardDescription>
            </CardHeader>
            <CardContent>
              <AdjustCreditsForm user={user} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle as="h2">Account</CardTitle>
              <CardDescription>Disable it to stop all use, or change who can open these admin pages.</CardDescription>
            </CardHeader>
            <CardContent>
              <AccountControls user={user} isSelf={me?.id === user.id} />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle as="h2">Credit history</CardTitle>
            <CardDescription>The latest 20 changes, as the account holder sees them.</CardDescription>
          </CardHeader>
          <CardContent>
            {detail.transactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No credit changes yet.</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {detail.transactions.map((t) => (
                  <li key={t.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-foreground">
                        <span className="font-medium">{kindLabel[t.kind] ?? t.kind}</span>
                        {t.description && t.description !== kindLabel[t.kind] && (
                          <span className="text-muted-foreground"> · {t.description}</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">{dateTimeFormat.format(new Date(t.created_at))}</p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="font-medium text-foreground">
                        {t.amount > 0 ? `+${t.amount}` : `−${Math.abs(t.amount)}`}
                      </p>
                      <p className="text-xs text-muted-foreground">balance {t.balance_after}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h2">Latest try-ons</CardTitle>
            <CardDescription>The 10 most recent, with the technical cause of any failure.</CardDescription>
          </CardHeader>
          <CardContent>
            {detail.tryons.length === 0 ? (
              <p className="text-sm text-muted-foreground">No try-ons yet.</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {detail.tryons.map((t) => (
                  <li key={t.id} className="flex flex-col gap-1.5 px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <TryOnStatusBadge status={t.status} />
                      <span className="text-foreground">{categoryLabel[t.category]}</span>
                      {t.from_api && <span className="text-xs text-muted-foreground">via API</span>}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {dateTimeFormat.format(new Date(t.created_at))}
                      </span>
                    </div>
                    {t.failure_detail && (
                      <p className="break-words font-mono text-xs text-muted-foreground">{t.failure_detail}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h2">Admin actions on this account</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionLog actions={detail.actions} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
