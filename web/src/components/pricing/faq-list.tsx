import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type FaqItem = { q: string; a: React.ReactNode };

/** Accordion built on <details>/<summary>: keyboard and screen-reader friendly, no JS. */
export function FaqList({ items, className }: { items: FaqItem[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-border border-y border-border", className)}>
      {items.map((item) => (
        <details key={item.q} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 text-left font-medium text-foreground marker:hidden [&::-webkit-details-marker]:hidden">
            <span>{item.q}</span>
            <Plus
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45"
            />
          </summary>
          <div className="max-w-2xl pb-5 text-muted-foreground [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-4">
            {item.a}
          </div>
        </details>
      ))}
    </div>
  );
}
