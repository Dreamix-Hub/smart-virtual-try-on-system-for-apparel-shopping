"use client";

import * as React from "react";
import { CircleAlert, ImagePlus, RefreshCw, X } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export type Photo = { blob: Blob; url: string };

/**
 * One photo slot: click, tap or drop a file. Shows the prepared photo exactly as it will
 * be sent (3:4, whole picture on white). The real file input stays in the tab order.
 */
export function PhotoPicker({
  id,
  label,
  labelHidden = false,
  hint,
  photo,
  busy,
  error,
  disabled,
  onFile,
  onClear,
}: {
  id: string;
  label: string;
  /** Keep the label for screen readers only (when a heading above already names it). */
  labelHidden?: boolean;
  hint: string;
  photo: Photo | null;
  busy: boolean;
  error?: string;
  disabled?: boolean;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  function pick(files: FileList | null) {
    const file = files?.[0];
    if (file) onFile(file);
    if (inputRef.current) inputRef.current.value = ""; // choosing the same file again still fires
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={labelHidden ? "sr-only" : "text-sm font-medium text-foreground"}>
          {label}
        </label>
        {photo && !disabled && (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${label.replace(/^\d+\.\s*/, "").toLowerCase()}`}
            className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X aria-hidden="true" className="size-4" />
            <span className="sr-only sm:not-sr-only">Remove</span>
          </button>
        )}
      </div>

      <div
        onDragOver={(event) => {
          if (disabled) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) pick(event.dataTransfer.files);
        }}
        className={cn(
          "group relative aspect-[3/4] overflow-hidden rounded-xl border bg-surface transition-[border-color,background-color] duration-200 ease-out-soft",
          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
          photo ? "border-border" : "border-dashed border-border-strong/70",
          dragging && "border-accent bg-accent-soft/40",
          error && "border-danger",
        )}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          disabled={disabled || busy}
          aria-describedby={error ? `${errorId} ${hintId}` : hintId}
          aria-invalid={error ? true : undefined}
          onChange={(event) => pick(event.target.files)}
          className="absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />

        {photo ? (
          <>
            {/* A local blob: URL, so next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={`Preview of ${label.replace(/^\d+\.\s*/, "").toLowerCase()}`}
              className="size-full object-contain"
            />
            {!disabled && (
              <span className="pointer-events-none absolute inset-x-3 bottom-3 inline-flex items-center justify-center gap-2 rounded-full bg-primary/85 px-4 py-2 text-sm font-medium text-primary-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100">
                <RefreshCw aria-hidden="true" className="size-4" /> Choose another photo
              </span>
            )}
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center sm:gap-3 sm:p-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-foreground sm:size-12">
              <ImagePlus aria-hidden="true" className="size-5" />
            </span>
            <span className="text-sm font-medium text-foreground">
              <span className="text-accent underline underline-offset-4">Choose a photo</span>
              <span className="hidden sm:inline"> or drop it here</span>
            </span>
            <span className="text-xs text-muted-foreground">JPEG, PNG or WebP</span>
          </div>
        )}

        {busy && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-surface/80 text-sm text-foreground">
            <Spinner />
            Preparing photo…
          </div>
        )}
      </div>

      <p id={hintId} className="text-xs text-muted-foreground">
        {hint}
      </p>
      {error && (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
    </div>
  );
}
