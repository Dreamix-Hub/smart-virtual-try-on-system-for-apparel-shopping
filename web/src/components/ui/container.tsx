import * as React from "react";
import { cn } from "@/lib/utils";

const widths = {
  narrow: "max-w-3xl",
  default: "max-w-7xl",
  wide: "max-w-[90rem]",
} as const;

/** Centres content with the site's horizontal padding and max width. */
export function Container({
  className,
  size = "default",
  as: Tag = "div",
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  size?: keyof typeof widths;
  as?: "div" | "section" | "header" | "footer" | "main" | "nav";
}) {
  return (
    <Tag
      className={cn("mx-auto w-full px-5 sm:px-8 lg:px-10", widths[size], className)}
      {...props}
    />
  );
}
