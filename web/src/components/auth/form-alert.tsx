import * as React from "react";
import { CircleAlert } from "lucide-react";

/** Form-level error (wrong password, rate limit, network). Focus it after a failed submit. */
export const FormAlert = React.forwardRef<HTMLDivElement, { children: React.ReactNode }>(
  ({ children }, ref) => (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger outline-none"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  ),
);
FormAlert.displayName = "FormAlert";
