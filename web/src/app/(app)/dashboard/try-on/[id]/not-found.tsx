import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A try-on link that is wrong, deleted, or belongs to another account. */
export default function TryOnNotFound() {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border-strong/60 bg-surface px-6 py-14 text-center sm:py-20">
      <span className="flex size-14 items-center justify-center rounded-full bg-muted text-foreground">
        <SearchX aria-hidden="true" className="size-6" />
      </span>
      <h1 className="mt-5 font-display text-2xl text-foreground">We couldn&apos;t find that try-on</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        The link may be mistyped, or the try-on belongs to a different account. Try-ons are private to the account
        that made them.
      </p>
      <Button asChild variant="accent" className="mt-6">
        <Link href="/dashboard/try-on">Start a new try-on</Link>
      </Button>
    </div>
  );
}
