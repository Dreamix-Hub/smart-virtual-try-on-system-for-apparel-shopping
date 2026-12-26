import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "API keys" };

export default function DevelopersPage() {
  return (
    <>
      <PageHeader title="API keys" description="Bring SENEXA try-on to your own store or app." />
      <ComingSoon icon={KeyRound} title="Developer API is on the way">
        You&apos;ll create API keys here, see usage charts and find code samples. API try-ons use the same credits as
        the website.
      </ComingSoon>
    </>
  );
}
