import type { Metadata } from "next";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Categories } from "@/components/landing/categories";
import { DeveloperTeaser } from "@/components/landing/developer-teaser";
import { Features } from "@/components/landing/features";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { PricingTeaser } from "@/components/landing/pricing-teaser";

export const metadata: Metadata = {
  title: { absolute: "SENEXA — Try on kurtas and sherwanis before you buy" },
  description:
    "Virtual try-on for kurtas, sherwanis, waistcoats and shalwar kameez. Upload a photo, pick an outfit, see it on you. Free try-ons when you sign up.",
};

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <Hero />
        <Categories />
        <HowItWorks />
        <Features />
        <PricingTeaser />
        <DeveloperTeaser />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
