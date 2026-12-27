"use client";

import * as React from "react";
import { Check, Copy, KeyRound, Pencil, Plus, TriangleAlert } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, Label } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import {
  API_KEY_NAME_MAX,
  MAX_ACTIVE_KEYS,
  createApiKey,
  renameApiKey,
  revokeApiKey,
  type ApiKey,
  type ApiKeyCreated,
} from "@/lib/api/keys";

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";

const dateFormat = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** "Used just now", "Used 5 min ago", or a date: when a key was last used. */
function lastUsed(iso: string | null) {
  if (!iso) return "Never used";
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return "Used just now";
  if (minutes < 60) return `Used ${minutes} min ago`;
  return `Used ${dateTimeFormat.format(new Date(iso))}`;
}

export function ApiKeysManager({ initialKeys }: { initialKeys: ApiKey[] }) {
  const [keys, setKeys] = React.useState(initialKeys);
  const [created, setCreated] = React.useState<ApiKeyCreated | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const [focusName, setFocusName] = React.useState(0);

  return (
    <div className="flex flex-col gap-6">
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {created ? (
        <NewKey created={created} onDone={() => setCreated(null)} />
      ) : (
        <CreateKey
          focusToken={focusName}
          atLimit={keys.length >= MAX_ACTIVE_KEYS}
          onCreated={(key) => {
            setKeys((current) => [key, ...current]);
            setCreated(key);
          }}
        />
      )}

      <Card>
        <section aria-labelledby="your-keys">
          <CardHeader>
            <CardTitle as="h2" id="your-keys">
              Your keys
            </CardTitle>
            <CardDescription>
              {keys.length === 0
                ? "You have no active keys."
                : `${keys.length} active ${keys.length === 1 ? "key" : "keys"} · up to ${MAX_ACTIVE_KEYS} at a time. Revoked keys don't count. Every key spends your account's credits.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {keys.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <KeyRound aria-hidden="true" />
                </span>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Create a key above to call the SENEXA API from your store or app.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {keys.map((key) => (
                  <KeyRow
                    key={key.id}
                    apiKey={key}
                    isNew={key.id === created?.id}
                    onRenamed={(updated) =>
                      setKeys((current) => current.map((k) => (k.id === updated.id ? updated : k)))
                    }
                    onRevoked={() => {
                      setKeys((current) => current.filter((k) => k.id !== key.id));
                      if (created?.id === key.id) setCreated(null);
                      setAnnouncement(`Key "${key.name}" revoked.`);
                      // The row is gone: put keyboard focus on the name field instead.
                      setFocusName((n) => n + 1);
                    }}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </section>
      </Card>

      <QuickStart />
    </div>
  );
}

function CreateKey({
  atLimit,
  focusToken,
  onCreated,
}: {
  atLimit: boolean;
  /** Focus the name field whenever this changes (after a key is revoked). */
  focusToken: number;
  onCreated: (key: ApiKeyCreated) => void;
}) {
  const [name, setName] = React.useState("");
  const nameRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (focusToken > 0) nameRef.current?.focus();
  }, [focusToken]);
  const [state, setState] = React.useState<{ saving?: boolean; error?: string; nameError?: string }>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setState({ nameError: "Give the key a name, like the store or app that will use it." });
      return;
    }
    setState({ saving: true });
    try {
      onCreated(await createApiKey(name.trim()));
    } catch (error) {
      setState({ error: errorMessage(error) });
    }
  }

  return (
    <Card>
      <form noValidate onSubmit={onSubmit} aria-labelledby="create-key">
        <CardHeader>
          <CardTitle as="h2" id="create-key">
            Create a key
          </CardTitle>
          <CardDescription>
            Name it after the store or app that will use it, so you know which one to revoke later.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {state.error && <FormAlert>{state.error}</FormAlert>}
          {atLimit ? (
            <FormAlert>
              You have {MAX_ACTIVE_KEYS} keys, the most allowed. Revoke one you no longer use to create another.
            </FormAlert>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <Field error={state.nameError} className="flex-1">
                <Label className="sr-only">Key name</Label>
                <Input
                  ref={nameRef}
                  name="name"
                  placeholder="e.g. Daraz store"
                  maxLength={API_KEY_NAME_MAX}
                  autoComplete="off"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setState({});
                  }}
                />
                <FieldError />
              </Field>
              <Button type="submit" variant="accent" loading={state.saving} loadingLabel="Creating key">
                <Plus aria-hidden="true" /> Create key
              </Button>
            </div>
          )}
        </CardContent>
      </form>
    </Card>
  );
}

/** Shown once, right after creating a key: the only time the full key is visible. */
function NewKey({ created, onDone }: { created: ApiKeyCreated; onDone: () => void }) {
  const [copied, setCopied] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const keyRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => headingRef.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(created.key);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // No clipboard access (old browser, or permission denied): select the key instead.
      setCopyFailed(true);
      keyRef.current?.focus();
    }
  }

  return (
    <Card className="border-accent/40">
      <section aria-labelledby="new-key">
        <CardHeader>
          <h2 id="new-key" ref={headingRef} tabIndex={-1} className="font-display text-xl text-foreground outline-none">
            Your new key: {created.name}
          </h2>
          <CardDescription>Copy it now and keep it somewhere safe, like your server&apos;s settings.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-foreground">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            <p>
              You won&apos;t see this key again. If you lose it, revoke it and create a new one. Never put it in a
              website&apos;s code or a mobile app, where anyone could find it.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <label htmlFor="new-key-value" className="sr-only">
              API key
            </label>
            <input
              id="new-key-value"
              ref={keyRef}
              readOnly
              value={created.key}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-border bg-muted px-3 py-2.5 font-mono text-sm text-foreground"
            />
            <Button variant="primary" onClick={copy}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? "Copied" : "Copy key"}
            </Button>
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
            {copyFailed
              ? "Couldn't copy automatically. The key is selected: press Ctrl+C (⌘C on a Mac) to copy it."
              : ""}
          </p>
          <div>
            <Button variant="secondary" size="sm" onClick={onDone}>
              I&apos;ve saved it
            </Button>
          </div>
        </CardContent>
      </section>
    </Card>
  );
}

function KeyRow({
  apiKey,
  isNew,
  onRenamed,
  onRevoked,
}: {
  apiKey: ApiKey;
  isNew: boolean;
  onRenamed: (key: ApiKey) => void;
  onRevoked: () => void;
}) {
  const [mode, setMode] = React.useState<"view" | "rename" | "revoke">("view");
  const [name, setName] = React.useState(apiKey.name);
  const [state, setState] = React.useState<{ busy?: boolean; error?: string }>({});
  const renameRef = React.useRef<HTMLInputElement>(null);
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  const renameButtonRef = React.useRef<HTMLButtonElement>(null);
  const revokeButtonRef = React.useRef<HTMLButtonElement>(null);
  const lastMode = React.useRef(mode);

  // Keep keyboard focus where the user is working.
  React.useEffect(() => {
    if (mode === "rename") renameRef.current?.select();
    if (mode === "revoke") confirmRef.current?.focus();
    if (mode === "view" && lastMode.current === "rename") renameButtonRef.current?.focus();
    if (mode === "view" && lastMode.current === "revoke") revokeButtonRef.current?.focus();
    lastMode.current = mode;
  }, [mode]);

  function cancel() {
    setMode("view");
    setName(apiKey.name);
    setState({});
  }

  async function saveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setState({ error: "Give the key a name." });
      return;
    }
    setState({ busy: true });
    try {
      onRenamed(await renameApiKey(apiKey.id, name.trim()));
      setState({});
      setMode("view");
    } catch (error) {
      setState({ error: errorMessage(error) });
    }
  }

  async function revoke() {
    setState({ busy: true });
    try {
      await revokeApiKey(apiKey.id);
      onRevoked();
    } catch (error) {
      setState({ error: errorMessage(error) });
    }
  }

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      {mode === "rename" ? (
        <form onSubmit={saveName} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <Field error={state.error} className="flex-1">
            <Label className="sr-only">New name for {apiKey.name}</Label>
            <Input
              ref={renameRef}
              value={name}
              maxLength={API_KEY_NAME_MAX}
              autoComplete="off"
              onChange={(e) => {
                setName(e.target.value);
                setState({});
              }}
              onKeyDown={(e) => e.key === "Escape" && cancel()}
            />
            <FieldError />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="primary" loading={state.busy} loadingLabel="Saving">
              Save
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={cancel} disabled={state.busy}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
              <span className="break-words">{apiKey.name}</span>
              {isNew && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">New</span>}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <code className="font-mono text-foreground">{apiKey.start}…</code>
              <span>Created {dateFormat.format(new Date(apiKey.created_at))}</span>
              <span>{lastUsed(apiKey.last_used_at)}</span>
            </p>
          </div>
          {mode === "view" && (
            <div className="-ml-3 flex shrink-0 gap-1 sm:ml-0">
              <Button ref={renameButtonRef} variant="ghost" size="sm" onClick={() => setMode("rename")}>
                <Pencil aria-hidden="true" /> Rename<span className="sr-only"> {apiKey.name}</span>
              </Button>
              <Button
                ref={revokeButtonRef}
                variant="ghost"
                size="sm"
                className="text-danger"
                onClick={() => setMode("revoke")}
              >
                Revoke<span className="sr-only"> {apiKey.name}</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {mode === "revoke" && (
        <div
          role="group"
          aria-labelledby={`revoke-${apiKey.id}`}
          className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger-soft/50 p-4"
        >
          <p id={`revoke-${apiKey.id}`} className="text-sm text-foreground">
            Revoke &ldquo;{apiKey.name}&rdquo;? Anything using it stops working straight away. This can&apos;t be
            undone.
          </p>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <div className="flex flex-wrap gap-2">
            <Button
              ref={confirmRef}
              size="sm"
              variant="danger"
              onClick={revoke}
              loading={state.busy}
              loadingLabel="Revoking"
            >
              Revoke key
            </Button>
            <Button size="sm" variant="secondary" onClick={cancel} disabled={state.busy}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function QuickStart() {
  const [origin, setOrigin] = React.useState("https://your-senexa-address");
  React.useEffect(() => setOrigin(window.location.origin), []);

  return (
    <Card>
      <section aria-labelledby="quick-start">
        <CardHeader>
          <CardTitle as="h2" id="quick-start">
            Check your key
          </CardTitle>
          <CardDescription>
            Call the API from your server with the key in the Authorization header. This call shows the credits your key
            can spend. To start a try-on, POST a photo to /api/v1/tryons. Full docs come next.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <pre className="overflow-x-auto rounded-lg bg-primary p-4 font-mono text-sm leading-relaxed text-primary-foreground">
            <code>{`curl ${origin}/api/v1/account \\\n  -H "Authorization: Bearer YOUR_API_KEY"`}</code>
          </pre>
          <p className="text-sm text-muted-foreground">
            Answer:{" "}
            <code className="break-all font-mono text-foreground">
              {`{"status": true, "data": {"credit_balance": 3, "key_name": "Daraz store"}}`}
            </code>
          </p>
        </CardContent>
      </section>
    </Card>
  );
}
