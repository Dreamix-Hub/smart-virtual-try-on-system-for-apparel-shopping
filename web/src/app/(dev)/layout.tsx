import { notFound } from "next/navigation";

/**
 * Dev-only routes (styleguide etc.). Hidden in production builds unless
 * NEXT_PUBLIC_SHOW_STYLEGUIDE=true, e.g. on a preview deployment.
 */
export default function DevLayout({ children }: { children: React.ReactNode }) {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_SHOW_STYLEGUIDE !== "true"
  ) {
    notFound();
  }
  return children;
}
