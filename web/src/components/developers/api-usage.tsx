"use client";

import * as React from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api/client";
import {
  USAGE_PERIODS,
  getApiUsage,
  getRecentApiRequests,
  type ApiRequestLog,
  type ApiUsage as Usage,
  type UsagePeriod,
} from "@/lib/api/keys";
import { DailyChart, Stat } from "@/components/charts/daily-bar-chart";
import { cn } from "@/lib/utils";

const number = new Intl.NumberFormat("en-PK");
const callTime = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** Developer API usage: totals, requests and try-ons per day, per key, and recent calls. */
export function ApiUsage({ initialUsage, initialRequests }: { initialUsage: Usage; initialRequests: ApiRequestLog[] }) {
  const [days, setDays] = React.useState<UsagePeriod>(30);
  const [keyId, setKeyId] = React.useState("");
  const [usage, setUsage] = React.useState(initialUsage);
  const [requests, setRequests] = React.useState(initialRequests);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const first = React.useRef(true);

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(undefined);
    Promise.all([getApiUsage(days, keyId || undefined), getRecentApiRequests(keyId || undefined)])
      .then(([u, r]) => {
        if (cancelled) return;
        setUsage(u);
        setRequests(r);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Couldn't load usage. Please try again.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [days, keyId]);

  const { totals } = usage;
  const errorRate = totals.requests ? Math.round((totals.errors / totals.requests) * 100) : 0;
  const selectedKey = usage.keys.find((k) => k.id === keyId);

  return (
    <Card>
      <section aria-labelledby="api-usage" aria-busy={loading}>
        <CardHeader>
          <CardTitle as="h2" id="api-usage">
            Usage
          </CardTitle>
          <CardDescription>
            Calls to the API and the try-ons they started. Days are in Pakistan time; calls are kept for 90 days.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {/* Filters: one row above everything they change. */}
          <div className="flex flex-wrap items-end gap-3">
            <div
              role="radiogroup"
              aria-label="Period"
              className="inline-flex rounded-full border border-border bg-muted p-0.5 text-sm"
            >
              {USAGE_PERIODS.map((p) => (
                <label
                  key={p}
                  className={cn(
                    "flex min-h-9 cursor-pointer items-center rounded-full px-4 font-medium transition-colors duration-200",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                    p === days ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <input
                    type="radio"
                    name="usage-period"
                    value={p}
                    checked={p === days}
                    onChange={() => setDays(p)}
                    className="sr-only"
                  />
                  {p} days
                </label>
              ))}
            </div>
            {usage.keys.length > 0 && (
              <div className="min-w-48">
                <label htmlFor="usage-key" className="sr-only">
                  Key
                </label>
                <Select
                  id="usage-key"
                  value={keyId}
                  onChange={(e) => setKeyId(e.target.value)}
                  className="h-10 text-sm"
                >
                  <option value="">All keys</option>
                  {usage.keys.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                      {k.revoked ? " (revoked)" : ""}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {loading ? "Loading…" : ""}
            </p>
          </div>

          {error && <FormAlert>{error}</FormAlert>}

          <div className={cn("flex flex-col gap-6 transition-opacity duration-200", loading && "opacity-60")}>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Requests" value={number.format(totals.requests)} />
              <Stat
                label="Errors"
                value={number.format(totals.errors)}
                note={totals.requests ? `${errorRate}% of requests` : undefined}
              />
              <Stat label="Try-ons" value={number.format(totals.tryons)} />
              <Stat label="Credits spent" value={number.format(totals.credits)} note="Failed try-ons are refunded" />
            </dl>

            {totals.requests === 0 && totals.tryons === 0 ? (
              <p className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center text-sm text-muted-foreground">
                No API calls {selectedKey ? `with “${selectedKey.name}” ` : ""}in the last {days} days. Use a key from
                your server and its calls show up here.
              </p>
            ) : (
              <>
                <DailyChart
                  title="Requests per day"
                  days={usage.days}
                  value={(d) => d.requests}
                  detail={(d) => [
                    `${number.format(d.requests)} ${d.requests === 1 ? "request" : "requests"}`,
                    `${number.format(d.errors)} ${d.errors === 1 ? "error" : "errors"}`,
                  ]}
                />
                <DailyChart
                  title="Try-ons per day"
                  days={usage.days}
                  value={(d) => d.tryons}
                  detail={(d) => [
                    `${number.format(d.tryons)} ${d.tryons === 1 ? "try-on" : "try-ons"}`,
                    `${number.format(d.credits)} ${d.credits === 1 ? "credit" : "credits"} spent`,
                  ]}
                />
              </>
            )}

            {!keyId && usage.keys.length > 1 && <KeysTable usage={usage} />}

            <RecentCalls requests={requests} />
          </div>
        </CardContent>
      </section>
    </Card>
  );
}

function KeysTable({ usage }: { usage: Usage }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-foreground">By key</h3>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Key
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Requests
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Try-ons
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {usage.keys.map((k) => (
              <tr key={k.id}>
                <td className="px-3 py-2">
                  <span className="text-foreground">{k.name}</span>{" "}
                  {k.revoked && <span className="text-xs text-muted-foreground">(revoked)</span>}
                  <span className="block font-mono text-xs text-muted-foreground">{k.start}…</span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-foreground">{number.format(k.requests)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-foreground">{number.format(k.tryons)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function statusBadge(code: number) {
  if (code < 300) return <Badge variant="success">{code} OK</Badge>;
  if (code === 429) return <Badge variant="warning">429 Too many</Badge>;
  if (code < 500) return <Badge variant="danger">{code} Refused</Badge>;
  return <Badge variant="danger">{code} Server error</Badge>;
}

function RecentCalls({ requests }: { requests: ApiRequestLog[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-foreground">Recent calls</h3>
      {requests.length === 0 ? (
        <p className="text-sm text-muted-foreground">No calls yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="bg-muted text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  When
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Call
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Result
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Key
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                    {callTime.format(new Date(r.created_at))}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-foreground">
                    <span className="font-semibold">{r.method}</span> {r.path}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{statusBadge(r.status_code)}</td>
                  <td className="px-3 py-2 text-foreground">{r.key_name}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.duration_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
