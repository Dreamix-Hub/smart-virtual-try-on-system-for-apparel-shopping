"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const number = new Intl.NumberFormat("en-PK");
const shortDay = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short" });
const longDay = new Intl.DateTimeFormat("en-PK", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** "2026-12-27" as a local calendar date (no time-zone shift). */
export function parseDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** A headline number with a label (and an optional note), for a row of totals. */
export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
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
export function DailyChart<D extends { date: string }>({
  title,
  days,
  value,
  detail,
}: {
  title: string;
  days: D[];
  value: (d: D) => number;
  detail: (d: D) => string[];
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
