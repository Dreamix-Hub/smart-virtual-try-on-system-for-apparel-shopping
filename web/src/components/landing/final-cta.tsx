import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ArchFrame } from "./arch-frame";
import { GarmentArt } from "./garment-art";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="py-20 sm:py-28">
      <Container size="narrow" className="flex flex-col items-center text-center">
        <div aria-hidden="true" className="flex items-end gap-3">
          <ArchFrame className="w-14 px-2 pb-1 pt-4 sm:w-16">
            <GarmentArt garment="kurta" />
          </ArchFrame>
          <ArchFrame className="w-18 px-2 pb-1 pt-5 sm:w-20">
            <GarmentArt garment="sherwani" />
          </ArchFrame>
          <ArchFrame className="w-14 px-2 pb-1 pt-4 sm:w-16">
            <GarmentArt garment="waistcoat" />
          </ArchFrame>
        </div>
        <h2 id="cta-title" className="mt-10 font-display text-4xl text-foreground sm:text-5xl">
          Your next outfit, tried on tonight.
        </h2>
        <p className="mt-5 max-w-lg text-lg text-muted-foreground">
          Create a free account and get try-ons on the house. No card needed.
        </p>
        <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Button asChild variant="accent" size="lg">
            <Link href="/signup">
              Try it free <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/pricing">View pricing</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
