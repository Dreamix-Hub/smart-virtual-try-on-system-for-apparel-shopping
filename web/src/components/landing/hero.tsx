import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ArchFrame } from "./arch-frame";
import { TryOnFigure } from "./garment-art";

// Editorial split hero: copy left, an image-led try-on composition right.
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      {/* soft warm wash behind the composition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-0 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(closest-side,var(--accent-soft),transparent)] opacity-70"
      />
      <Container className="relative grid items-center gap-14 py-16 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:py-28">
        <div className="flex flex-col items-start gap-7">
          <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-accent">
            <span aria-hidden="true" className="h-px w-8 bg-ornament" />
            Virtual try-on for desi formal wear
          </p>
          <h1
            id="hero-title"
            className="font-display text-5xl text-foreground sm:text-6xl lg:text-[4.5rem] lg:leading-[1.02]"
          >
            See it on you <em className="font-normal italic text-accent">before</em> you buy it.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Upload one photo, pick a kurta, sherwani, waistcoat or shalwar
            kameez, and see how it looks on you. Shop with confidence for
            Eid, mehndi or the baraat.
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild variant="accent" size="lg">
              <Link href="/signup">
                Try it free <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="#how-it-works">See how it works</Link>
            </Button>
          </div>
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:gap-6">
            {["Free try-ons when you sign up", "No card needed", "Prices in rupees"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check aria-hidden="true" className="size-4 text-success" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <HeroVisual />
      </Container>
    </section>
  );
}

function HeroVisual() {
  return (
    <figure className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="relative ml-auto w-[78%]">
        <ArchFrame className="aspect-[4/5] bg-[linear-gradient(180deg,var(--sand-200),var(--sand-300))] shadow-lg">
          <TryOnFigure garment="sherwani" className="absolute inset-x-[14%] bottom-0 w-[72%]" />
        </ArchFrame>
        <p className="absolute right-4 top-[18%] inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-foreground shadow-md">
          <Sparkles aria-hidden="true" className="size-3.5 text-accent" />
          Try-on result
        </p>
      </div>

      <div className="absolute bottom-[-6%] left-0 w-[40%]">
        <ArchFrame className="aspect-[4/5] border-4 border-background bg-muted shadow-md">
          <TryOnFigure className="absolute inset-x-[14%] bottom-0 w-[72%] opacity-90 grayscale-[35%]" />
        </ArchFrame>
        <p className="mt-2 text-center text-xs font-medium text-muted-foreground">Your photo</p>
      </div>

      <figcaption className="sr-only">
        Illustration: a customer&apos;s photo next to the same person shown wearing an ivory sherwani.
      </figcaption>
    </figure>
  );
}
