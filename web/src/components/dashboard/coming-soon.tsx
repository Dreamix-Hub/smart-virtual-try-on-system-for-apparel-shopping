import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** Empty state for a section whose feature isn't built yet. Says what will be here. */
export function ComingSoon({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border-strong/60 bg-surface px-6 py-14 text-center sm:py-20">
      <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <Badge variant="outline" className="mt-5">
        Coming soon
      </Badge>
      <h2 className="mt-3 font-display text-2xl text-foreground">{title}</h2>
      <div className="mt-2 max-w-md text-muted-foreground">{children}</div>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
