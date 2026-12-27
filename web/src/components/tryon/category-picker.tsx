import Image from "next/image";
import { Check } from "lucide-react";
import type { GarmentCategory } from "@/lib/api/tryons";
import { cn } from "@/lib/utils";

export const categories: { value: GarmentCategory; name: string; image: string }[] = [
  { value: "kurta", name: "Kurta", image: "/garments/kurta.webp" },
  { value: "shalwar_kameez", name: "Shalwar kameez", image: "/garments/shalwar-kameez.webp" },
  { value: "waistcoat", name: "Waistcoat", image: "/garments/waistcoat.webp" },
];

export function categoryName(value: GarmentCategory) {
  return categories.find((c) => c.value === value)?.name ?? value;
}

/** What kind of garment is in the photo: a radio group drawn as picture cards. */
export function CategoryPicker({
  value,
  onChange,
  disabled,
}: {
  value: GarmentCategory | null;
  onChange: (value: GarmentCategory) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-medium text-foreground">What are you trying on?</legend>
      <div className="mt-2 grid grid-cols-3 gap-3">
        {categories.map((c) => {
          const selected = value === c.value;
          return (
            <label
              key={c.value}
              className={cn(
                "relative flex cursor-pointer flex-col items-center gap-2 rounded-xl border bg-surface p-3 pb-3.5 text-center transition-[border-color,box-shadow] duration-200 ease-out-soft",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
                selected ? "border-accent shadow-sm ring-1 ring-accent" : "border-border hover:border-border-strong",
              )}
            >
              <input
                type="radio"
                name="category"
                value={c.value}
                checked={selected}
                onChange={() => onChange(c.value)}
                className="sr-only"
              />
              <span className="relative h-20 w-full sm:h-28">
                <Image src={c.image} alt="" fill sizes="120px" className="object-contain" />
              </span>
              <span className="text-xs font-medium text-foreground sm:text-sm">{c.name}</span>
              {selected && (
                <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Check aria-hidden="true" className="size-3.5" />
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
