import * as React from "react";
import { cn } from "@/lib/utils";

const sizes = {
  sm: "text-lg",
  md: "text-xl",
  lg: "text-3xl",
} as const;

/**
 * SENEXA wordmark: spaced display serif with a small maroon diamond, a nod to
 * the embroidery motifs on formal wear. Text-based so it stays crisp and
 * readable by screen readers as "SENEXA".
 */
export function Logo({
  className,
  size = "md",
  tone = "default",
}: {
  className?: string;
  size?: keyof typeof sizes;
  /** "inverse" for dark backgrounds. */
  tone?: "default" | "inverse";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-display font-medium leading-none tracking-[0.28em]",
        tone === "inverse" ? "text-primary-foreground" : "text-foreground",
        sizes[size],
        className,
      )}
    >
      <svg
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="size-[0.45em] shrink-0 text-accent"
      >
        <path d="M5 0 10 5 5 10 0 5Z" fill="currentColor" />
      </svg>
      {/* Trailing letter-spacing would offset centring; pull it back. */}
      <span className="-mr-[0.28em]">SENEXA</span>
    </span>
  );
}
