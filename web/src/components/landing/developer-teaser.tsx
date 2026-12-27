import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

// A real request (see /developers). The address is left to the reader's own site.
const sample = `curl "$SENEXA_API/tryons" \\
  -H "Authorization: Bearer $SENEXA_API_KEY" \\
  -F person_image=@customer.jpg \\
  -F garment_image=@kurta.jpg \\
  -F category=kurta`;

export function DeveloperTeaser() {
  return (
    <section aria-labelledby="dev-title" className="bg-primary py-20 text-primary-foreground sm:py-24">
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col items-start gap-5">
          <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-ornament">
            <span aria-hidden="true" className="h-px w-8 bg-ornament" />
            For developers and brands
          </p>
          <h2 id="dev-title" className="font-display text-3xl sm:text-4xl">
            Add try-on to your store with one API call
          </h2>
          <p className="text-lg text-primary-foreground/80">
            The same engine, behind an API key. It draws on the same credit
            wallet as your account, so there&apos;s nothing extra to set up.
          </p>
          <ul className="flex flex-col gap-2 text-primary-foreground/80">
            {["API keys you can rotate", "Docs with code samples", "Usage analytics per key"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check aria-hidden="true" className="size-4 text-ornament" />
                {t}
              </li>
            ))}
          </ul>
          <Button
            asChild
            size="lg"
            className="mt-2 bg-primary-foreground text-primary not-disabled:hover:bg-secondary"
          >
            <Link href="/developers">
              Explore the API <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-xl border border-primary-foreground/15 bg-[#2a2420] shadow-lg">
          <div className="flex items-center gap-1.5 border-b border-primary-foreground/10 px-4 py-3">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-primary-foreground/25" />
            <span aria-hidden="true" className="size-2.5 rounded-full bg-primary-foreground/25" />
            <span aria-hidden="true" className="size-2.5 rounded-full bg-primary-foreground/25" />
            <figcaption className="ml-3 text-xs text-primary-foreground/70">Example request</figcaption>
          </div>
          <pre tabIndex={0} className="overflow-x-auto p-5 text-sm leading-relaxed text-primary-foreground/90">
            <code>{sample}</code>
          </pre>
        </figure>
      </Container>
    </section>
  );
}
