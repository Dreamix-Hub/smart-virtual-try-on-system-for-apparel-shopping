import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "New try-on" };

export default function TryOnPage() {
  return (
    <>
      <PageHeader title="New try-on" description="See an outfit on you before you buy it." />
      <ComingSoon icon={Sparkles} title="Try-on is almost here">
        You&apos;ll upload a photo of yourself, choose a garment from our catalogue or upload your own, and get a
        realistic preview in under a minute.
      </ComingSoon>
    </>
  );
}
