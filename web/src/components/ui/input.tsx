"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useFieldControlProps } from "./field";

/** Shared look for text-like controls (input, textarea, select). */
export const controlClasses = cn(
  "w-full rounded-md border border-input bg-surface px-3.5 text-base text-foreground shadow-xs",
  "placeholder:text-muted-foreground",
  "transition-[border-color,box-shadow] duration-150",
  "hover:border-foreground/60",
  "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring/30",
  "aria-invalid:border-danger aria-invalid:focus-visible:outline-danger/30",
  "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
);

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => {
  const fieldProps = useFieldControlProps(props);
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        controlClasses,
        "h-11",
        "file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className,
      )}
      {...props}
      {...fieldProps}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, rows = 4, ...props }, ref) => {
  const fieldProps = useFieldControlProps(props);
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(controlClasses, "min-h-24 py-2.5 leading-relaxed", className)}
      {...props}
      {...fieldProps}
    />
  );
});
Textarea.displayName = "Textarea";
