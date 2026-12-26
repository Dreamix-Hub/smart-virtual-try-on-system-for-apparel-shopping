import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";

// Structure adapted from 21st.dev "Rounded Top Footer" (Hirael footer-02, MIT):
// brand block beside a link grid, then a meta row. Restyled to SENEXA tokens.

const columns = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Catalogue", href: "/catalog" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "API overview", href: "/developers" },
      { label: "API keys", href: "/developers/keys" },
      { label: "Docs", href: "/developers/docs" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Privacy", href: "/privacy" },
    ],
  },
] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-border bg-muted">
      <Container className="py-14 lg:py-16">
        <div className="flex flex-col gap-12 lg:flex-row lg:justify-between">
          <div className="flex max-w-xs flex-col gap-4">
            <Link href="/" aria-label="SENEXA home" className="self-start rounded-sm">
              <Logo />
            </Link>
            <p className="text-sm text-muted-foreground">
              Try on kurtas, sherwanis, waistcoats and shalwar kameez from your
              phone, before you buy.
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3">
            {columns.map((col) => (
              <div key={col.title}>
                <h2 className="font-sans text-xs font-medium uppercase tracking-eyebrow text-foreground">
                  {col.title}
                </h2>
                <ul className="mt-4 flex flex-col gap-1">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-8 items-center text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} SENEXA. Made in Pakistan.</p>
          <div className="flex gap-5">
            <Link href="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
