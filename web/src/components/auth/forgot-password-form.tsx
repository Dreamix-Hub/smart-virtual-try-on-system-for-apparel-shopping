"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { forgotPassword } from "@/lib/api/auth";
import { FormAlert } from "./form-alert";

export function ForgotPasswordForm() {
  const [error, setError] = React.useState<{ email?: string; form?: string }>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const alertRef = React.useRef<HTMLDivElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  React.useEffect(() => {
    if (error.form) alertRef.current?.focus();
  }, [error.form]);
  React.useEffect(() => {
    if (sentTo) headingRef.current?.focus();
  }, [sentTo]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const email = input.value.trim();
    if (!email || !input.validity.valid) {
      setError({ email: email ? "Enter an email address like name@example.com." : "Enter your email address." });
      input.focus();
      return;
    }
    setError({});
    setSubmitting(true);
    try {
      await forgotPassword(email);
      setSentTo(email);
    } catch (err) {
      setError({ form: err instanceof ApiError ? err.message : "Something went wrong. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <div className="flex flex-col items-start gap-4">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <MailCheck aria-hidden="true" className="size-6" />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl text-foreground outline-none">
          Check your inbox
        </h1>
        <p className="text-muted-foreground">
          If there&apos;s a SENEXA account for <strong className="font-medium text-foreground">{sentTo}</strong>,
          we&apos;ve sent a link to reset your password. It works for 60 minutes.
        </p>
        <p className="text-sm text-muted-foreground">Nothing there? Check your spam folder, or try again in a minute.</p>
        <Button asChild variant="secondary" className="mt-2">
          <Link href="/login">
            <ArrowLeft aria-hidden="true" /> Back to log in
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <h1 className="font-display text-4xl text-foreground">Forgot your password?</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        {error.form && <FormAlert ref={alertRef}>{error.form}</FormAlert>}
        <Field error={error.email}>
          <Label>Email</Label>
          <Input name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} autoFocus />
          <FieldError />
        </Field>
        <Button type="submit" variant="accent" size="lg" loading={submitting} loadingLabel="Sending…" className="mt-1 w-full">
          Send reset link
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-accent underline underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    </>
  );
}
