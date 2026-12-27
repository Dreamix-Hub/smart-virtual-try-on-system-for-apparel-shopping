import type { Metadata } from "next";
import Link from "next/link";
import { Infinity as InfinityIcon, Wallet } from "lucide-react";
import { CreditHistory } from "@/components/dashboard/credit-history";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { User } from "@/lib/api/auth";
import type { CreditTransactionPage } from "@/lib/api/credits";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "Credits" };

export default async function CreditsPage() {
  const [user, history] = await Promise.all([
    backendGet<User>("/api/auth/me"),
    backendGet<CreditTransactionPage>("/api/credits/transactions?limit=20"),
  ]);
  const balance = user?.credit_balance ?? 0;

  return (
    <>
      <PageHeader title="Credits" description="One credit is one try-on, on the website or through the API." />

      <Card className="relative overflow-hidden">
        <div aria-hidden="true" className="absolute -right-20 -top-20 size-72 rounded-full bg-accent-soft/70 blur-2xl" />
        <div className="relative flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Wallet aria-hidden="true" className="size-4" /> Your balance
            </p>
            <p className="mt-3 font-display text-6xl leading-none text-foreground tabular-nums">{balance}</p>
            <p className="mt-2 text-muted-foreground">
              {balance === 1 ? "credit, enough for 1 try-on" : `credits, enough for ${balance} try-ons`}
            </p>
            <p className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
              <InfinityIcon aria-hidden="true" className="size-4" /> Credits never expire.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <Badge variant="outline">Credit packs coming soon</Badge>
            <Button asChild variant="secondary">
              <Link href="/pricing">See credit packs</Link>
            </Button>
          </div>
        </div>
      </Card>

      <section aria-labelledby="activity" className="mt-10">
        <h2 id="activity" className="mb-4 font-display text-2xl text-foreground">
          Activity
        </h2>
        {history ? (
          <CreditHistory initial={history} />
        ) : (
          <p className="text-sm text-muted-foreground">Couldn&apos;t load your activity. Refresh to try again.</p>
        )}
      </section>
    </>
  );
}
