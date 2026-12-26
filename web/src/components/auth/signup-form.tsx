"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { FREE_TRYONS } from "@/lib/pricing";
import { withNext } from "@/lib/safe-redirect";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, signup } from "@/lib/api/auth";
import { FormAlert } from "./form-alert";
import { CheckInbox } from "./check-inbox";
import { GoogleSignIn } from "./google-sign-in";
import { PasswordInput } from "./password-input";

type Errors = { email?: React.ReactNode; password?: string; form?: string };

export function SignupForm({ next, google = false }: { next: string; google?: boolean }) {
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Errors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const alertRef = React.useRef<HTMLDivElement>(null);
  const emailRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (errors.form) alertRef.current?.focus();
  }, [errors.form]);

  const loginHref = withNext("/login", next);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const fullName = String(data.get("full_name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");

    const found: Errors = {};
    if (!email) found.email = "Enter your email address.";
    else if (!emailRef.current?.validity.valid) found.email = "Enter an email address like name@example.com.";
    if (password.length < PASSWORD_MIN_LENGTH) found.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    else if (password.length > PASSWORD_MAX_LENGTH) found.password = `Use at most ${PASSWORD_MAX_LENGTH} characters.`;
    setErrors(found);
    if (found.email || found.password) {
      (form.elements.namedItem(found.email ? "email" : "password") as HTMLInputElement).focus();
      return;
    }

    setSubmitting(true);
    try {
      const user = await signup({
        email,
        password,
        full_name: fullName || undefined,
      });
      setSentTo(user.email);
    } catch (error) {
      setSubmitting(false);
      if (error instanceof ApiError && error.code === "EMAIL_ALREADY_REGISTERED") {
        setErrors({
          email: (
            <>
              An account with this email already exists.{" "}
              <Link href={loginHref} className="underline underline-offset-4">
                Log in instead
              </Link>
            </>
          ),
        });
        emailRef.current?.focus();
        return;
      }
      setErrors({
        form: error instanceof ApiError ? error.message : "Something went wrong. Please try again.",
      });
    }
  }

  if (sentTo) return <CheckInbox email={sentTo} onStartAgain={() => setSentTo(null)} />;

  return (
    <>
      <h1 className="font-display text-4xl text-foreground">Create your account</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Get {FREE_TRYONS} free try-ons. No card needed.</p>
      {google && <GoogleSignIn next={next} className="mb-6" />}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        {errors.form && <FormAlert ref={alertRef}>{errors.form}</FormAlert>}

        <Field>
          <Label optional>Name</Label>
          <Input name="full_name" autoComplete="name" maxLength={120} autoFocus />
        </Field>

        <Field error={errors.email ? "invalid" : undefined}>
          <Label>Email</Label>
          <Input ref={emailRef} name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} />
          <FieldError>{errors.email}</FieldError>
        </Field>

        <Field error={errors.password}>
          <Label>Password</Label>
          <PasswordInput name="password" autoComplete="new-password" maxLength={PASSWORD_MAX_LENGTH} />
          <FieldHint>At least {PASSWORD_MIN_LENGTH} characters. A short phrase is easy to remember.</FieldHint>
          <FieldError />
        </Field>

        <Button
          type="submit"
          variant="accent"
          size="lg"
          loading={submitting}
          loadingLabel="Creating account…"
          className="mt-1 w-full"
        >
          Create account
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          By creating an account you agree to our{" "}
          <Link href="/terms" className="underline underline-offset-4">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href={loginHref} className="font-medium text-accent underline underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    </>
  );
}
