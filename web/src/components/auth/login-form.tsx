"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { login } from "@/lib/api/auth";
import { withNext } from "@/lib/safe-redirect";
import { FormAlert } from "./form-alert";
import { GoogleSignIn } from "./google-sign-in";
import { PasswordInput } from "./password-input";
import { ResendVerificationButton } from "./resend-verification-button";
import { useSession } from "./session-provider";

type Errors = {
  email?: string;
  password?: string;
  form?: string;
  unverifiedEmail?: string;
};

export function LoginForm({
  next,
  notice,
  initialError,
  google = false,
}: {
  next: string;
  notice?: string;
  /** An error to show on arrival, e.g. after a failed Google sign-in. */
  initialError?: string;
  google?: boolean;
}) {
  const router = useRouter();
  const { setUser } = useSession();
  const [errors, setErrors] = React.useState<Errors>(initialError ? { form: initialError } : {});
  const [submitting, setSubmitting] = React.useState(false);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (errors.form) alertRef.current?.focus();
  }, [errors.form]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");

    const found: Errors = {};
    if (!email) found.email = "Enter your email address.";
    else if (!(form.elements.namedItem("email") as HTMLInputElement).validity.valid)
      found.email = "Enter an email address like name@example.com.";
    if (!password) found.password = "Enter your password.";
    setErrors(found);
    if (found.email || found.password) {
      (form.elements.namedItem(found.email ? "email" : "password") as HTMLInputElement).focus();
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({ email, password });
      setUser(user);
      router.replace(next);
      router.refresh();
    } catch (error) {
      setSubmitting(false);
      setErrors({
        form: error instanceof ApiError ? error.message : "Something went wrong. Please try again.",
        unverifiedEmail: error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED" ? email : undefined,
      });
    }
  }

  return (
    <>
      {google && <GoogleSignIn next={next} className="mb-6" />}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        {errors.form ? (
          <FormAlert ref={alertRef}>
            {errors.form}
            {errors.unverifiedEmail && <ResendVerificationButton email={errors.unverifiedEmail} className="mt-3" />}
          </FormAlert>
        ) : (
          notice && <FormAlert tone="success">{notice}</FormAlert>
        )}

        <Field error={errors.email}>
          <Label>Email</Label>
          <Input name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} autoFocus />
          <FieldError />
        </Field>

        <Field error={errors.password}>
          <div className="flex items-baseline justify-between gap-4">
            <Label>Password</Label>
            <Link
              href="/forgot-password"
              className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput name="password" autoComplete="current-password" />
          <FieldError />
        </Field>

        <Button
          type="submit"
          variant="accent"
          size="lg"
          loading={submitting}
          loadingLabel="Logging in…"
          className="mt-1 w-full"
        >
          Log in
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          New to SENEXA?{" "}
          <Link
            href={withNext("/signup", next)}
            className="font-medium text-accent underline underline-offset-4"
          >
            Create a free account
          </Link>
        </p>
      </form>
    </>
  );
}
