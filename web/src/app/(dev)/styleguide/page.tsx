import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Heart, Shirt } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMedia,
  CardTitle,
  Container,
  Logo,
  SectionHeading,
} from "@/components/ui";
import { FormDemo, LoadingButtonDemo } from "./demos";

export const metadata: Metadata = {
  title: "Styleguide",
  robots: { index: false, follow: false },
};

const semanticColors = [
  { name: "background", className: "bg-background", text: "text-foreground" },
  { name: "surface", className: "bg-surface", text: "text-foreground" },
  { name: "muted", className: "bg-muted", text: "text-foreground" },
  { name: "secondary", className: "bg-secondary", text: "text-secondary-foreground" },
  { name: "border", className: "bg-border", text: "text-foreground" },
  { name: "border-strong", className: "bg-border-strong", text: "text-white" },
  { name: "muted-foreground", className: "bg-muted-foreground", text: "text-white" },
  { name: "foreground / primary", className: "bg-primary", text: "text-primary-foreground" },
  { name: "accent", className: "bg-accent", text: "text-accent-foreground" },
  { name: "accent-soft", className: "bg-accent-soft", text: "text-accent" },
  { name: "ornament (decor only)", className: "bg-ornament", text: "text-foreground" },
  { name: "success", className: "bg-success", text: "text-white" },
  { name: "warning", className: "bg-warning", text: "text-white" },
  { name: "danger", className: "bg-danger", text: "text-white" },
] as const;

const primitives = [
  ["sand-0", "#ffffff"],
  ["sand-50", "#faf7f2"],
  ["sand-100", "#f2ede5"],
  ["sand-200", "#ede6db"],
  ["sand-300", "#e4dcd0"],
  ["sand-400", "#cfc4b5"],
  ["sand-500", "#8c8278"],
  ["sand-600", "#6b6058"],
  ["espresso-800", "#3a322c"],
  ["espresso-900", "#1f1a17"],
  ["maroon-50", "#f4e6e8"],
  ["maroon-600", "#8a2a3b"],
  ["maroon-700", "#72212f"],
  ["gold-400", "#b08a4e"],
] as const;

const contrastPairs = [
  ["foreground on background", "16.1:1"],
  ["muted-foreground on background", "5.7:1"],
  ["muted-foreground on muted", "5.2:1"],
  ["primary-foreground on primary", "16.1:1"],
  ["accent on background", "7.9:1"],
  ["accent-foreground on accent", "8.5:1"],
  ["success / warning / danger on background", "5.9 / 5.5 / 6.2:1"],
  ["input & border-strong outline on background", "3.5:1 (UI ≥ 3:1)"],
] as const;

const typeScale = [
  ["text-6xl", "3.815rem", "font-display"],
  ["text-5xl", "3.052rem", "font-display"],
  ["text-4xl", "2.441rem", "font-display"],
  ["text-3xl", "1.953rem", "font-display"],
  ["text-2xl", "1.563rem", "font-display"],
  ["text-xl", "1.25rem", "font-display"],
  ["text-lg", "1.125rem", "font-sans"],
  ["text-base", "1rem", "font-sans"],
  ["text-sm", "0.875rem", "font-sans"],
  ["text-xs", "0.75rem", "font-sans"],
] as const;

const radii = ["rounded-xs", "rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-2xl", "rounded-full"];
const shadows = ["shadow-xs", "shadow-sm", "shadow-md", "shadow-lg"];

function Block({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-t border-border py-14">
      <h2 id={id} className="mb-8 font-display text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-14">
          <SectionHeading
            as="h1"
            eyebrow="Design system · v1"
            title="SENEXA styleguide"
            description="Tokens and base components for the SENEXA web app. Dev-only page."
            className="mb-12"
          />

          <Block id="colors" title="Colour: semantic tokens">
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {semanticColors.map((c) => (
                <li key={c.name} className="overflow-hidden rounded-lg border border-border bg-surface">
                  <div className={`flex h-20 items-end p-3 ${c.className} ${c.text}`}>
                    <span className="text-sm font-medium">Aa</span>
                  </div>
                  <p className="px-3 py-2 text-sm">{c.name}</p>
                </li>
              ))}
            </ul>

            <h3 className="mb-4 mt-10 font-sans text-sm font-medium uppercase tracking-eyebrow text-muted-foreground">
              Primitives
            </h3>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
              {primitives.map(([name, hex]) => (
                <li key={name} className="text-xs">
                  <div
                    className="h-12 rounded-md border border-border"
                    style={{ background: hex }}
                  />
                  <p className="mt-1.5 font-medium">{name}</p>
                  <p className="text-muted-foreground">{hex}</p>
                </li>
              ))}
            </ul>

            <h3 className="mb-4 mt-10 font-sans text-sm font-medium uppercase tracking-eyebrow text-muted-foreground">
              Contrast (WCAG AA)
            </h3>
            <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              {contrastPairs.map(([pair, ratio]) => (
                <li key={pair} className="flex justify-between gap-4 border-b border-border py-2">
                  <span>{pair}</span>
                  <span className="font-medium text-success">{ratio}</span>
                </li>
              ))}
            </ul>
          </Block>

          <Block id="type" title="Typography">
            <div className="mb-10 grid gap-6 sm:grid-cols-2">
              <Card>
                <CardContent>
                  <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">Display · Playfair Display</p>
                  <p className="mt-3 font-display text-4xl">Shaadi season, sorted.</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">Body · Jost</p>
                  <p className="mt-3 text-lg">
                    Upload one photo, pick a kurta and see the fit in seconds.
                  </p>
                </CardContent>
              </Card>
            </div>
            <ul className="flex flex-col gap-5">
              {typeScale.map(([cls, size, family]) => (
                <li key={cls} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-6">
                  <span className="w-36 shrink-0 text-xs text-muted-foreground">
                    {cls} · {size}
                  </span>
                  <span className={`${cls} ${family} truncate`}>Kurta, waistcoat, shalwar kameez</span>
                </li>
              ))}
            </ul>
          </Block>

          <Block id="radii" title="Radii & shadows">
            <div className="flex flex-wrap gap-5">
              {radii.map((r) => (
                <div key={r} className="text-center text-xs text-muted-foreground">
                  <div className={`size-20 border border-border-strong bg-surface ${r}`} />
                  <p className="mt-2">{r}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-6">
              {shadows.map((s) => (
                <div key={s} className="text-center text-xs text-muted-foreground">
                  <div className={`size-24 rounded-lg bg-surface ${s}`} />
                  <p className="mt-2">{s}</p>
                </div>
              ))}
            </div>
          </Block>

          <Block id="buttons" title="Button">
            <div className="flex flex-col gap-8">
              <div className="flex flex-wrap items-center gap-3">
                <Button>Primary</Button>
                <Button variant="accent">Accent</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="link">Link</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">
                  Large <ArrowRight aria-hidden="true" />
                </Button>
                <Button size="icon" variant="secondary" aria-label="Save to wishlist">
                  <Heart aria-hidden="true" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled>Disabled</Button>
                <Button variant="secondary" disabled>
                  Disabled
                </Button>
                <Button asChild variant="accent">
                  <Link href="/">As a link (asChild)</Link>
                </Button>
              </div>
              <LoadingButtonDemo />
            </div>
          </Block>

          <Block id="forms" title="Form controls">
            <FormDemo />
          </Block>

          <Block id="cards" title="Card">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <Card interactive>
                <CardMedia className="flex aspect-[4/5] items-center justify-center bg-secondary">
                  <Shirt aria-hidden="true" className="size-16 text-muted-foreground" strokeWidth={1} />
                </CardMedia>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle>
                      <Link href="/" className="after:absolute after:inset-0 focus-visible:outline-none">
                        Plum embroidered kurta
                      </Link>
                    </CardTitle>
                    <Badge variant="accent">New</Badge>
                  </div>
                  <CardDescription>Catalogue card, whole card clickable.</CardDescription>
                </CardHeader>
                <CardContent className="pt-4 text-sm">1 credit per try-on</CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Starter pack</CardTitle>
                  <CardDescription>For a wedding season of outfits.</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="font-display text-4xl">
                    Rs 999 <span className="font-sans text-base text-muted-foreground">/ 20 credits</span>
                  </p>
                  <ul className="mt-4 flex flex-col gap-2 text-sm">
                    {["HD results", "Try-on history", "Credits never expire"].map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check aria-hidden="true" className="size-4 text-success" /> {f}
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button className="w-full">Buy credits</Button>
                </CardFooter>
              </Card>

              <Card className="bg-primary text-primary-foreground">
                <CardContent className="flex h-full flex-col justify-between gap-6">
                  <Logo tone="inverse" size="lg" />
                  <p className="text-primary-foreground/80">
                    Inverse surface, for promos and the developer section.
                  </p>
                </CardContent>
              </Card>
            </div>
          </Block>

          <Block id="badges" title="Badge">
            <div className="flex flex-wrap gap-3">
              <Badge>Neutral</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="accent">Accent</Badge>
              <Badge variant="solid">Solid</Badge>
              <Badge variant="success">
                <Check aria-hidden="true" /> Completed
              </Badge>
              <Badge variant="warning">Processing</Badge>
              <Badge variant="danger">Failed</Badge>
            </div>
          </Block>

          <Block id="headings" title="Section heading & logo">
            <div className="flex flex-col gap-14">
              <SectionHeading
                eyebrow="How it works"
                title="From photo to fitting room in three steps"
                description="Upload a photo, choose a garment from the catalogue or your own, and see yourself wearing it."
              />
              <SectionHeading
                align="center"
                eyebrow="Pricing"
                title="Pay per try-on, in rupees"
                description="Credit packs from Rs 499. Your first try-ons are free."
              />
              <div className="flex flex-wrap items-end gap-10">
                <Logo size="sm" />
                <Logo />
                <Logo size="lg" />
                <span className="rounded-lg bg-primary px-5 py-4">
                  <Logo tone="inverse" />
                </span>
              </div>
            </div>
          </Block>

          <Block id="container" title="Container">
            <div className="flex flex-col gap-3 text-sm">
              {(["narrow", "default", "wide"] as const).map((s) => (
                <div key={s} className="rounded-md border border-dashed border-border-strong px-3 py-2 text-muted-foreground">
                  <code>size=&quot;{s}&quot;</code>: {s === "narrow" ? "max-w-3xl (articles, forms)" : s === "default" ? "max-w-7xl (most pages)" : "max-w-[90rem] (image-led galleries)"}
                </div>
              ))}
            </div>
          </Block>
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
