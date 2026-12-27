import * as React from "react";
import { cn } from "@/lib/utils";

/** Building blocks for the API docs page: sections, endpoints, parameter tables, examples. */

export function DocSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-t border-border pt-12">
      <h2 id={`${id}-title`} className="font-display text-3xl text-foreground">
        {title}
      </h2>
      <div className="mt-5 flex flex-col gap-5 text-muted-foreground [&_strong]:font-medium [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

/** Inline code. */
export function C({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground [overflow-wrap:anywhere]">
      {children}
    </code>
  );
}

export function Method({ method }: { method: "GET" | "POST" }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-14 justify-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold",
        method === "POST" ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground",
      )}
    >
      {method}
    </span>
  );
}

export function Endpoint({
  id,
  method,
  path,
  summary,
  children,
}: {
  id: string;
  method: "GET" | "POST";
  path: string;
  summary: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-28 rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6"
    >
      <h3 id={`${id}-title`} className="flex flex-wrap items-center gap-3">
        <Method method={method} />
        <span className="font-mono text-base font-medium text-foreground [overflow-wrap:anywhere]">{path}</span>
      </h3>
      <p className="mt-3 text-muted-foreground">{summary}</p>
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </article>
  );
}

export type Param = { name: string; type: string; required?: boolean; children: React.ReactNode };

/** A list of fields or parameters. A definition list, so it reads well on a phone too. */
export function Params({ title, params }: { title: string; params: Param[] }) {
  return (
    <div>
      <h4 className="text-sm font-medium text-foreground">{title}</h4>
      <dl className="mt-2 divide-y divide-border rounded-lg border border-border">
        {params.map((p) => (
          <div key={p.name} className="grid gap-1 px-4 py-3 sm:grid-cols-[13rem_1fr] sm:gap-4">
            <dt className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <code className="font-mono text-sm font-medium text-foreground">{p.name}</code>
              <span className="font-mono text-xs text-muted-foreground">{p.type}</span>
              {p.required && <span className="text-xs font-medium text-accent">required</span>}
            </dt>
            <dd className="text-sm text-muted-foreground">{p.children}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A code or JSON example on the dark code surface. */
export function Example({ title, code }: { title: string; code: string }) {
  return (
    <figure className="min-w-0">
      <figcaption className="text-sm font-medium text-foreground">{title}</figcaption>
      <pre
        tabIndex={0}
        className="mt-2 overflow-x-auto rounded-lg bg-primary p-4 font-mono text-[13px] leading-relaxed text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <code>{code}</code>
      </pre>
    </figure>
  );
}

/** A plain table (errors, limits). On phones each row becomes a small card, so nothing is cut off. */
export function DocTable({ caption, head, rows }: { caption: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border sm:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-muted text-muted-foreground">
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, i) => (
              <tr key={i} className="align-top">
                {row.map((cell, j) => (
                  <td
                    key={j}
                    className={cn("px-4 py-3", j === 0 ? "whitespace-nowrap text-foreground" : "text-muted-foreground")}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul
        aria-label={caption}
        className="flex flex-col divide-y divide-border rounded-lg border border-border sm:hidden"
      >
        {rows.map((row, i) => (
          <li key={i} className="px-4 py-3 text-sm">
            <div className="text-foreground">{row[0]}</div>
            <dl className="mt-1.5 flex flex-col gap-1">
              {row.slice(1).map((cell, j) => (
                <div key={j} className="flex gap-2">
                  <dt className="w-16 shrink-0 text-xs leading-5 text-muted-foreground">{head[j + 1]}</dt>
                  <dd className="min-w-0 text-muted-foreground">{cell}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
