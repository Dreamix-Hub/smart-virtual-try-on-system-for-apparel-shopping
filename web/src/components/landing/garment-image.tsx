import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Ghost-mannequin product shots (garment only, no model, transparent
 * background) in /public/garments. Placeholders made from sample product
 * photos; replace with licensed catalogue photography before launch.
 */
export type Garment = "kurta" | "shalwar-kameez" | "waistcoat";

export const garments: Record<
  Garment,
  { name: string; note: string; alt: string; width: number; height: number }
> = {
  kurta: {
    name: "Kurta",
    note: "Everyday to Eid",
    alt: "Plum kurta with an embroidered band collar and placket, over cream trousers",
    width: 450,
    height: 1100,
  },
  "shalwar-kameez": {
    name: "Shalwar kameez",
    note: "The classic two-piece",
    alt: "Beige shalwar kameez with a shirt collar and a rounded hem",
    width: 436,
    height: 1100,
  },
  waistcoat: {
    name: "Waistcoat",
    note: "Over a kurta for weddings",
    alt: "Navy waistcoat with a mandarin collar over a white kurta and shalwar",
    width: 453,
    height: 1100,
  },
};

export function GarmentImage({
  garment,
  className,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  priority = false,
  decorative = false,
}: {
  garment: Garment;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Hide from screen readers when the surrounding text already names it. */
  decorative?: boolean;
}) {
  const g = garments[garment];
  return (
    <Image
      src={`/garments/${garment}.webp`}
      alt={decorative ? "" : g.alt}
      width={g.width}
      height={g.height}
      sizes={sizes}
      priority={priority}
      className={cn("h-full w-auto object-contain drop-shadow-[0_18px_24px_rgb(31_26_23/0.14)]", className)}
    />
  );
}
