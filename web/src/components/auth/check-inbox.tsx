"use client";

import * as React from "react";
import { MailCheck } from "lucide-react";
import { ResendVerificationButton } from "./resend-verification-button";

/** Shown after sign-up: the account can't be used until the email is confirmed. */
export function CheckInbox({ email, onStartAgain }: { email: string; onStartAgain: () => void }) {
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="flex flex-col items-start gap-4">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <MailCheck aria-hidden="true" className="size-6" />
      </span>
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl text-foreground outline-none">
        Confirm your email
      </h1>
      <p className="text-muted-foreground">
        We sent a link to <strong className="font-medium text-foreground">{email}</strong>. Open it to activate your
        account and sign in. The link works for 24 hours.
      </p>
      <p className="text-sm text-muted-foreground">Nothing there? Check your spam folder, or send it again.</p>
      <ResendVerificationButton email={email} className="mt-1" />
      <p className="mt-4 text-sm text-muted-foreground">
        Wrong email?{" "}
        <button type="button" onClick={onStartAgain} className="font-medium text-accent underline underline-offset-4">
          Start again
        </button>
      </p>
    </div>
  );
}
