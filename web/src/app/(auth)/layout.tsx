import Link from "next/link";
import { ArchFrame } from "@/components/landing/arch-frame";
import { GarmentImage } from "@/components/landing/garment-image";
import { Logo } from "@/components/ui/logo";

/** Log in and sign up: form on the left, a garment in an arch on the right (lg+). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <Link href="/" aria-label="SENEXA home" className="self-start rounded-sm">
          <Logo />
        </Link>
        <main id="main" className="flex flex-1 items-center py-10">
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </main>
        <p className="text-center text-xs text-muted-foreground lg:text-left">
          <Link href="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <span aria-hidden="true"> · </span>
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
        </p>
      </div>

      <div aria-hidden="true" className="relative hidden overflow-hidden bg-muted lg:block">
        <div className="absolute inset-0 flex items-center justify-center p-12">
          <ArchFrame className="flex aspect-[3/4] h-[min(78vh,640px)] items-end justify-center bg-secondary px-[12%] pb-[5%] pt-[12%]">
            <GarmentImage garment="waistcoat" decorative priority sizes="420px" />
          </ArchFrame>
        </div>
        <p className="absolute inset-x-0 bottom-10 text-center font-display text-xl text-foreground">
          See it on you before you buy it.
        </p>
      </div>
    </div>
  );
}
