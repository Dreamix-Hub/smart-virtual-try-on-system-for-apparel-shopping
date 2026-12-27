import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { TryOnStudio } from "@/components/tryon/tryon-studio";
import type { CatalogGarment } from "@/lib/api/catalog";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "New try-on" };

export default async function TryOnPage({ searchParams }: { searchParams: Promise<{ garment?: string }> }) {
  const [{ garment }, catalog] = await Promise.all([searchParams, backendGet<CatalogGarment[]>("/api/catalog")]);

  return (
    <>
      <PageHeader
        title="New try-on"
        description="Add a photo of yourself, then pick a garment from the catalogue or upload one. We'll show you wearing it."
      />
      <TryOnStudio catalog={catalog ?? []} initialGarmentSlug={garment} />
    </>
  );
}
