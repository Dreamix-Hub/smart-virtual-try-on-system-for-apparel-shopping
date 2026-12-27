import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { accountName, dateFormat, number } from "@/components/admin/format";
import { AccountBadges, Pager, one, readOffset } from "@/components/admin/parts";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { AdminUserPage } from "@/lib/api/admin";
import { backendGet } from "@/lib/api/server";

export const metadata: Metadata = { title: "Accounts · Admin" };

const LIMIT = 25;
const statuses = { active: "Active", unverified: "Unverified", disabled: "Disabled" } as const;
const roles = { admin: "Admins", user: "Users" } as const;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const status = one(sp.status) as keyof typeof statuses | undefined;
  const role = one(sp.role) as keyof typeof roles | undefined;
  const offset = readOffset(sp.offset);

  const query = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
  if (q) query.set("q", q);
  if (status && status in statuses) query.set("status", status);
  if (role && role in roles) query.set("role", role);
  const page = await backendGet<AdminUserPage>(`/api/admin/users?${query}`);
  const filtered = Boolean(q || status || role);

  return (
    <>
      <PageHeader title="Accounts" description="Every SENEXA account, newest first. Open one to adjust its credits." />

      <form role="search" action="/dashboard/admin/users" className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="admin-q" className="mb-2 block text-sm font-medium text-foreground">
            Search
          </label>
          <Input id="admin-q" name="q" type="search" defaultValue={q} placeholder="Email, name or account id" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <div className="sm:w-40">
            <label htmlFor="admin-status" className="mb-2 block text-sm font-medium text-foreground">
              Status
            </label>
            <Select id="admin-status" name="status" defaultValue={status ?? ""}>
              <option value="">Any</option>
              {Object.entries(statuses).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:w-36">
            <label htmlFor="admin-role" className="mb-2 block text-sm font-medium text-foreground">
              Role
            </label>
            <Select id="admin-role" name="role" defaultValue={role ?? ""}>
              <option value="">Any</option>
              {Object.entries(roles).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1 sm:flex-none">
            <Search aria-hidden="true" /> Search
          </Button>
          {filtered && (
            <Button asChild variant="ghost">
              <Link href="/dashboard/admin/users">Clear</Link>
            </Button>
          )}
        </div>
      </form>

      {!page ? (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load accounts. Refresh to try again.</p>
      ) : page.items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center text-sm text-muted-foreground">
          {filtered ? "No accounts match. Try another search." : "No accounts yet."}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1fr)_6rem_6rem_8rem] gap-4 border-b border-border bg-muted px-4 py-2.5 text-sm font-medium text-muted-foreground md:grid"
            >
              <span>Account</span>
              <span className="text-right">Credits</span>
              <span className="text-right">Try-ons</span>
              <span>Joined</span>
            </div>
            <ul className="divide-y divide-border">
              {page.items.map((u) => (
                <li key={u.id}>
                  <Link
                    href={`/dashboard/admin/users/${u.id}`}
                    className="grid gap-1 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:grid-cols-[minmax(0,1fr)_6rem_6rem_8rem] md:items-center md:gap-4"
                  >
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{accountName(u)}</span>
                        <AccountBadges user={u} />
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">{u.email}</span>
                    </span>
                    <span className="text-sm text-muted-foreground md:text-right md:text-foreground">
                      <span className="md:hidden">Credits </span>
                      <span className="tabular-nums">{number.format(u.credit_balance)}</span>
                      <span className="md:hidden">
                        {" "}
                        · Try-ons <span className="tabular-nums">{number.format(u.tryon_count)}</span> · Joined{" "}
                        {dateFormat.format(new Date(u.created_at))}
                      </span>
                    </span>
                    <span className="hidden text-right text-sm tabular-nums text-foreground md:block">
                      {number.format(u.tryon_count)}
                    </span>
                    <span className="hidden text-sm text-muted-foreground md:block">
                      {dateFormat.format(new Date(u.created_at))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Pager
            basePath="/dashboard/admin/users"
            params={{ q, status, role }}
            offset={offset}
            limit={LIMIT}
            total={page.total}
          />
        </div>
      )}
    </>
  );
}
