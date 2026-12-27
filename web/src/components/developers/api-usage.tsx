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
  type UsageDay,
  type UsagePeriod,
} from "@/lib/api/keys";
import { cn } from "@/lib/utils";

const number = new Intl.NumberFormat("en-PK");
const shortDay = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short" });
const longDay = new Intl.DateTimeFormat("en-PK", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const callTime = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** "2026-12-27" as a local calendar date (no time-zone shift). */
function parseDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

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

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border bg-background/60 px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-3xl tabular-nums text-foreground">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

/**
 * One measure per day as thin bars (never two scales on one chart). Hover or focus the
 * chart and use the arrow keys to read each day; "Show as table" lists every value.
 */
function DailyChart({
  title,
  days,
  value,
  detail,
}: {
  title: string;
  days: UsageDay[];
  value: (d: UsageDay) => number;
  detail: (d: UsageDay) => string[];
}) {
  const id = React.useId();
  const [active, setActive] = React.useState<number | null>(null);
  const [asTable, setAsTable] = React.useState(false);
  const empty = days.every((d) => value(d) === 0);
  const max = Math.max(1, ...days.map(value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const shown = active === null ? null : days[active];

  function onKeyDown(event: React.KeyboardEvent) {
    const last = days.length - 1;
    const current = active ?? last;
    const next =
      event.key === "ArrowRight"
        ? Math.min(last, current + 1)
        : event.key === "ArrowLeft"
          ? Math.max(0, current - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  }

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption id={`${id}-title`} className="text-sm font-medium text-foreground">
          {title}
        </figcaption>
        <button
          type="button"
          hidden={empty}
          onClick={() => setAsTable((v) => !v)}
          aria-expanded={asTable}
          className="text-sm text-accent underline decoration-1 underline-offset-4 hover:text-accent-hover"
        >
          {asTable ? "Show as chart" : "Show as table"}
        </button>
      </div>

      {empty ? (
        <p className="rounded-lg bg-muted/60 px-4 py-3 text-sm text-muted-foreground">None in this period.</p>
      ) : asTable ? (
        <div className="max-h-72 overflow-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-muted text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Day
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {title.replace(" per day", "")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <td className="px-3 py-2 text-muted-foreground">{longDay.format(parseDay(d.date))}</td>
                  <td className="px-3 py-2 tabular-nums text-foreground">{detail(d).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-2 pt-3">
          {/* Y axis: a few round values, recessive. */}
          <div
            aria-hidden="true"
            className="relative h-44 w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground"
          >
            {ticks.map((t) => (
              <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
                {number.format(t)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div
              role="img"
              tabIndex={0}
              aria-labelledby={`${id}-title`}
              aria-describedby={`${id}-help`}
              onKeyDown={onKeyDown}
              onFocus={() => setActive((a) => a ?? days.length - 1)}
              onBlur={() => setActive(null)}
              onMouseLeave={() => setActive(null)}
              className="relative h-44 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  aria-hidden="true"
                  className={cn("absolute inset-x-0 border-t", t === 0 ? "border-border-strong" : "border-border/70")}
                  style={{ bottom: `${(t / top) * 100}%` }}
                />
              ))}
              <div className="absolute inset-0 flex items-end gap-0.5">
                {days.map((d, i) => {
                  const v = value(d);
                  return (
                    <div
                      key={d.date}
                      onMouseEnter={() => setActive(i)}
                      className="relative flex h-full min-w-0 flex-1 items-end"
                    >
                      {/* The whole column is the hover target; the bar is thin inside it. */}
                      <div
                        className={cn(
                          "mx-auto w-full max-w-5 rounded-t-[4px] transition-colors duration-150",
                          active === i ? "bg-accent-hover" : "bg-accent",
                          v === 0 && "bg-transparent",
                        )}
                        style={{ height: `${(v / top) * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              {shown && active !== null && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 z-10 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md"
                  style={{ left: `clamp(4.5rem, ${((active + 0.5) / days.length) * 100}%, calc(100% - 4.5rem))` }}
                >
                  <p className="font-medium text-foreground">{longDay.format(parseDay(shown.date))}</p>
                  {detail(shown).map((line) => (
                    <p key={line} className="tabular-nums text-muted-foreground">
                      {line}
                    </p>
                  ))}
                </div>
              )}
            </div>
            <div aria-hidden="true" className="relative mt-2 h-4 text-xs text-muted-foreground">
              {axisLabels(days.length).map(({ index, wide }) => (
                <span
                  key={days[index].date}
                  className={cn(
                    "absolute whitespace-nowrap",
                    index === 0 ? "left-0" : index === days.length - 1 ? "right-0" : "-translate-x-1/2",
                    wide && "hidden sm:inline",
                  )}
                  style={
                    index === 0 || index === days.length - 1
                      ? undefined
                      : { left: `${((index + 0.5) / days.length) * 100}%` }
                  }
                >
                  {shortDay.format(parseDay(days[index].date))}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      <p id={`${id}-help`} className="sr-only">
        Use the left and right arrow keys to read each day.
      </p>
      <p aria-live="polite" className="sr-only">
        {shown ? `${longDay.format(parseDay(shown.date))}: ${detail(shown).join(", ")}` : ""}
      </p>
    </figure>
  );
}

/**
 * Which days get a date under the chart: the first, the last and evenly spaced ones between.
 * `wide` labels only show on screens wide enough for them; phones keep first, middle, last.
 */
function axisLabels(count: number): { index: number; wide: boolean }[] {
  if (count <= 1) return [{ index: 0, wide: false }];
  const every = Math.ceil(count / 6);
  const middle = Math.round((count - 1) / 2);
  const indices = new Set([0, count - 1]);
  for (let i = every; i < count - 1 - every / 2; i += every) indices.add(i);
  const nearestMiddle = [...indices].reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a));
  return [...indices]
    .sort((a, b) => a - b)
    .map((index) => ({ index, wide: index !== 0 && index !== count - 1 && index !== nearestMiddle }));
}

/** 0 plus a few whole, round steps covering `max`, e.g. 0, 5, 10 or 0, 50, 100, 150. */
function niceTicks(max: number) {
  const rough = Math.max(1, max / 3);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const ticks = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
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
