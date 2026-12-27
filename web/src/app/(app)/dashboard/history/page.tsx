import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { TryOnHistory } from "@/components/tryon/tryon-history";
import { Button } from "@/components/ui/button";
import type { TryOnPage } from "@/lib/api/tryons";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const page = await backendGet<TryOnPage>("/api/tryons?limit=24");

  return (
    <>
      <PageHeader
        title="History"
        description="Every try-on you make, saved in one place. Open one to download it or delete it."
        actions={
          <Button asChild variant="accent">
            <Link href="/dashboard/try-on">
              <Sparkles aria-hidden="true" /> New try-on
            </Link>
          </Button>
        }
      />
      {page ? (
        <TryOnHistory initial={page} />
      ) : (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load your try-ons. Refresh to try again.</p>
      )}
    </>
  );
}
