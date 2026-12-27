import type { Metadata } from "next";
import Link from "next/link";
import { categoryLabel, dateTimeFormat } from "@/components/admin/format";
import { Pager, TryOnStatusBadge, one, readOffset } from "@/components/admin/parts";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import type { AdminTryOnPage, TryOnStatus } from "@/lib/api/admin";
import { backendGet } from "@/lib/api/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Failed try-ons · Admin" };

const LIMIT = 25;
const filters: { value: TryOnStatus | "all"; label: string }[] = [
  { value: "failed", label: "Failed" },
  { value: "processing", label: "Processing" },
  { value: "pending", label: "Pending" },
  { value: "done", label: "Done" },
];

export default async function AdminTryOnsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const requested = one(sp.status);
  const status = filters.some((f) => f.value === requested) ? (requested as TryOnStatus) : "failed";
  const offset = readOffset(sp.offset);
  const page = await backendGet<AdminTryOnPage>(`/api/admin/tryons?status=${status}&limit=${LIMIT}&offset=${offset}`);

  return (
    <>
      <PageHeader
        title="Failed try-ons"
        description="Try-ons that didn't work, across every account, with the technical cause. Credits come back automatically; “Not refunded” marks any that didn't."
      />
      <nav aria-label="Status" className="mb-6 flex flex-wrap gap-2">
        {filters.map((f) => {
          const active = f.value === status;
          return (
            <Link
              key={f.value}
              href={f.value === "failed" ? "/dashboard/admin/tryons" : `/dashboard/admin/tryons?status=${f.value}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      {!page ? (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load try-ons. Refresh to try again.</p>
      ) : page.items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center text-sm text-muted-foreground">
          {status === "failed" ? "No failed try-ons. Everything is working." : "No try-ons with this status."}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {page.items.map((t) => (
              <li key={t.id} className="flex flex-col gap-2 px-4 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <TryOnStatusBadge status={t.status} />
                  <span className="font-medium text-foreground">{categoryLabel[t.category]}</span>
                  {t.status === "failed" &&
                    (t.refunded ? (
                      <Badge variant="neutral">Refunded</Badge>
                    ) : (
                      <Badge variant="warning">Not refunded</Badge>
                    ))}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {dateTimeFormat.format(new Date(t.created_at))}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  <Link
                    href={`/dashboard/admin/users/${t.user_id}`}
                    className="break-all font-medium text-accent underline-offset-4 hover:underline"
                  >
                    {t.user_email}
                  </Link>
                  {t.api_key_name
                    ? ` · API key “${t.api_key_name}”`
                    : t.from_api
                      ? " · API (key revoked)"
                      : " · website"}
                </p>
                {t.error_message && <p className="text-foreground">{t.error_message}</p>}
                {t.failure_detail && (
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
                    {t.failure_detail}
                  </pre>
                )}
              </li>
            ))}
          </ul>
          <Pager
            basePath="/dashboard/admin/tryons"
            params={{ status: status === "failed" ? undefined : status }}
            offset={offset}
            limit={LIMIT}
            total={page.total}
          />
        </div>
      )}
    </>
  );
}
