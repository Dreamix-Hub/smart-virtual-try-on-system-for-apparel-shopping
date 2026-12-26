import { History, ImageUp, Lock, Wallet } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ArchFrame } from "./arch-frame";
import { GarmentImage } from "./garment-image";

const features = [
  {
    icon: ImageUp,
    title: "Any outfit, not just ours",
    body: "Found a kurta on Instagram or a brand's site? Upload its photo and try it on.",
  },
  {
    icon: History,
    title: "Your try-on history",
    body: "Every look is saved, so you can compare three waistcoats side by side before deciding.",
  },
  {
    icon: Wallet,
    title: "Pay per try-on, in rupees",
    body: "Buy a credit pack when you need it. No subscription, no foreign-currency charges.",
  },
  {
    icon: Lock,
    title: "Your photos stay yours",
    body: "Your photos are used only to create your try-ons. Your history is private to your account.",
  },
] as const;

export function Features() {
  return (
    <section aria-labelledby="features-title" className="py-20 sm:py-24">
      <Container className="grid items-center gap-14 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
        <div className="relative mx-auto hidden w-full max-w-sm lg:block">
          <ArchFrame className="flex aspect-[3/4] items-end justify-center bg-[linear-gradient(180deg,var(--sand-100),var(--sand-300))] px-[16%] pb-[6%] pt-[16%]">
            <GarmentImage garment="shalwar-kameez" decorative sizes="(min-width: 1024px) 24rem, 0px" />
          </ArchFrame>
          <div className="absolute -bottom-6 -right-10 w-44 rounded-xl border border-border bg-surface p-4 shadow-lg">
            <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">History</p>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {(["waistcoat", "kurta", "shalwar-kameez"] as const).map((g) => (
                <li key={g} className="flex h-16 justify-center rounded-md bg-muted p-1.5">
                  <GarmentImage garment={g} decorative sizes="48px" className="drop-shadow-none" />
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <SectionHeading
            id="features-title"
            eyebrow="Why SENEXA"
            title="Shop online like you're in the trial room"
            description="Formal wear is expensive and returns are a hassle. See the fit and colour on you first."
          />
          <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2">
            {features.map((f) => (
              <li key={f.title} className="flex flex-col gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <f.icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="font-sans text-base font-medium text-foreground">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
