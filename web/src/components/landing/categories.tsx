import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ArchFrame } from "./arch-frame";
import { GarmentImage, garments, type Garment } from "./garment-image";

const order: Garment[] = ["kurta", "shalwar-kameez", "waistcoat"];

export function Categories() {
  return (
    <section aria-labelledby="categories-title" className="py-20 sm:py-24">
      <Container>
        <SectionHeading
          id="categories-title"
          eyebrow="Made for what you actually wear"
          title="Built around desi menswear"
          description="SENEXA is built for the garments you actually shop for at weddings, Eid and dawats, not T&#8209;shirts and jeans."
        />
        {/* Swipeable row on phones, three-up grid from md. */}
        <ul
          tabIndex={0}
          aria-label="Garments"
          className="-mx-5 mt-12 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-x-6 md:overflow-visible md:px-0 lg:gap-x-8"
        >
          {order.map((g) => (
            <li key={g} className="flex w-[64%] shrink-0 snap-start flex-col gap-4 sm:w-[42%] md:w-auto">
              <ArchFrame className="flex aspect-[3/4] items-end justify-center px-[14%] pb-[4%] pt-[11%]">
                <GarmentImage garment={g} decorative sizes="(min-width: 768px) 30vw, 45vw" />
              </ArchFrame>
              <div>
                <h3 className="font-display text-xl text-foreground">{garments[g].name}</h3>
                <p className="text-sm text-muted-foreground">{garments[g].note}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
