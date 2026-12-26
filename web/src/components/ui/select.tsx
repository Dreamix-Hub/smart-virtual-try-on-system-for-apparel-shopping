"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFieldControlProps } from "./field";
import { controlClasses } from "./input";

/**
 * Native <select>, styled. Native keeps full keyboard, screen-reader and
 * mobile picker support for free; swap for a custom listbox only if needed.
 */
export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { placeholder?: string }
>(({ className, children, placeholder, ...props }, ref) => {
  const fieldProps = useFieldControlProps(props);
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          controlClasses,
          "h-11 cursor-pointer appearance-none pr-10",
          className,
        )}
        {...props}
        {...fieldProps}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
});
Select.displayName = "Select";
