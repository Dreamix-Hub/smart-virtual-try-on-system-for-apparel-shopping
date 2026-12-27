import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, History, KeyRound, Sparkles, Wallet } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { displayName } from "@/lib/api/auth";
import { getCurrentUser } from "@/lib/api/server";
import { FREE_TRYONS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Dashboard" };

const shortcuts = [
  {
    href: "/dashboard/history",
    icon: History,
    title: "Your try-ons",
    text: "Every look you try is saved here, so you can compare outfits side by side.",
  },
  {
    href: "/dashboard/credits",
    icon: Wallet,
    title: "Credits",
    text: `Every confirmed account gets ${FREE_TRYONS} free try-ons. Top up with a credit pack when you need more.`,
  },
  {
    href: "/dashboard/developers",
    icon: KeyRound,
    title: "Developer API",
    text: "Add try-on to your own store with an API key. Same credits as the website.",
  },
];

export default async function DashboardPage() {
  const user = await getCurrentUser(); // the layout already guarantees a user
  const name = user ? displayName(user) : "there";

  return (
    <>
      <PageHeader title={`Welcome, ${name}`} description="This is your SENEXA space: try-ons, credits and account in one place." />

      <Card className="relative overflow-hidden">
        <div aria-hidden="true" className="absolute -right-16 -top-16 size-64 rounded-full bg-accent-soft/70 blur-2xl" />
        <div className="relative flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <Badge variant="accent">
              <Sparkles aria-hidden="true" /> Coming soon
            </Badge>
            <h2 className="mt-4 font-display text-2xl text-foreground sm:text-3xl">Your first try-on</h2>
            <p className="mt-2 text-muted-foreground">
              Upload one photo of yourself, pick a kurta, waistcoat or shalwar kameez, and see how it looks on you.
              We&apos;re putting the finishing touches on it.
            </p>
          </div>
          <Link
            href="/#how-it-works"
            className="inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-full border border-border-strong px-6 text-sm font-medium text-foreground transition-colors hover:bg-secondary md:self-center"
          >
            See how it works <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </Card>

      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {shortcuts.map((item) => (
          <li key={item.href}>
            <Card interactive className="h-full">
              <Link href={item.href} className="flex h-full flex-col gap-3 p-6 outline-none">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-foreground">
                  <item.icon aria-hidden="true" className="size-5" />
                </span>
                <span className="font-display text-xl text-foreground">
                  {item.href === "/dashboard/credits" && user
                    ? `${user.credit_balance} ${user.credit_balance === 1 ? "credit" : "credits"}`
                    : item.title}
                </span>
                <span className="text-sm text-muted-foreground">{item.text}</span>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
