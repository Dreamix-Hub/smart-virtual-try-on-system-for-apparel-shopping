"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { getTryOn, isFinished, type TryOn } from "@/lib/api/tryons";
import { cn } from "@/lib/utils";
import { categoryName } from "./category-picker";

const POLL_MS = 2500;

/**
 * Polls an unfinished try-on every 2.5 s and reports each new state. Stops once it is done
 * or failed (the backend fails stuck ones after 10 minutes). Network blips wait a tick.
 */
export function useTryOnPolling(tryon: TryOn | null, onUpdate: (tryon: TryOn) => void) {
  const id = tryon && !isFinished(tryon) ? tryon.id : null;
  const onUpdateRef = React.useRef(onUpdate);
  React.useEffect(() => {
    onUpdateRef.current = onUpdate;
  });

  React.useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const latest = await getTryOn(id!);
        if (cancelled) return;
        onUpdateRef.current(latest);
        if (isFinished(latest)) return;
      } catch {
        // try again on the next tick
      }
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    }
    timer = setTimeout(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id]);
}

const dateFormat = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatTryOnDate(iso: string) {
  return dateFormat.format(new Date(iso));
}

export function StatusBadge({ tryon }: { tryon: TryOn }) {
  if (tryon.status === "done") return <Badge variant="success">Ready</Badge>;
  if (tryon.status === "failed") return <Badge variant="danger">Failed, credit refunded</Badge>;
  return <Badge variant="warning">In progress</Badge>;
}

const steps = [
  { key: "received", label: "Photos received" },
  { key: "pending", label: "Preparing your photos" },
  { key: "processing", label: "Dressing you in the garment" },
] as const;

/** Shown while the try-on renders. */
export function TryOnProgress({
  tryon,
  personSrc,
  startedAt,
}: {
  tryon: TryOn;
  personSrc: string | null;
  startedAt: number;
}) {
  const [seconds, setSeconds] = React.useState(() => Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
  React.useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  const current = tryon.status === "processing" ? 2 : 1;

  return (
    <Card className="grid gap-8 p-6 sm:p-8 md:grid-cols-[minmax(0,18rem)_1fr] md:items-center">
      <div className="relative mx-auto aspect-[3/4] w-full max-w-72 overflow-hidden rounded-xl border border-border bg-muted">
        {personSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={personSrc} alt="" className="size-full object-contain opacity-70" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-transparent via-accent-soft/80 to-transparent motion-safe:animate-scan"
        />
      </div>

      <div>
        <h2 className="font-display text-2xl text-foreground sm:text-3xl">Creating your try-on</h2>
        <p className="mt-2 text-muted-foreground">
          Your {categoryName(tryon.category).toLowerCase()} is on its way. This usually takes under a minute. You can
          leave this page and come back: the link stays the same.
        </p>
        <ol className="mt-6 flex flex-col gap-4" aria-live="polite">
          {steps.map((step, index) => {
            const done = index < current;
            const active = index === current;
            return (
              <li key={step.key} className="flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border",
                    done && "border-success bg-success-soft text-success",
                    active && "border-accent text-accent",
                    !done && !active && "border-border text-muted-foreground",
                  )}
                >
                  {done ? <Check aria-hidden="true" className="size-4" /> : active ? <Spinner /> : index + 1}
                </span>
                <span
                  className={cn(done || active ? "text-foreground" : "text-muted-foreground", active && "font-medium")}
                >
                  {step.label}
                  {done && <span className="sr-only"> (done)</span>}
                  {active && <span className="sr-only"> (in progress)</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="mt-6 text-xs tabular-nums text-muted-foreground" aria-hidden="true">
          {seconds}s
        </p>
      </div>
    </Card>
  );
}

/** A finished try-on: the result next to the two input photos, with the caller's actions. */
export function TryOnDone({
  tryon,
  personSrc,
  garmentSrc,
  headingRef,
  actions,
  footer,
}: {
  tryon: TryOn;
  personSrc: string | null;
  garmentSrc: string | null;
  headingRef?: React.Ref<HTMLHeadingElement>;
  actions: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const name = categoryName(tryon.category).toLowerCase();
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card className="overflow-hidden">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-xl bg-muted">
          {tryon.result_url && (
            // The result is a full-size Cloudinary image; show it as is.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tryon.result_url} alt={`You wearing the ${name}`} className="size-full object-contain" />
          )}
        </div>
      </Card>

      <div className="flex flex-col gap-6">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl text-foreground outline-none sm:text-3xl">
            Here&apos;s your look
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            The {name}, on you. Remember, this is a preview: real fabric drapes a little differently.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { src: personSrc, caption: "Your photo" },
            { src: garmentSrc, caption: "The garment" },
          ].map(({ src, caption }) => (
            <figure key={caption} className="flex flex-col gap-1.5">
              <div className="aspect-[3/4] overflow-hidden rounded-lg border border-border bg-surface">
                {src && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" className="size-full object-contain" />
                )}
              </div>
              <figcaption className="text-xs text-muted-foreground">{caption}</figcaption>
            </figure>
          ))}
        </div>

        <div className="flex flex-col gap-3">{actions}</div>
        {footer}
      </div>
    </div>
  );
}

/** A failed try-on: what happened (the credit is back) and the caller's actions. */
export function TryOnFailed({
  tryon,
  headingRef,
  actions,
}: {
  tryon: TryOn;
  headingRef?: React.Ref<HTMLHeadingElement>;
  actions: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-6 p-6 sm:p-8">
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl text-foreground outline-none sm:text-3xl">
          That didn&apos;t work
        </h2>
        <div className="mt-4">
          <FormAlert>
            {tryon.error_message ?? "We couldn't create this try-on. Your credit has been refunded."}
          </FormAlert>
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">{actions}</div>
    </Card>
  );
}
