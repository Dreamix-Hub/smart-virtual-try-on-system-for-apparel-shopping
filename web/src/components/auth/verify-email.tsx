"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api/client";
import { displayName, verifyEmail, type User } from "@/lib/api/auth";
import { ResendVerificationForm } from "./resend-verification-form";
import { useSession } from "./session-provider";

type State =
  | { status: "verifying" }
  | { status: "done"; user: User }
  | { status: "failed"; message: string };

/** Redeems the link from the verification email. Success signs the user in. */
export function VerifyEmail({ token }: { token: string }) {
  const router = useRouter();
  const { setUser } = useSession();
  const [state, setState] = React.useState<State>(
    token ? { status: "verifying" } : { status: "failed", message: "This link is missing its code." },
  );
  const started = React.useRef(false);

  React.useEffect(() => {
    if (!token || started.current) return; // run once, even under React StrictMode
    started.current = true;
    verifyEmail(token)
      .then((user) => {
        setUser(user); // the backend set the session cookie
        setState({ status: "done", user });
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
        <p className="text-muted-foreground">
          Welcome, {displayName(state.user)}. Your account is active and you&apos;re signed in.
        </p>
        <Button asChild variant="accent" size="lg" className="mt-2">
          <Link href="/dashboard">Go to your dashboard</Link>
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
      <p className="mt-2 text-sm text-muted-foreground">Enter your email and we&apos;ll send a new link.</p>
      <ResendVerificationForm />
      <p className="text-sm text-muted-foreground">
        Already confirmed?{" "}
        <Link href="/login" className="font-medium text-accent underline underline-offset-4">
          Log in
        </Link>
      </p>
    </div>
  );
}
