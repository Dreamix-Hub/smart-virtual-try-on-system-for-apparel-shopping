"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, KeyRound, LogOut, Mail } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordInput } from "@/components/auth/password-input";
import { useSession } from "@/components/auth/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldHint, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  changePassword,
  forgotPassword,
  logoutEverywhere,
  updateProfile,
  type User,
} from "@/lib/api/auth";

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";

export function AccountSettings({ initialUser }: { initialUser: User }) {
  const session = useSession();
  const user = session.user ?? initialUser;
  return (
    <div className="flex flex-col gap-6">
      <ProfileSection user={user} />
      <PasswordSection user={user} />
      <SignInMethods user={user} />
      <SessionsSection />
    </div>
  );
}

function Section({
  title,
  description,
  children,
  footer,
  onSubmit,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const headingId = React.useId();
  const body = (
    <>
      <CardHeader>
        <CardTitle as="h2" id={headingId}>
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">{children}</CardContent>
      {footer && <CardFooter className="justify-end">{footer}</CardFooter>}
    </>
  );
  return (
    <Card>
      {onSubmit ? (
        <form noValidate onSubmit={onSubmit} aria-labelledby={headingId}>
          {body}
        </form>
      ) : (
        <section aria-labelledby={headingId}>{body}</section>
      )}
    </Card>
  );
}

function ProfileSection({ user }: { user: User }) {
  const { setUser } = useSession();
  const router = useRouter();
  const [name, setName] = React.useState(user.full_name ?? "");
  const [state, setState] = React.useState<{ saving?: boolean; error?: string; saved?: boolean }>({});
  const dirty = name.trim() !== (user.full_name ?? "");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ saving: true });
    try {
      const updated = await updateProfile({ full_name: name.trim() || null });
      setUser(updated);
      setName(updated.full_name ?? "");
      setState({ saved: true });
      router.refresh();
    } catch (error) {
      setState({ error: errorMessage(error) });
    }
  }

  return (
    <Section
      title="Profile"
      description="How SENEXA greets you."
      onSubmit={onSubmit}
      footer={
        <Button type="submit" variant="primary" size="sm" disabled={!dirty} loading={state.saving} loadingLabel="Saving…">
          Save changes
        </Button>
      }
    >
      {state.error && <FormAlert>{state.error}</FormAlert>}
      {state.saved && !dirty && <FormAlert tone="success">Saved.</FormAlert>}
      <Field>
        <Label optional>Name</Label>
        <Input
          name="full_name"
          autoComplete="name"
          maxLength={120}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setState({});
          }}
        />
      </Field>
      <Field>
        <Label>Email</Label>
        <div className="flex flex-wrap items-center gap-3">
          <Input value={user.email} readOnly aria-readonly="true" className="max-w-md flex-1 bg-muted" />
          {user.is_email_verified && (
            <Badge variant="success">
              <CircleCheck aria-hidden="true" /> Confirmed
            </Badge>
          )}
        </div>
        <FieldHint>Changing your email isn&apos;t possible yet.</FieldHint>
      </Field>
    </Section>
  );
}

function PasswordSection({ user }: { user: User }) {
  if (!user.has_password) return <AddPasswordSection email={user.email} />;
  return <ChangePasswordSection />;
}

function ChangePasswordSection() {
  const [errors, setErrors] = React.useState<{ current?: string; next?: string; form?: string }>({});
  const [saving, setSaving] = React.useState(false);
  const [done, setDone] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const current = String(data.get("current_password") ?? "");
    const next = String(data.get("new_password") ?? "");
    const found: typeof errors = {};
    if (!current) found.current = "Enter your current password.";
    if (next.length < PASSWORD_MIN_LENGTH) found.next = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    else if (next === current) found.next = "Choose a password different from your current one.";
    setErrors(found);
    setDone(false);
    if (found.current || found.next) {
      (form.elements.namedItem(found.current ? "current_password" : "new_password") as HTMLInputElement).focus();
      return;
    }
    setSaving(true);
    try {
      await changePassword({ current_password: current, new_password: next });
      form.reset();
      setDone(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === "WRONG_PASSWORD") {
        setErrors({ current: error.message });
        (form.elements.namedItem("current_password") as HTMLInputElement).focus();
      } else {
        setErrors({ form: errorMessage(error) });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section
      title="Password"
      description="Changing it signs you out on every other device."
      onSubmit={onSubmit}
      footer={
        <Button type="submit" variant="primary" size="sm" loading={saving} loadingLabel="Changing…">
          Change password
        </Button>
      }
    >
      {errors.form && <FormAlert>{errors.form}</FormAlert>}
      {done && <FormAlert tone="success">Password changed. Other devices have been signed out.</FormAlert>}
      <div className="grid gap-5 md:grid-cols-2">
        <Field error={errors.current}>
          <Label>Current password</Label>
          <PasswordInput name="current_password" autoComplete="current-password" />
          <FieldError />
        </Field>
        <Field error={errors.next}>
          <Label>New password</Label>
          <PasswordInput name="new_password" autoComplete="new-password" maxLength={PASSWORD_MAX_LENGTH} />
          <FieldHint>At least {PASSWORD_MIN_LENGTH} characters.</FieldHint>
          <FieldError />
        </Field>
      </div>
    </Section>
  );
}

/** Google-only accounts add a password through the reset email, which proves inbox ownership. */
function AddPasswordSection({ email }: { email: string }) {
  const [state, setState] = React.useState<{ sending?: boolean; sent?: boolean; error?: string }>({});

  async function onClick() {
    setState({ sending: true });
    try {
      await forgotPassword(email);
      setState({ sent: true });
    } catch (error) {
      setState({ error: errorMessage(error) });
    }
  }

  return (
    <Section
      title="Password"
      description="You sign in with Google. Add a password to also log in with your email."
      footer={
        <Button variant="secondary" size="sm" onClick={onClick} loading={state.sending} loadingLabel="Sending…" disabled={state.sent}>
          Email me a link
        </Button>
      }
    >
      {state.error && <FormAlert>{state.error}</FormAlert>}
      {state.sent ? (
        <FormAlert tone="success">We sent a link to {email}. Open it to choose a password.</FormAlert>
      ) : (
        <p className="text-sm text-muted-foreground">
          We&apos;ll email a link to <strong className="font-medium text-foreground">{email}</strong> where you can
          choose one.
        </p>
      )}
    </Section>
  );
}

function SignInMethods({ user }: { user: User }) {
  const methods = [
    {
      icon: Mail,
      name: "Email and password",
      on: user.has_password,
      detail: user.has_password ? user.email : "No password set",
    },
    {
      icon: KeyRound,
      name: "Google",
      on: user.google_linked,
      detail: user.google_linked ? "Linked" : `Log in with Google using ${user.email} to link it`,
    },
  ];
  return (
    <Section title="Sign-in methods" description="Ways you can log in to this account.">
      <ul className="divide-y divide-border rounded-lg border border-border">
        {methods.map((m) => (
          <li key={m.name} className="flex items-center gap-4 px-4 py-3">
            <m.icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">{m.name}</p>
              <p className="truncate text-sm text-muted-foreground">{m.detail}</p>
            </div>
            <Badge variant={m.on ? "success" : "neutral"}>{m.on ? "On" : "Off"}</Badge>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function SessionsSection() {
  const router = useRouter();
  const { setUser } = useSession();
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();

  async function onConfirm() {
    setBusy(true);
    try {
      await logoutEverywhere();
      setUser(null);
      router.replace("/login");
      router.refresh();
    } catch (err) {
      setBusy(false);
      setError(errorMessage(err));
    }
  }

  return (
    <Section
      title="Devices"
      description="Lost a phone or used a shared computer? Sign out of SENEXA everywhere."
      footer={
        confirming ? (
          <>
            <span className="mr-auto text-sm text-foreground">This signs you out here too. Continue?</span>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="accent" size="sm" onClick={onConfirm} loading={busy} loadingLabel="Logging out…">
              Log out everywhere
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}>
            <LogOut aria-hidden="true" /> Log out of all devices
          </Button>
        )
      }
    >
      {error ? (
        <FormAlert>{error}</FormAlert>
      ) : (
        <p className="text-sm text-muted-foreground">You&apos;ll need to log in again on each device afterwards.</p>
      )}
    </Section>
  );
}
