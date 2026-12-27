import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { CatalogGrid } from "@/components/tryon/catalog-grid";
import type { CatalogGarment } from "@/lib/api/catalog";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "Catalogue" };

export default async function CatalogPage() {
  const catalog = await backendGet<CatalogGarment[]>("/api/catalog");

  return (
    <>
      <PageHeader
        title="Catalogue"
        description="Garments ready to try on. Pick one, add your photo, and see yourself wearing it. No garment photo needed."
      />
      {catalog ? (
        <CatalogGrid garments={catalog} />
      ) : (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load the catalogue. Refresh to try again.</p>
      )}
    </>
  );
}
