import Link from "next/link";
import { ArrowRight, Camera, Shirt, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

// Numbered steps on a connecting rule; layout follows 21st.dev "How It Works Steps" (ln-dev7/how-it-works-09).
const steps = [
  {
    icon: Camera,
    title: "Upload a photo",
    body: "A clear, front-facing photo of yourself. Standing, good light, nothing fancy.",
  },
  {
    icon: Shirt,
    title: "Choose a garment",
    body: "Pick from our curated catalogue, or upload a photo of the outfit you're eyeing online.",
  },
  {
    icon: Sparkles,
    title: "See yourself in it",
    body: "Get your try-on in moments. Every result is saved to your history to compare later.",
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="scroll-mt-20 border-y border-border bg-muted py-20 sm:py-24"
    >
      <Container>
        <SectionHeading
          id="how-title"
          align="center"
          eyebrow="How it works"
          title="From photo to fitting room in three steps"
        />
        <ol className="relative mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
          {/* connecting rule behind the step numbers (desktop) */}
          <div aria-hidden="true" className="absolute left-[16.6%] right-[16.6%] top-7 hidden h-px bg-border-strong/50 md:block" />
          {steps.map((step, i) => (
            <li key={step.title} className="relative flex flex-col items-center text-center">
              <span className="relative flex size-14 items-center justify-center rounded-full border border-border-strong bg-background text-accent">
                <step.icon aria-hidden="true" className="size-5" />
                <span className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {i + 1}
                </span>
              </span>
              <h3 className="mt-6 font-display text-2xl text-foreground">{step.title}</h3>
              <p className="mt-2 max-w-xs text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-14 flex justify-center">
          <Button asChild size="lg">
            <Link href="/signup">
              Start with a free try-on <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
