"use client";

import * as React from "react";
import Link from "next/link";
import { CircleAlert, Sparkles } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api/client";
import { listTryOns, type TryOn, type TryOnPage } from "@/lib/api/tryons";
import { categoryName } from "./category-picker";
import { formatTryOnDate, StatusBadge } from "./tryon-view";

/** Every try-on as a picture grid, newest first, with "Show older try-ons". */
export function TryOnHistory({ initial }: { initial: TryOnPage }) {
  const [items, setItems] = React.useState(initial.items);
  const [next, setNext] = React.useState(initial.next_before);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string>();

  async function loadMore() {
    if (!next) return;
    setLoading(true);
    setError(undefined);
    try {
      const page = await listTryOns(next);
      setItems((current) => [...current, ...page.items]);
      setNext(page.next_before);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't load more. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed border-border-strong/60 bg-surface px-6 py-14 text-center sm:py-20">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Sparkles aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-5 font-display text-2xl text-foreground">No try-ons yet</h2>
        <p className="mt-2 max-w-md text-muted-foreground">
          Every look you try is saved here, so you can compare outfits, download them or show them to family before you
          decide.
        </p>
        <Button asChild variant="accent" className="mt-6">
          <Link href="/dashboard/try-on">Start your first try-on</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ul className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
        {items.map((tryon) => (
          <li key={tryon.id}>
            <HistoryCard tryon={tryon} />
          </li>
        ))}
      </ul>
      {error && <FormAlert>{error}</FormAlert>}
      {next && (
        <Button
          variant="secondary"
          className="self-center"
          onClick={loadMore}
          loading={loading}
          loadingLabel="Loading…"
        >
          Show older try-ons
        </Button>
      )}
    </div>
  );
}

function HistoryCard({ tryon }: { tryon: TryOn }) {
  const name = categoryName(tryon.category);
  const image = tryon.status === "done" ? tryon.result_url : tryon.person_image_url;

  return (
    <Link
      href={`/dashboard/try-on/${tryon.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-[box-shadow,border-color] duration-200 ease-out-soft hover:border-border-strong hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-[3/4] bg-muted">
        {image && (
          // Full-size Cloudinary images; lazy so a long history doesn't load all at once.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            className={
              tryon.status === "done" ? "size-full object-contain" : "size-full object-contain opacity-50 grayscale"
            }
          />
        )}
        {tryon.status === "failed" && (
          <span className="absolute inset-0 flex items-center justify-center text-danger">
            <CircleAlert aria-hidden="true" className="size-8" />
          </span>
        )}
        {(tryon.status === "pending" || tryon.status === "processing") && (
          <span className="absolute inset-0 flex items-center justify-center text-accent">
            <Spinner className="size-7" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <span className="font-medium text-foreground">{name}</span>
        <time dateTime={tryon.created_at} className="text-xs text-muted-foreground">
          {formatTryOnDate(tryon.created_at)}
        </time>
        <span className="mt-auto pt-1">
          <StatusBadge tryon={tryon} />
        </span>
      </div>
    </Link>
  );
}
