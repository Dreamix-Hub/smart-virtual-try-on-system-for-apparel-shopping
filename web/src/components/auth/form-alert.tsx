import * as React from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Form-level message. "error" (default) for wrong password, rate limits, network;
 * "success" for confirmations. Errors use role="alert"; focus them after a failed submit.
 */
export const FormAlert = React.forwardRef<
  HTMLDivElement,
  { children: React.ReactNode; tone?: "error" | "success" }
>(({ children, tone = "error" }, ref) => {
  const Icon = tone === "error" ? CircleAlert : CircleCheck;
  return (
    <div
      ref={ref}
      role={tone === "error" ? "alert" : "status"}
      tabIndex={-1}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm outline-none",
        tone === "error"
          ? "border-danger/30 bg-danger-soft text-danger"
          : "border-success/30 bg-success-soft text-success",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="[&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4">{children}</div>
    </div>
  );
});
FormAlert.displayName = "FormAlert";
