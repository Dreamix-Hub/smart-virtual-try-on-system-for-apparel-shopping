import Link from "next/link";
import { Shirt, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CatalogGarment } from "@/lib/api/catalog";
import { categoryName } from "./category-picker";

/** The catalogue as cards; each opens a new try-on with that garment already chosen. */
export function CatalogGrid({ garments }: { garments: CatalogGarment[] }) {
  if (garments.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Shirt aria-hidden="true" />
        </span>
        <h2 className="font-display text-2xl text-foreground">The catalogue is empty for now</h2>
        <p className="max-w-md text-muted-foreground">You can still try on any garment by uploading a photo of it.</p>
        <Button asChild variant="accent" className="mt-2">
          <Link href="/dashboard/try-on">Upload a garment</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 2xl:grid-cols-4">
      {garments.map((garment) => (
        <li
          key={garment.id}
          className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
        >
          <div className="bg-muted/40 p-4">
            {/* Served by the backend through the /api proxy, already small. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={garment.image_url}
              alt={garment.name}
              loading="lazy"
              className="mx-auto aspect-[3/4] w-full max-w-64 object-contain"
            />
          </div>
          <div className="flex flex-1 flex-col gap-1 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {categoryName(garment.category)}
            </p>
            <h2 className="font-display text-lg leading-snug text-foreground sm:text-xl">{garment.name}</h2>
            <p className="hidden text-sm text-muted-foreground sm:block">{garment.description}</p>
            <div className="mt-auto pt-3">
              <Button asChild variant="accent" className="w-full">
                <Link href={`/dashboard/try-on?garment=${encodeURIComponent(garment.slug)}`}>
                  <Sparkles aria-hidden="true" /> Try it on
                  <span className="sr-only">: {garment.name}</span>
                </Link>
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
