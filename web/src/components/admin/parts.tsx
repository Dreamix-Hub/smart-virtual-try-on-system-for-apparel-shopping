import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AdminAction, AdminUser, TryOnStatus } from "@/lib/api/admin";
import { dateTimeFormat, describeAction } from "./format";

/** Role and state labels for an account. Text always carries the meaning. */
export function AccountBadges({ user }: { user: Pick<AdminUser, "role" | "is_active" | "is_email_verified"> }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {user.role === "admin" && <Badge variant="solid">Admin</Badge>}
      {!user.is_active && <Badge variant="danger">Disabled</Badge>}
      {!user.is_email_verified && <Badge variant="warning">Unverified</Badge>}
    </span>
  );
}

export function TryOnStatusBadge({ status }: { status: TryOnStatus }) {
  if (status === "done") return <Badge variant="success">Done</Badge>;
  if (status === "failed") return <Badge variant="danger">Failed</Badge>;
  return <Badge variant="neutral">{status === "pending" ? "Pending" : "Processing"}</Badge>;
}

/** The admin audit log, newest first. `showTarget` adds which account it was. */
export function ActionLog({ actions, showTarget = false }: { actions: AdminAction[]; showTarget?: boolean }) {
  if (actions.length === 0) return <p className="text-sm text-muted-foreground">No admin actions yet.</p>;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {actions.map((a) => (
        <li key={a.id} className="px-4 py-3 text-sm">
          <p className="text-foreground">
            <span className="font-medium">{a.admin_email}</span> {describeAction(a)}
            {showTarget && (
              <>
                {" "}
                for{" "}
                <Link
                  href={`/dashboard/admin/users/${a.target_user_id}`}
                  className="font-medium text-accent underline-offset-4 hover:underline"
                >
                  {a.target_email}
                </Link>
              </>
            )}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{dateTimeFormat.format(new Date(a.created_at))}</p>
        </li>
      ))}
    </ul>
  );
}

/** "Showing 26–50 of 120" with previous / next links that keep the other query params. */
export function Pager({
  basePath,
  params,
  offset,
  limit,
  total,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  offset: number;
  limit: number;
  total: number;
}) {
  if (total === 0) return null;
  const href = (o: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    if (o > 0) q.set("offset", String(o));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const linkClass =
    "inline-flex min-h-10 items-center gap-1 rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        Showing {offset + 1}–{Math.min(offset + limit, total)} of {total}
      </p>
      <div className="flex gap-2">
        {offset > 0 && (
          <Link href={href(Math.max(0, offset - limit))} className={linkClass}>
            <ChevronLeft aria-hidden="true" className="size-4" /> Previous
          </Link>
        )}
        {offset + limit < total && (
          <Link href={href(offset + limit)} className={linkClass}>
            Next <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </div>
    </nav>
  );
}

/** Reads ?offset= safely. */
export function readOffset(value: string | string[] | undefined) {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
