import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TryOnResult } from "@/components/tryon/tryon-result";
import type { TryOn } from "@/lib/api/tryons";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "Your try-on" };

export default async function TryOnResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Someone else's try-on, a malformed id and a missing one all come back empty.
  const tryon = await backendGet<TryOn>(`/api/tryons/${encodeURIComponent(id)}`);
  if (!tryon) notFound();

  return (
    <>
      <Link
        href="/dashboard/history"
        className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> All try-ons
      </Link>
      <TryOnResult initial={tryon} />
    </>
  );
}
