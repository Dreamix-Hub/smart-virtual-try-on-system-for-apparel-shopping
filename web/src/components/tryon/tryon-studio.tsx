"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Download, RotateCcw, Shirt, Sparkles, Wallet } from "lucide-react";
import { useSession } from "@/components/auth/session-provider";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { downloadUrl, startTryOn, type GarmentCategory, type TryOn } from "@/lib/api/tryons";
import { PhotoError, preparePhoto } from "@/lib/photo";
import { CategoryPicker } from "./category-picker";
import { PhotoPicker, type Photo } from "./photo-picker";
import { TryOnDone, TryOnFailed, TryOnProgress, useTryOnPolling } from "./tryon-view";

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
      // The address becomes this try-on's own page: refresh, share with yourself or
      // come back later and it is still there.
      window.history.replaceState(null, "", `/dashboard/try-on/${tryon.id}`);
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

  // Poll the running try-on until it finishes.
  const running = phase.kind === "running" ? phase.tryon : null;
  useTryOnPolling(running, (tryon) => {
    if (tryon.status === "done" || tryon.status === "failed") {
      setPhase({ kind: tryon.status, tryon });
      refreshBalance();
    } else {
      setPhase((p) => (p.kind === "running" && p.tryon.id === tryon.id ? { ...p, tryon } : p));
    }
  });

  // When the view changes (progress, result), bring its top into view and move focus to
  // the result heading so screen readers announce it.
  React.useEffect(() => {
    if (phase.kind === "edit" || phase.kind === "sending") return;
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
    if (phase.kind === "done" || phase.kind === "failed") resultHeadingRef.current?.focus({ preventScroll: true });
  }, [phase.kind]);

  function backToForm() {
    window.history.replaceState(null, "", "/dashboard/try-on");
    setPhase({ kind: "edit" });
  }

  function tryAnotherGarment() {
    setPhoto("garment", null);
    setCategory(null);
    setShowMissing(false);
    backToForm();
  }

  function startOver() {
    setPhoto("person", null);
    setPhoto("garment", null);
    setCategory(null);
    setShowMissing(false);
    backToForm();
  }

  if (phase.kind === "running") {
    return (
      <div ref={topRef} className="scroll-mt-6">
        <TryOnProgress tryon={phase.tryon} startedAt={phase.startedAt} personSrc={photos.person?.url ?? null} />
      </div>
    );
  }
  if (phase.kind === "failed") {
    return (
      <div ref={topRef} className="scroll-mt-6">
        <TryOnFailed
          tryon={phase.tryon}
          headingRef={resultHeadingRef}
          actions={
            <>
              <Button
                variant="accent"
                onClick={() => submit()}
                disabled={balance < 1 || !photos.person || !photos.garment}
              >
                <RotateCcw aria-hidden="true" /> Try again with the same photos
              </Button>
              <Button variant="secondary" onClick={startOver}>
                Choose different photos
              </Button>
            </>
          }
        />
      </div>
    );
  }
  if (phase.kind === "done") {
    const { tryon } = phase;
    return (
      <div ref={topRef} className="scroll-mt-6">
        <TryOnDone
          tryon={tryon}
          personSrc={photos.person?.url ?? tryon.person_image_url}
          garmentSrc={photos.garment?.url ?? tryon.garment_image_url}
          headingRef={resultHeadingRef}
          actions={
            <>
              {tryon.result_url && (
                <Button asChild variant="primary">
                  <a href={downloadUrl(tryon.result_url)} download>
                    <Download aria-hidden="true" /> Download
                  </a>
                </Button>
              )}
              <Button variant="accent" onClick={tryAnotherGarment}>
                <Shirt aria-hidden="true" /> Try another garment
              </Button>
              <Button variant="ghost" onClick={startOver}>
                Start over <ArrowRight aria-hidden="true" />
              </Button>
            </>
          }
          footer={
            <p className="text-xs text-muted-foreground">
              {balance === 1 ? "1 credit left." : `${balance} credits left.`} This look is saved at its own link.
            </p>
          }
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
