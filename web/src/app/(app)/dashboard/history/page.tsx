import type { Metadata } from "next";
import { History } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="History" description="Every try-on you make, saved in one place." />
      <ComingSoon icon={History} title="No try-ons yet">
        Once try-on opens, your results appear here so you can compare outfits, download them or share them with
        family before you decide.
      </ComingSoon>
    </>
  );
}
