"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Download, RotateCcw, Shirt, Sparkles, Wallet } from "lucide-react";
import { useSession } from "@/components/auth/session-provider";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { getSession } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { downloadUrl, getTryOn, startTryOn, type GarmentCategory, type TryOn } from "@/lib/api/tryons";
import { PhotoError, preparePhoto } from "@/lib/photo";
import { cn } from "@/lib/utils";
import { CategoryPicker, categoryName } from "./category-picker";
import { PhotoPicker, type Photo } from "./photo-picker";

const POLL_MS = 2500;

type Slot = "person" | "garment";
type Phase =
  | { kind: "edit" }
  | { kind: "sending" }
  | { kind: "running"; tryon: TryOn; startedAt: number }
  | { kind: "done"; tryon: TryOn }
  | { kind: "failed"; tryon: TryOn };

/** The whole try-on flow on one page: choose photos, wait, see the result. */
export function TryOnStudio() {
  const session = useSession();
  const balance = session.user?.credit_balance ?? 0;

  const [photos, setPhotos] = React.useState<Record<Slot, Photo | null>>({ person: null, garment: null });
  const [preparing, setPreparing] = React.useState<Record<Slot, boolean>>({ person: false, garment: false });
  const [photoErrors, setPhotoErrors] = React.useState<Partial<Record<Slot, string>>>({});
  const [category, setCategory] = React.useState<GarmentCategory | null>(null);
  const [phase, setPhase] = React.useState<Phase>({ kind: "edit" });
  const [formError, setFormError] = React.useState<React.ReactNode>();
  const [showMissing, setShowMissing] = React.useState(false);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const resultHeadingRef = React.useRef<HTMLHeadingElement>(null);
  const topRef = React.useRef<HTMLDivElement>(null);

  const { setUser } = session;
  const refreshBalance = React.useCallback(() => {
    getSession()
      .then((user) => user && setUser(user))
      .catch(() => undefined);
  }, [setUser]);

  // Free the in-memory previews when they are replaced and when the page closes.
  const photosRef = React.useRef(photos);
  photosRef.current = photos;
  React.useEffect(() => () => Object.values(photosRef.current).forEach((p) => p && URL.revokeObjectURL(p.url)), []);

  function setPhoto(slot: Slot, photo: Photo | null) {
    setPhotos((current) => {
      const old = current[slot];
      if (old) URL.revokeObjectURL(old.url);
      return { ...current, [slot]: photo };
    });
  }

  async function handleFile(slot: Slot, file: File) {
    setPhotoErrors((e) => ({ ...e, [slot]: undefined }));
    setPreparing((p) => ({ ...p, [slot]: true }));
    try {
      const blob = await preparePhoto(file);
      setPhoto(slot, { blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      const message = err instanceof PhotoError ? err.message : "We couldn't open that photo. Try another one.";
      setPhotoErrors((e) => ({ ...e, [slot]: message }));
    } finally {
      setPreparing((p) => ({ ...p, [slot]: false }));
    }
  }

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    setFormError(undefined);
    if (!photos.person || !photos.garment || !category) {
      setShowMissing(true);
      return;
    }
    setPhase({ kind: "sending" });
    try {
      const tryon = await startTryOn({ person: photos.person.blob, garment: photos.garment.blob, category });
      setPhase({ kind: "running", tryon, startedAt: Date.now() });
      refreshBalance();
    } catch (err) {
      setPhase({ kind: "edit" });
      if (err instanceof ApiError && err.code === "INSUFFICIENT_CREDITS") {
        setFormError(
          <>
            You&apos;re out of credits. <Link href="/dashboard/credits">See your credits</Link>
          </>,
        );
        refreshBalance();
      } else {
        setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      }
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  // Poll the running try-on until it finishes. Network blips just wait for the next tick.
  const runningId = phase.kind === "running" ? phase.tryon.id : null;
  React.useEffect(() => {
    if (!runningId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const tryon = await getTryOn(runningId!);
        if (cancelled) return;
        if (tryon.status === "done" || tryon.status === "failed") {
          setPhase({ kind: tryon.status, tryon });
          refreshBalance();
          return;
        }
        setPhase((p) => (p.kind === "running" && p.tryon.id === tryon.id ? { ...p, tryon } : p));
      } catch {
        // try again on the next tick
      }
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    }
    timer = setTimeout(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [runningId, refreshBalance]);

  // When the view changes (progress, result), bring its top into view and move focus to
  // the result heading so screen readers announce it.
  React.useEffect(() => {
    if (phase.kind === "edit" || phase.kind === "sending") return;
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
    if (phase.kind === "done" || phase.kind === "failed") resultHeadingRef.current?.focus({ preventScroll: true });
  }, [phase.kind]);

  function tryAnotherGarment() {
    setPhoto("garment", null);
    setCategory(null);
    setShowMissing(false);
    setPhase({ kind: "edit" });
  }

  function startOver() {
    setPhoto("person", null);
    setPhoto("garment", null);
    setCategory(null);
    setShowMissing(false);
    setPhase({ kind: "edit" });
  }

  if (phase.kind === "running") {
    return (
      <div ref={topRef} className="scroll-mt-6">
        <Progress tryon={phase.tryon} startedAt={phase.startedAt} person={photos.person} />
      </div>
    );
  }
  if (phase.kind === "done" || phase.kind === "failed") {
    return (
      <div ref={topRef} className="scroll-mt-6">
        <Outcome
          tryon={phase.tryon}
          photos={photos}
          headingRef={resultHeadingRef}
          onRetry={() => submit()}
          onTryAnother={tryAnotherGarment}
          onStartOver={startOver}
          balance={balance}
        />
      </div>
    );
  }

  const sending = phase.kind === "sending";
  const outOfCredits = session.status === "authenticated" && balance < 1;
  const missing = {
    person: showMissing && !photos.person ? "Add a photo of yourself." : undefined,
    garment: showMissing && !photos.garment ? "Add a photo of the garment." : undefined,
    category: showMissing && !category,
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-8">
      {outOfCredits && (
        <Card className="flex flex-col gap-4 border-accent/30 bg-accent-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-3 text-sm text-foreground">
            <Wallet aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
            You&apos;ve used all your credits. Each try-on needs one credit.
          </p>
          <Button asChild variant="secondary" size="sm">
            <Link href="/dashboard/credits">See your credits</Link>
          </Button>
        </Card>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <div className="grid max-w-2xl grid-cols-2 gap-4 sm:gap-6 xl:max-w-none">
          <PhotoPicker
            id="person-photo"
            label="1. Your photo"
            hint="Stand facing the camera in good light, waist up or full length, with nothing covering your body."
            photo={photos.person}
            busy={preparing.person}
            error={photoErrors.person ?? missing.person}
            disabled={sending}
            onFile={(file) => handleFile("person", file)}
            onClear={() => setPhoto("person", null)}
          />
          <PhotoPicker
            id="garment-photo"
            label="2. The garment"
            hint="A product photo or the garment laid flat or on a hanger, fully in view, on a plain background."
            photo={photos.garment}
            busy={preparing.garment}
            error={photoErrors.garment ?? missing.garment}
            disabled={sending}
            onFile={(file) => handleFile("garment", file)}
            onClear={() => setPhoto("garment", null)}
          />
        </div>

        <div className="flex max-w-2xl flex-col gap-6 xl:sticky xl:top-8">
          <div>
            <CategoryPicker value={category} onChange={setCategory} disabled={sending} />
            {missing.category && <p className="mt-2 text-sm text-danger">Choose what kind of garment it is.</p>}
          </div>

          {formError && <FormAlert ref={errorRef}>{formError}</FormAlert>}

          <div className="flex flex-col gap-4 border-t border-border pt-6">
            <Button
              type="submit"
              variant="accent"
              size="lg"
              className="w-full"
              loading={sending}
              loadingLabel="Starting your try-on"
              disabled={outOfCredits || preparing.person || preparing.garment}
            >
              <Sparkles aria-hidden="true" /> Try it on
            </Button>
            <p className="text-sm text-muted-foreground">
              Uses 1 credit. You have <span className="font-semibold tabular-nums text-foreground">{balance}</span>. If
              it fails, the credit comes back.
            </p>
          </div>
        </div>
      </div>
    </form>
  );
}

const steps = [
  { key: "received", label: "Photos received" },
  { key: "pending", label: "Preparing your photos" },
  { key: "processing", label: "Dressing you in the garment" },
] as const;

function Progress({ tryon, startedAt, person }: { tryon: TryOn; startedAt: number; person: Photo | null }) {
  const [seconds, setSeconds] = React.useState(0);
  React.useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  const current = tryon.status === "processing" ? 2 : 1;

  return (
    <Card className="grid gap-8 p-6 sm:p-8 md:grid-cols-[minmax(0,18rem)_1fr] md:items-center">
      <div className="relative mx-auto aspect-[3/4] w-full max-w-72 overflow-hidden rounded-xl border border-border bg-muted">
        {person && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.url} alt="" className="size-full object-contain opacity-70" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-transparent via-accent-soft/80 to-transparent motion-safe:animate-scan"
        />
      </div>

      <div>
        <h2 className="font-display text-2xl text-foreground sm:text-3xl">Creating your try-on</h2>
        <p className="mt-2 text-muted-foreground">
          Your {categoryName(tryon.category).toLowerCase()} is on its way. This usually takes under a minute.
        </p>
        <ol className="mt-6 flex flex-col gap-4" aria-live="polite">
          {steps.map((step, index) => {
            const done = index < current;
            const active = index === current;
            return (
              <li key={step.key} className="flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border",
                    done && "border-success bg-success-soft text-success",
                    active && "border-accent text-accent",
                    !done && !active && "border-border text-muted-foreground",
                  )}
                >
                  {done ? <Check aria-hidden="true" className="size-4" /> : active ? <Spinner /> : index + 1}
                </span>
                <span
                  className={cn(done || active ? "text-foreground" : "text-muted-foreground", active && "font-medium")}
                >
                  {step.label}
                  {done && <span className="sr-only"> (done)</span>}
                  {active && <span className="sr-only"> (in progress)</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="mt-6 text-xs tabular-nums text-muted-foreground" aria-hidden="true">
          {seconds}s
        </p>
      </div>
    </Card>
  );
}

function Outcome({
  tryon,
  photos,
  headingRef,
  balance,
  onRetry,
  onTryAnother,
  onStartOver,
}: {
  tryon: TryOn;
  photos: Record<Slot, Photo | null>;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  balance: number;
  onRetry: () => void;
  onTryAnother: () => void;
  onStartOver: () => void;
}) {
  const name = categoryName(tryon.category).toLowerCase();

  if (tryon.status === "failed") {
    return (
      <Card className="flex flex-col gap-6 p-6 sm:p-8">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl text-foreground outline-none sm:text-3xl">
            That didn&apos;t work
          </h2>
          <div className="mt-4">
            <FormAlert>
              {tryon.error_message ?? "We couldn't create this try-on. Your credit has been refunded."}
            </FormAlert>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button variant="accent" onClick={onRetry} disabled={balance < 1 || !photos.person || !photos.garment}>
            <RotateCcw aria-hidden="true" /> Try again with the same photos
          </Button>
          <Button variant="secondary" onClick={onStartOver}>
            Choose different photos
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card className="overflow-hidden">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-xl bg-muted">
          {tryon.result_url && (
            // The result is a full-size Cloudinary image; show it as is.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tryon.result_url} alt={`You wearing the ${name}`} className="size-full object-contain" />
          )}
        </div>
      </Card>

      <div className="flex flex-col gap-6">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl text-foreground outline-none sm:text-3xl">
            Here&apos;s your look
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            The {name}, on you. Remember, this is a preview: real fabric drapes a little differently.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {(["person", "garment"] as const).map((slot) => {
            const src = photos[slot]?.url ?? (slot === "person" ? tryon.person_image_url : tryon.garment_image_url);
            return (
              <figure key={slot} className="flex flex-col gap-1.5">
                <div className="aspect-[3/4] overflow-hidden rounded-lg border border-border bg-surface">
                  {src && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" className="size-full object-contain" />
                  )}
                </div>
                <figcaption className="text-xs text-muted-foreground">
                  {slot === "person" ? "Your photo" : "The garment"}
                </figcaption>
              </figure>
            );
          })}
        </div>

        <div className="flex flex-col gap-3">
          {tryon.result_url && (
            <Button asChild variant="primary">
              <a href={downloadUrl(tryon.result_url)} download>
                <Download aria-hidden="true" /> Download
              </a>
            </Button>
          )}
          <Button variant="accent" onClick={onTryAnother}>
            <Shirt aria-hidden="true" /> Try another garment
          </Button>
          <Button variant="ghost" onClick={onStartOver}>
            Start over <ArrowRight aria-hidden="true" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{balance === 1 ? "1 credit left." : `${balance} credits left.`}</p>
      </div>
    </div>
  );
}
