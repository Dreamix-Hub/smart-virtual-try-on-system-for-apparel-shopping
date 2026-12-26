import Link from "next/link";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPkr, pricePerTryOn, type CreditPack } from "@/lib/pricing";

export function PackCard({ pack }: { pack: CreditPack }) {
  const headingId = `pack-${pack.id}`;
  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "relative flex flex-col rounded-2xl border bg-surface p-7 shadow-sm",
        pack.featured ? "border-accent shadow-md lg:-my-4 lg:py-11" : "border-border",
      )}
    >
      {pack.featured && (
        <Badge variant="accent" className="absolute -top-3 left-7">
          Most popular
        </Badge>
      )}
      <h3 id={headingId} className="font-display text-2xl text-foreground">
        {pack.name}
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">{pack.blurb}</p>

      <p className="mt-6 flex items-baseline gap-2">
        <span className="font-display text-5xl text-foreground">{formatPkr(pack.pricePkr)}</span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {pack.credits} credits · about {formatPkr(pricePerTryOn(pack))} per try-on
      </p>

      <ul className="mt-6 flex flex-col gap-2.5 text-sm">
        {[`${pack.credits} try-ons`, "Credits never expire", "Works on the website and the API"].map((f) => (
          <li key={f} className="flex items-center gap-2.5">
            <Check aria-hidden="true" className="size-4 shrink-0 text-success" />
            {f}
          </li>
        ))}
      </ul>

      <Button asChild variant={pack.featured ? "accent" : "secondary"} className="mt-8 w-full">
        <Link href={`/signup?pack=${pack.id}`}>
          Get {pack.name}
          <span className="sr-only">, {pack.credits} credits for {formatPkr(pack.pricePkr)}</span>
        </Link>
      </Button>
    </article>
  );
}
