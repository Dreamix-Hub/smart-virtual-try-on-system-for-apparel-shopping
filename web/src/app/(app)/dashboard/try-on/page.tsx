import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { TryOnStudio } from "@/components/tryon/tryon-studio";

export const metadata: Metadata = { title: "New try-on" };

export default function TryOnPage() {
  return (
    <>
      <PageHeader
        title="New try-on"
        description="Add a photo of yourself and a photo of the garment. We'll show you wearing it."
      />
      <TryOnStudio />
    </>
  );
}
