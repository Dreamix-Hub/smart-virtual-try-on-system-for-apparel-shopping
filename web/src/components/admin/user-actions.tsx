"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adjustCredits, updateUser, type AdminUser } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

const MAX = 1000;

/**
 * Add or remove credits. The reason is shown to the account holder. Each attempt carries a
 * request id, so a double click or a retry after a lost answer applies the change once; a
 * new id is made only after a change goes through.
 */
export function AdjustCreditsForm({ user }: { user: AdminUser }) {
  const router = useRouter();
  const [direction, setDirection] = React.useState<"add" | "remove">("add");
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [requestId, setRequestId] = React.useState(() => crypto.randomUUID());
  const [errors, setErrors] = React.useState<{ amount?: string; reason?: string; form?: string }>({});
  const [done, setDone] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setDone(undefined);
    const n = Number(amount);
    const next: typeof errors = {};
    if (!Number.isInteger(n) || n < 1 || n > MAX) next.amount = `Enter a whole number from 1 to ${MAX}.`;
    else if (direction === "remove" && n > user.credit_balance)
      next.amount = `This account has ${user.credit_balance} credits, so you can remove at most ${user.credit_balance}.`;
    if (reason.trim().length < 3) next.reason = "Say why, in a few words. The account holder sees it.";
    setErrors(next);
    if (next.amount || next.reason) return;

    setBusy(true);
    try {
      const result = await adjustCredits(user.id, {
        amount: direction === "add" ? n : -n,
        reason: reason.trim(),
        request_id: requestId,
      });
      setDone(
        `${direction === "add" ? "Added" : "Removed"} ${n} ${n === 1 ? "credit" : "credits"}. The balance is now ${result.balance}.`,
      );
      setAmount("");
      setReason("");
      setRequestId(crypto.randomUUID());
      router.refresh();
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : "Couldn't change the credits. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {errors.form && <FormAlert>{errors.form}</FormAlert>}
      {done && <FormAlert tone="success">{done}</FormAlert>}
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-foreground">Change</legend>
        <div className="inline-flex rounded-full border border-border bg-muted p-0.5 text-sm">
          {(["add", "remove"] as const).map((d) => (
            <label
              key={d}
              className={cn(
                "flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 font-medium transition-colors duration-200",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                d === direction
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name="direction"
                value={d}
                checked={d === direction}
                onChange={() => setDirection(d)}
                className="sr-only"
              />
              {d === "add" ? (
                <Plus aria-hidden="true" className="size-4" />
              ) : (
                <Minus aria-hidden="true" className="size-4" />
              )}
              {d === "add" ? "Add credits" : "Remove credits"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field error={errors.amount}>
        <Label>Credits</Label>
        <Input
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
          placeholder="e.g. 5"
          className="max-w-40"
        />
        <FieldError />
      </Field>
      <Field error={errors.reason}>
        <Label>Reason</Label>
        <Input
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Sorry about Friday's outage"
        />
        <FieldHint>Shown to the account holder in their credit history.</FieldHint>
        <FieldError />
      </Field>
      <div>
        <Button type="submit" loading={busy}>
          {direction === "add" ? "Add credits" : "Remove credits"}
        </Button>
      </div>
    </form>
  );
}

/**
 * Disable or enable the account, and give or take admin access. Each asks to confirm first,
 * in place. Not offered on your own account (the backend refuses it too).
 */
export function AccountControls({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState<"active" | "role" | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  const triggerRefs = React.useRef<Record<"active" | "role", HTMLButtonElement | null>>({ active: null, role: null });
  const lastAsked = React.useRef<"active" | "role" | null>(null);

  // Focus the confirm button when asking, and go back to the button that asked when done.
  React.useEffect(() => {
    if (confirming) {
      lastAsked.current = confirming;
      confirmRef.current?.focus();
    } else if (lastAsked.current) {
      triggerRefs.current[lastAsked.current]?.focus();
      lastAsked.current = null;
    }
  }, [confirming]);

  if (isSelf) {
    return (
      <p className="text-sm text-muted-foreground">
        This is your own account. Another admin can disable it or change its role.
      </p>
    );
  }

  const makeAdmin = user.role !== "admin";
  const questions = {
    active: user.is_active
      ? {
          text: "Disable this account? It is signed out everywhere, can't sign in, and its API keys stop working until you enable it again.",
          button: "Disable account",
          change: { is_active: false },
        }
      : {
          text: "Enable this account again? It can sign in, and its API keys work again.",
          button: "Enable account",
          change: { is_active: true },
        },
    role: makeAdmin
      ? {
          text: "Make this account an admin? It can see every account and change credits.",
          button: "Make admin",
          change: { role: "admin" as const },
        }
      : { text: "Remove admin access from this account?", button: "Remove admin", change: { role: "user" as const } },
  };

  async function apply(kind: "active" | "role") {
    setBusy(true);
    setError(undefined);
    try {
      await updateUser(user.id, questions[kind].change);
      setConfirming(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <FormAlert>{error}</FormAlert>}
      {confirming ? (
        <div
          role="group"
          aria-label="Confirm"
          className="flex flex-col gap-3 rounded-lg border border-border-strong bg-muted/60 p-4"
        >
          <p className="text-sm text-foreground">{questions[confirming].text}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              ref={confirmRef}
              size="sm"
              variant={confirming === "active" && user.is_active ? "danger" : "primary"}
              loading={busy}
              onClick={() => apply(confirming)}
            >
              {questions[confirming].button}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            ref={(el) => {
              triggerRefs.current.active = el;
            }}
            size="sm"
            variant="secondary"
            onClick={() => setConfirming("active")}
          >
            {questions.active.button}
          </Button>
          <Button
            ref={(el) => {
              triggerRefs.current.role = el;
            }}
            size="sm"
            variant="secondary"
            onClick={() => setConfirming("role")}
          >
            {questions.role.button}
          </Button>
        </div>
      )}
    </div>
  );
}
