"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api/client";
import { getSession, verifyEmail } from "@/lib/api/auth";
import { ResendVerificationButton } from "./resend-verification-button";
import { useSession } from "./session-provider";

type State = { status: "verifying" } | { status: "done" } | { status: "failed"; message: string };

export function VerifyEmail({ token }: { token: string }) {
  const router = useRouter();
  const session = useSession();
  const [state, setState] = React.useState<State>(
    token ? { status: "verifying" } : { status: "failed", message: "This link is missing its code." },
  );
  const started = React.useRef(false);
  const { setUser } = session;

  React.useEffect(() => {
    if (!token || started.current) return; // run once, even under React StrictMode
    started.current = true;
    verifyEmail(token)
      .then(() => {
        setState({ status: "done" });
        // Refresh who's signed in, so the header and banner reflect the new status.
        getSession().then(setUser, () => {});
      })
      .catch((error: unknown) =>
        setState({
          status: "failed",
          message: error instanceof ApiError ? error.message : "Something went wrong. Please try again.",
        }),
      )
      // Drop the token from the address bar and history.
      .finally(() => router.replace("/verify-email"));
  }, [token, router, setUser]);

  if (state.status === "verifying") {
    return (
      <div role="status" className="flex items-center gap-3 text-muted-foreground">
        <Spinner /> Confirming your email…
      </div>
    );
  }

  if (state.status === "done") {
    return (
      <div className="flex flex-col items-start gap-4">
        <span className="flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
          <CircleCheck aria-hidden="true" className="size-6" />
        </span>
        <h1 className="font-display text-4xl text-foreground">Email confirmed</h1>
        <p className="text-muted-foreground">Thanks! Your SENEXA account is all set.</p>
        <Button asChild variant="accent" size="lg" className="mt-2">
          <Link href="/">Continue</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <MailWarning aria-hidden="true" className="size-6" />
      </span>
      <h1 className="font-display text-4xl text-foreground">We couldn&apos;t confirm your email</h1>
      <p role="alert" className="text-muted-foreground">
        {state.message}
      </p>
      {session.status === "authenticated" ? (
        session.user.is_email_verified ? (
          <Button asChild variant="accent" size="lg" className="mt-2">
            <Link href="/">Your email is already confirmed. Continue</Link>
          </Button>
        ) : (
          <ResendVerificationButton size="lg" className="mt-2" />
        )
      ) : (
        <Button asChild variant="accent" size="lg" className="mt-2">
          <Link href="/login">Log in to get a new link</Link>
        </Button>
      )}
    </div>
  );
}
