import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { FREE_TRYONS } from "@/lib/pricing";

const points = [
  { value: "1", label: "credit per try-on" },
  { value: "PKR", label: "prices, local payment methods" },
  { value: "0", label: "subscriptions or monthly fees" },
] as const;

export function PricingTeaser() {
  return (
    <section aria-labelledby="pricing-title" className="pb-20 sm:pb-24">
      <Container>
        <div className="grid gap-10 rounded-2xl border border-border bg-surface p-8 shadow-sm sm:p-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div className="flex flex-col items-start gap-5">
            <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-accent">
              <span aria-hidden="true" className="h-px w-8 bg-ornament" />
              Pricing
            </p>
            <h2 id="pricing-title" className="font-display text-3xl text-foreground sm:text-4xl">
              Credit packs, not subscriptions
            </h2>
            <p className="text-lg text-muted-foreground">
              Start with {FREE_TRYONS} free try-ons when you sign up. Need more
              before the wedding? Top up with a credit pack. Credits never
              expire.
            </p>
            <Button asChild variant="link" className="text-base">
              <Link href="/pricing">
                See credit packs <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-border border-y border-border py-6">
            {points.map((p) => (
              <div key={p.label} className="flex flex-col-reverse gap-1 px-3 text-center sm:px-5">
                <dt className="text-xs text-muted-foreground sm:text-sm">{p.label}</dt>
                <dd className="font-display text-3xl text-foreground sm:text-4xl">{p.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Container>
    </section>
  );
}
