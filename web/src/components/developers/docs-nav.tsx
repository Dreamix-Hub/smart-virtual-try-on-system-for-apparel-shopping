"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type DocsNavItem = { id: string; label: string; children?: { id: string; label: string }[] };

/**
 * "On this page": a sticky list beside the docs on wide screens, a disclosure above them on
 * phones. The section being read is marked with aria-current.
 */
export function DocsNav({ items }: { items: DocsNavItem[] }) {
  const [current, setCurrent] = React.useState(items[0]?.id);
  const detailsRef = React.useRef<HTMLDetailsElement>(null);

  React.useEffect(() => {
    const ids = items.flatMap((i) => [i.id, ...(i.children?.map((c) => c.id) ?? [])]);
    const elements = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => e !== null);
    const onScroll = () => {
      // The last heading that has passed the top quarter of the window.
      const line = window.innerHeight * 0.25;
      let active = ids[0];
      for (const el of elements) if (el.getBoundingClientRect().top <= line) active = el.id;
      setCurrent(active);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);

  const links = (
    <ul className="flex flex-col gap-0.5 text-sm">
      {items.map((item) => (
        <li key={item.id}>
          <NavLink id={item.id} label={item.label} current={current} />
          {item.children && (
            <ul className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
              {item.children.map((c) => (
                <li key={c.id}>
                  <NavLink id={c.id} label={c.label} current={current} mono />
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <details ref={detailsRef} className="group rounded-lg border border-border bg-surface lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium text-foreground [&::-webkit-details-marker]:hidden">
          On this page
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
          />
        </summary>
        {/* Picking a section closes the menu, so it doesn't sit open above the page. */}
        <nav
          aria-label="On this page"
          className="border-t border-border p-2"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a") && detailsRef.current) detailsRef.current.open = false;
          }}
        >
          {links}
        </nav>
      </details>
      <nav
        aria-label="On this page"
        className="sticky top-28 hidden max-h-[calc(100dvh-8rem)] overflow-y-auto lg:block"
      >
        <p className="mb-3 px-3 text-xs font-medium uppercase tracking-eyebrow text-muted-foreground">On this page</p>
        {links}
      </nav>
    </>
  );
}

function NavLink({ id, label, current, mono }: { id: string; label: string; current?: string; mono?: boolean }) {
  const active = current === id;
  return (
    <a
      href={`#${id}`}
      aria-current={active ? "location" : undefined}
      className={cn(
        "flex min-h-9 items-center rounded-md px-3 py-1 transition-colors duration-150",
        mono && "font-mono text-xs",
        active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </a>
  );
}
