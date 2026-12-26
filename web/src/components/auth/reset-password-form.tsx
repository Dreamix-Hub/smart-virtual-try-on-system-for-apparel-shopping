"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint, Label } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, resetPassword } from "@/lib/api/auth";
import { FormAlert } from "./form-alert";
import { PasswordInput } from "./password-input";
import { useSession } from "./session-provider";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const { setUser } = useSession();
  const [error, setError] = React.useState<{ password?: string; form?: React.ReactNode }>(
    token ? {} : { form: "This link is missing its code." },
  );
  const [submitting, setSubmitting] = React.useState(false);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (error.form && token) alertRef.current?.focus();
  }, [error.form, token]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("password") as HTMLInputElement;
    const password = input.value;
    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
      setError({
        password:
          password.length < PASSWORD_MIN_LENGTH
            ? `Use at least ${PASSWORD_MIN_LENGTH} characters.`
            : `Use at most ${PASSWORD_MAX_LENGTH} characters.`,
      });
      input.focus();
      return;
    }
    setError({});
    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setUser(null); // every session was signed out
      router.replace("/login?reset=1");
    } catch (err) {
      setSubmitting(false);
      const invalid = err instanceof ApiError && err.code === "INVALID_TOKEN";
      setError({
        form: invalid ? (
          <>
            This link is invalid or has expired. <Link href="/forgot-password">Request a new one</Link>.
          </>
        ) : err instanceof ApiError ? (
          err.message
        ) : (
          "Something went wrong. Please try again."
        ),
      });
    }
  }

  return (
    <>
      <h1 className="font-display text-4xl text-foreground">Choose a new password</h1>
      <p className="mb-8 mt-2 text-muted-foreground">You&apos;ll be signed out on other devices.</p>
      {!token ? (
        <FormAlert>
          This link is missing its code. <Link href="/forgot-password">Request a new one</Link>.
        </FormAlert>
      ) : (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
          {error.form && <FormAlert ref={alertRef}>{error.form}</FormAlert>}
          <Field error={error.password}>
            <Label>New password</Label>
            <PasswordInput name="password" autoComplete="new-password" maxLength={PASSWORD_MAX_LENGTH} autoFocus />
            <FieldHint>At least {PASSWORD_MIN_LENGTH} characters. A short phrase is easy to remember.</FieldHint>
            <FieldError />
          </Field>
          <Button type="submit" variant="accent" size="lg" loading={submitting} loadingLabel="Saving…" className="mt-1 w-full">
            Save new password
          </Button>
        </form>
      )}
    </>
  );
}
