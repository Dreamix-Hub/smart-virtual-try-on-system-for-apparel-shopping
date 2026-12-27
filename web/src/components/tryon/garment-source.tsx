"use client";

import * as React from "react";
import { Check } from "lucide-react";
import type { CatalogGarment } from "@/lib/api/catalog";
import { cn } from "@/lib/utils";
import { PhotoPicker, type Photo } from "./photo-picker";

export type GarmentSourceKind = "catalog" | "upload";

/**
 * Step 2 of a try-on: pick a garment from the catalogue, or upload a photo of your own.
 * Same footprint as the person photo next to it.
 */
export function GarmentSource({
  source,
  onSourceChange,
  catalog,
  catalogId,
  onCatalogChange,
  photo,
  preparing,
  photoError,
  catalogError,
  disabled,
  onFile,
  onClear,
}: {
  source: GarmentSourceKind;
  onSourceChange: (source: GarmentSourceKind) => void;
  catalog: CatalogGarment[];
  catalogId: string | null;
  onCatalogChange: (id: string) => void;
  photo: Photo | null;
  preparing: boolean;
  photoError?: string;
  catalogError?: string;
  disabled?: boolean;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const options: { value: GarmentSourceKind; label: string }[] = [
    { value: "catalog", label: "Catalogue" },
    { value: "upload", label: "Your photo" },
  ];

  return (
    <div className="flex flex-col gap-2">
      <fieldset disabled={disabled} className="flex flex-wrap items-center justify-between gap-2">
        <legend className="sr-only">Where the garment comes from</legend>
        <span aria-hidden="true" className="text-sm font-medium text-foreground">
          2. The garment
        </span>
        {catalog.length > 0 && (
          <div className="-my-1.5 inline-flex rounded-full border border-border bg-muted p-0.5 text-xs">
            {options.map((option) => (
              <label
                key={option.value}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1.5 font-medium transition-colors duration-200",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                  source === option.value ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground",
                )}
              >
                <input
                  type="radio"
                  name="garment-source"
                  value={option.value}
                  checked={source === option.value}
                  onChange={() => onSourceChange(option.value)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {source === "catalog" ? (
        <>
          <fieldset disabled={disabled}>
            <legend className="sr-only">Choose a garment from the catalogue</legend>
            <div
              className={cn(
                "grid aspect-[3/4] auto-rows-min grid-cols-2 gap-2 overflow-y-auto rounded-xl border bg-surface p-2",
                catalogError ? "border-danger" : "border-border",
              )}
            >
              {catalog.map((garment) => {
                const selected = garment.id === catalogId;
                return (
                  <label
                    key={garment.id}
                    className={cn(
                      "relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-2 text-center transition-[border-color,box-shadow] duration-200",
                      "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ring",
                      selected ? "border-accent ring-1 ring-accent" : "border-transparent hover:border-border-strong",
                    )}
                  >
                    <input
                      type="radio"
                      name="catalog-garment"
                      value={garment.id}
                      checked={selected}
                      onChange={() => onCatalogChange(garment.id)}
                      className="sr-only"
                    />
                    {/* Served by the backend through the /api proxy, already small. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={garment.image_url} alt="" loading="lazy" className="aspect-[3/4] w-full object-contain" />
                    {/* On phones the tiles are too small for names; the card beside the button shows it. */}
                    <span className="sr-only text-xs font-medium text-foreground sm:not-sr-only sm:line-clamp-2">
                      {garment.name}
                    </span>
                    {selected && (
                      <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Check aria-hidden="true" className="size-3.5" />
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <p className="text-xs text-muted-foreground">Tap a garment to try it on. No photo needed.</p>
          {catalogError && <p className="text-sm text-danger">{catalogError}</p>}
        </>
      ) : (
        <PhotoPicker
          id="garment-photo"
          label="Garment photo"
          labelHidden
          hint="A product photo or the garment laid flat or on a hanger, fully in view, on a plain background."
          photo={photo}
          busy={preparing}
          error={photoError}
          disabled={disabled}
          onFile={onFile}
          onClear={onClear}
        />
      )}
    </div>
  );
}
