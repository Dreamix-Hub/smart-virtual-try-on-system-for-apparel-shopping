"use client";

import { MailCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ResendVerificationButton } from "./resend-verification-button";
import { useSession } from "./session-provider";

/** Shown under the header to signed-in users who haven't confirmed their email yet. */
export function VerifyEmailBanner() {
  const session = useSession();
  if (session.status !== "authenticated" || session.user.is_email_verified) return null;

  return (
    <div className="border-b border-warning/30 bg-warning-soft">
      <Container className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2.5 text-sm text-warning">
          <MailCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            Confirm your email: we sent a link to <strong className="font-medium">{session.user.email}</strong>.
          </span>
        </p>
        <ResendVerificationButton variant="secondary" label="Resend link" className="shrink-0" />
      </Container>
    </div>
  );
}
