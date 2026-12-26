"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { resendVerificationEmail } from "@/lib/api/auth";
import { FormAlert } from "./form-alert";

/** Ask for a new verification link by email (when the old one expired). */
export function ResendVerificationForm() {
  const [error, setError] = React.useState<{ email?: string; form?: string }>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string | null>(null);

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
      await resendVerificationEmail(email);
      setSentTo(email);
    } catch (err) {
      setError({ form: err instanceof ApiError ? err.message : "Something went wrong. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <FormAlert tone="success">
        If {sentTo} has an account waiting for confirmation, a new link is on its way. Check your inbox.
      </FormAlert>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex w-full flex-col gap-4">
      {error.form && <FormAlert>{error.form}</FormAlert>}
      <Field error={error.email}>
        <Label>Email</Label>
        <Input name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} />
        <FieldError />
      </Field>
      <Button type="submit" variant="accent" loading={submitting} loadingLabel="Sending…">
        Send a new link
      </Button>
    </form>
  );
}
