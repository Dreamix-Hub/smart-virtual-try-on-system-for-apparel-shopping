import type { Metadata } from "next";
import { Categories } from "@/components/landing/categories";
import { DeveloperTeaser } from "@/components/landing/developer-teaser";
import { Features } from "@/components/landing/features";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { PricingTeaser } from "@/components/landing/pricing-teaser";

export const metadata: Metadata = {
  title: { absolute: "SENEXA — Try on kurtas and waistcoats before you buy" },
  description:
    "Virtual try-on for kurtas, waistcoats and shalwar kameez. Upload a photo, pick an outfit, see it on you. 3 free try-ons when you sign up.",
};

export default function Home() {
  return (
    <>
      <Hero />
      <Categories />
      <HowItWorks />
      <Features />
      <PricingTeaser />
      <DeveloperTeaser />
      <FinalCta />
    </>
  );
}
