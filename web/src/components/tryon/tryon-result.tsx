"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Shirt, Sparkles } from "lucide-react";
import { useSession } from "@/components/auth/session-provider";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/api/auth";
import { downloadUrl, isFinished, type TryOn } from "@/lib/api/tryons";
import { categoryName } from "./category-picker";
import { DeleteTryOn } from "./delete-tryon";
import { formatTryOnDate, StatusBadge, TryOnDone, TryOnFailed, TryOnProgress, useTryOnPolling } from "./tryon-view";

/** One try-on at its own address: keeps polling while it renders, then shows the outcome. */
export function TryOnResult({ initial }: { initial: TryOn }) {
  const [tryon, setTryon] = React.useState(initial);
  const { setUser } = useSession();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const wasRunning = React.useRef(!isFinished(initial));

  useTryOnPolling(tryon, (latest) => {
    setTryon(latest);
    if (isFinished(latest)) {
      // A failure refunds the credit: show the new balance in the sidebar.
      getSession()
        .then((user) => user && setUser(user))
        .catch(() => undefined);
    }
  });

  // Announce the outcome when it arrives while the page is open.
  React.useEffect(() => {
    if (wasRunning.current && isFinished(tryon)) {
      wasRunning.current = false;
      headingRef.current?.focus();
    }
  }, [tryon]);

  const name = categoryName(tryon.category);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">{name} try-on</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <time dateTime={tryon.created_at}>{formatTryOnDate(tryon.created_at)}</time>
          </p>
        </div>
        <StatusBadge tryon={tryon} />
      </div>

      {tryon.status === "done" ? (
        <TryOnDone
          tryon={tryon}
          personSrc={tryon.person_image_url}
          garmentSrc={tryon.garment_image_url}
          headingRef={headingRef}
          actions={
            <>
              {tryon.result_url && (
                <Button asChild variant="primary">
                  <a href={downloadUrl(tryon.result_url)} download>
                    <Download aria-hidden="true" /> Download
                  </a>
                </Button>
              )}
              <Button asChild variant="accent">
                <Link href="/dashboard/try-on">
                  <Shirt aria-hidden="true" /> Try another garment
                </Link>
              </Button>
              <DeleteTryOn tryonId={tryon.id} />
            </>
          }
          footer={<p className="text-xs text-muted-foreground">This try-on used 1 credit.</p>}
        />
      ) : tryon.status === "failed" ? (
        <TryOnFailed
          tryon={tryon}
          headingRef={headingRef}
          actions={
            <>
              <Button asChild variant="accent">
                <Link href="/dashboard/try-on">
                  <Sparkles aria-hidden="true" /> Start a new try-on
                </Link>
              </Button>
              <DeleteTryOn tryonId={tryon.id} />
            </>
          }
        />
      ) : (
        <TryOnProgress tryon={tryon} personSrc={tryon.person_image_url} startedAt={Date.parse(tryon.created_at)} />
      )}
    </div>
  );
}
