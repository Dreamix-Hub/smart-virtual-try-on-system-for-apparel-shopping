import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Code2, Gift, Infinity as InfinityIcon, Wallet } from "lucide-react";
import { FaqList } from "@/components/pricing/faq-list";
import { PackCard } from "@/components/pricing/pack-card";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { pricingFaq } from "@/lib/faq";
import { FREE_TRYONS, creditPacks, packsArePlaceholder } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description: `Start with ${FREE_TRYONS} free try-ons. Then buy credit packs in rupees: 1 credit = 1 try-on, no subscription, credits never expire.`,
};

const howCreditsWork = [
  { icon: Gift, title: `${FREE_TRYONS} free try-ons`, body: "Every new account starts with free credits. No card needed." },
  { icon: Wallet, title: "1 credit = 1 try-on", body: "Pay only for what you use. No subscription, nothing renews." },
  { icon: InfinityIcon, title: "Never expire", body: "Credits wait in your account for the next wedding or Eid." },
  { icon: Code2, title: "One wallet", body: "The same credits work on the website and through the API." },
] as const;

export default function PricingPage() {
  return (
    <>
      <section aria-labelledby="pricing-title" className="pb-12 pt-16 sm:pt-20">
        <Container>
          <SectionHeading
            as="h1"
            id="pricing-title"
            align="center"
            eyebrow="Pricing"
            title="Pay per try-on, in rupees"
            description={`Start with ${FREE_TRYONS} free try-ons. When you need more, buy a credit pack. No subscription, and credits never expire.`}
          />
        </Container>
      </section>

      <section aria-labelledby="packs-title" className="pb-20">
        <Container>
          <h2 id="packs-title" className="sr-only">
            Credit packs
          </h2>
          {packsArePlaceholder && (
            <p
              role="note"
              className="mx-auto mb-10 max-w-xl rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-center text-sm text-warning"
            >
              Sample prices for layout review. Final pack sizes and prices are not set yet.
            </p>
          )}
          <div className="mx-auto grid max-w-5xl items-stretch gap-6 md:grid-cols-3 lg:items-center">
            {creditPacks.map((pack) => (
              <PackCard key={pack.id} pack={pack} />
            ))}
          </div>

          <div className="mx-auto mt-10 flex max-w-5xl flex-col items-start justify-between gap-4 rounded-2xl bg-muted p-6 sm:flex-row sm:items-center sm:p-8">
            <div>
              <h3 className="font-display text-xl text-foreground">Not sure yet?</h3>
              <p className="mt-1 text-muted-foreground">
                Create a free account and use your {FREE_TRYONS} free try-ons first.
              </p>
            </div>
            <Button asChild variant="accent" className="shrink-0">
              <Link href="/signup">
                Try it free <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </Container>
      </section>

      <section aria-labelledby="credits-title" className="border-y border-border bg-muted py-20">
        <Container>
          <SectionHeading id="credits-title" eyebrow="How credits work" title="Simple, and no surprises" />
          <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {howCreditsWork.map((item) => (
              <li key={item.title} className="flex flex-col gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <item.icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="font-sans text-base font-medium text-foreground">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="api-pricing-title" className="py-20">
        <Container className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-accent">
              <span aria-hidden="true" className="h-px w-8 bg-ornament" />
              For developers and brands
            </p>
            <h2 id="api-pricing-title" className="mt-4 font-display text-3xl text-foreground">
              The API uses the same credits
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">
              One API try-on uses one credit from your wallet. Buy any pack and use it from your store, your app or the website.
            </p>
          </div>
          <Button asChild variant="secondary" size="lg">
            <Link href="/developers">
              Explore the API <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </Container>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 pb-24">
        <Container size="narrow">
          <SectionHeading id="faq-title" align="center" eyebrow="FAQ" title="Questions, answered" />
          <FaqList items={pricingFaq} className="mt-10" />
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Something else? <Link href="/contact" className="text-accent underline underline-offset-4">Contact us</Link>.
          </p>
        </Container>
      </section>
    </>
  );
}
