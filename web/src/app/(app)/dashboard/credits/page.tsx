import type { Metadata } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { FREE_TRYONS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Credits" };

export default function CreditsPage() {
  return (
    <>
      <PageHeader title="Credits" description="One credit is one try-on, on the website or through the API." />
      <ComingSoon
        icon={Wallet}
        title="Your balance will live here"
        action={
          <Button asChild variant="secondary">
            <Link href="/pricing">See credit packs</Link>
          </Button>
        }
      >
        Every account starts with {FREE_TRYONS} free try-ons. You&apos;ll be able to buy credit packs in rupees and
        see every top-up and try-on here. Credits never expire.
      </ComingSoon>
    </>
  );
}
