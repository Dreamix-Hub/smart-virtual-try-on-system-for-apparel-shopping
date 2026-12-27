"use client";

import * as React from "react";
import { Gift, Minus, Plus, RotateCcw, ShoppingBag, type LucideIcon } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { getCreditTransactions, type CreditKind, type CreditTransaction } from "@/lib/api/credits";
import { cn } from "@/lib/utils";

const kindIcon: Record<CreditKind, LucideIcon> = {
  signup_bonus: Gift,
  purchase: ShoppingBag,
  tryon: Minus,
  refund: RotateCcw,
  adjustment: Plus,
};

const dateFormat = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-PK", { hour: "numeric", minute: "2-digit" });

/** The credit ledger, newest first, with "Show more" for older entries. */
export function CreditHistory({ initial }: { initial: { items: CreditTransaction[]; next_before: string | null } }) {
  const [items, setItems] = React.useState(initial.items);
  const [next, setNext] = React.useState(initial.next_before);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string>();

  async function loadMore() {
    if (!next) return;
    setLoading(true);
    setError(undefined);
    try {
      const page = await getCreditTransactions(next);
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
      <p className="rounded-lg border border-dashed border-border-strong/60 px-6 py-10 text-center text-sm text-muted-foreground">
        No activity yet. Confirmed accounts get their free try-ons here.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {items.map((t) => {
          // An admin can remove credits too: an adjustment shows its own direction.
          const Icon = t.kind === "adjustment" && t.amount < 0 ? Minus : (kindIcon[t.kind] ?? Plus);
          const date = new Date(t.created_at);
          const positive = t.amount > 0;
          return (
            <li key={t.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full",
                  positive ? "bg-success-soft text-success" : "bg-muted text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{t.description}</p>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={t.created_at}>
                    {dateFormat.format(date)}, {timeFormat.format(date)}
                  </time>
                </p>
              </div>
              <div className="text-right">
                <p className={cn("text-sm font-semibold tabular-nums", positive ? "text-success" : "text-foreground")}>
                  {positive ? "+" : "−"}
                  {Math.abs(t.amount)}
                  <span className="sr-only">{Math.abs(t.amount) === 1 ? " credit" : " credits"}</span>
                </p>
                <p className="text-xs tabular-nums text-muted-foreground">Balance {t.balance_after}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {error && <FormAlert>{error}</FormAlert>}
      {next && (
        <Button variant="secondary" size="sm" className="self-center" onClick={loadMore} loading={loading} loadingLabel="Loading…">
          Show older activity
        </Button>
      )}
    </div>
  );
}
