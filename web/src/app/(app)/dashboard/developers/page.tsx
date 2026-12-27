import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { ApiKeysManager } from "@/components/developers/api-keys-manager";
import type { ApiKey } from "@/lib/api/keys";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "API keys" };

export default async function DevelopersPage() {
  const keys = await backendGet<ApiKey[]>("/api/keys");

  return (
    <>
      <PageHeader
        title="API keys"
        description="Bring SENEXA try-on to your own store or app. API try-ons use the same credits as the website."
      />
      {keys ? (
        <ApiKeysManager initialKeys={keys} />
      ) : (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load your keys. Refresh to try again.</p>
      )}
    </>
  );
}
