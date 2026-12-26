import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Container, SectionHeading } from "@/components/ui";

// Placeholder. The real landing page is step 1.3.
export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex flex-1 items-center">
        <Container className="py-24">
          <SectionHeading
            as="h1"
            align="center"
            eyebrow="Coming soon"
            title="Try it on before you buy it."
            description="Virtual try-on for kurtas, sherwanis, waistcoats and shalwar kameez. The full site is under construction."
          />
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
