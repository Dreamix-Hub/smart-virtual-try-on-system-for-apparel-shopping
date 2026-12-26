import * as React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  /** Small uppercase label above the title, e.g. "How it works". */
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  /** Heading level; the visual size stays the same. */
  as?: "h1" | "h2" | "h3";
  className?: string;
  id?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  as: Tag = "h2",
  className,
  id,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex max-w-2xl flex-col gap-4",
        align === "center" && "mx-auto items-center text-center",
        className,
      )}
    >
      {eyebrow && (
        <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-accent">
          <span aria-hidden="true" className="h-px w-8 bg-ornament" />
          {eyebrow}
        </p>
      )}
      <Tag id={id} className="font-display text-3xl text-foreground sm:text-4xl">
        {title}
      </Tag>
      {description && (
        <p className="text-lg text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
