import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ArchFrame } from "./arch-frame";
import { GarmentArt, type Garment } from "./garment-art";

const items: { garment: Garment; name: string; note: string }[] = [
  { garment: "kurta", name: "Kurta", note: "Everyday to Eid" },
  { garment: "sherwani", name: "Sherwani", note: "For the baraat" },
  { garment: "waistcoat", name: "Waistcoat", note: "Over kurta or shirt" },
  { garment: "shalwar-kameez", name: "Shalwar kameez", note: "Classic two-piece" },
];

export function Categories() {
  return (
    <section aria-labelledby="categories-title" className="py-20 sm:py-24">
      <Container>
        <SectionHeading
          id="categories-title"
          eyebrow="Made for what you actually wear"
          title="Built around desi menswear"
          description="SENEXA is built for the garments you actually shop for at weddings, Eid and mehndi, not T&#8209;shirts and jeans."
        />
        <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4 lg:gap-x-8">
          {items.map((item) => (
            <li key={item.garment} className="flex flex-col gap-4">
              <ArchFrame className="flex aspect-[3/4] items-end justify-center px-[14%] pb-[8%] pt-[18%]">
                <GarmentArt garment={item.garment} className="max-h-full" />
              </ArchFrame>
              <div>
                <h3 className="font-display text-xl text-foreground">{item.name}</h3>
                <p className="text-sm text-muted-foreground">{item.note}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
