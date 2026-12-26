"use client";

import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { resendVerificationEmail } from "@/lib/api/auth";
import { cn } from "@/lib/utils";

/** Emails a fresh verification link to `email` and reports the outcome next to the button. */
export function ResendVerificationButton({
  email,
  className,
  size = "sm",
  variant = "secondary",
  label = "Send a new link",
}: Pick<ButtonProps, "size" | "variant" | "className"> & { email: string; label?: string }) {
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = React.useState("");

  async function onClick() {
    setState("sending");
    try {
      await resendVerificationEmail(email);
      setState("sent");
      setMessage("Sent. Check your inbox (and spam folder).");
    } catch (error) {
      setState("error");
      setMessage(error instanceof ApiError ? error.message : "Couldn't send the email. Try again.");
    }
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <Button
        type="button"
        size={size}
        variant={variant}
        onClick={onClick}
        loading={state === "sending"}
        loadingLabel="Sending…"
        disabled={state === "sent"}
      >
        {label}
      </Button>
      <p role="status" className={cn("text-sm", state === "error" ? "text-danger" : "text-muted-foreground")}>
        {message}
      </p>
    </div>
  );
}
