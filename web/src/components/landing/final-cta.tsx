import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { FREE_TRYONS } from "@/lib/pricing";
import { ArchFrame } from "./arch-frame";
import { GarmentImage } from "./garment-image";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="py-20 sm:py-28">
      <Container size="narrow" className="flex flex-col items-center text-center">
        <div aria-hidden="true" className="flex items-end gap-3">
          <ArchFrame className="flex h-24 w-16 justify-center px-2 pb-1 pt-4 sm:h-28 sm:w-20">
            <GarmentImage garment="kurta" decorative sizes="80px" className="drop-shadow-none" />
          </ArchFrame>
          <ArchFrame className="flex h-32 w-22 justify-center px-2 pb-1 pt-5 sm:h-36 sm:w-26">
            <GarmentImage garment="waistcoat" decorative sizes="104px" className="drop-shadow-none" />
          </ArchFrame>
          <ArchFrame className="flex h-24 w-16 justify-center px-2 pb-1 pt-4 sm:h-28 sm:w-20">
            <GarmentImage garment="shalwar-kameez" decorative sizes="80px" className="drop-shadow-none" />
          </ArchFrame>
        </div>
        <h2 id="cta-title" className="mt-10 font-display text-4xl text-foreground sm:text-5xl">
          Your next outfit, tried on tonight.
        </h2>
        <p className="mt-5 max-w-lg text-lg text-muted-foreground">
          Create a free account and get {FREE_TRYONS} try-ons on the house. No card needed.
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
