import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { ApiKeysManager } from "@/components/developers/api-keys-manager";
import { ApiUsage } from "@/components/developers/api-usage";
import type { ApiKey, ApiRequestLog, ApiUsage as Usage } from "@/lib/api/keys";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "API keys" };

export default async function DevelopersPage() {
  const [keys, usage, requests] = await Promise.all([
    backendGet<ApiKey[]>("/api/keys"),
    backendGet<Usage>("/api/keys/usage?days=30"),
    backendGet<ApiRequestLog[]>("/api/keys/usage/requests?limit=20"),
  ]);

  return (
    <>
      <PageHeader
        title="API keys"
        description="Bring SENEXA try-on to your own store or app. API try-ons use the same credits as the website."
      />
      {keys ? (
        <ApiKeysManager
          initialKeys={keys}
          usage={usage && requests ? <ApiUsage initialUsage={usage} initialRequests={requests} /> : null}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load your keys. Refresh to try again.</p>
      )}
    </>
  );
}
