"use client";

import * as React from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** Google's "G" mark, in its official colours (as Google's sign-in branding guidelines require). */
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * "Continue with Google" plus an "or" divider. A plain link, not a fetch: the browser has to
 * go to Google and come back, and the backend sets the session cookie on the way back.
 */
export function GoogleSignIn({ next, className }: { next: string; className?: string }) {
  const [leaving, setLeaving] = React.useState(false);
  // Always pass next: the backend falls back to the home page, not the dashboard.
  const href = `/api/auth/google/start?next=${encodeURIComponent(next)}`;

  // Coming back with the browser's Back button restores this page from cache: reset the spinner.
  React.useEffect(() => {
    const reset = (event: PageTransitionEvent) => event.persisted && setLeaving(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <a
        href={href}
        onClick={() => setLeaving(true)}
        aria-busy={leaving || undefined}
        className={cn(
          "inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-border bg-white px-6",
          "text-[15px] font-medium text-[#1f1f1f] transition-colors hover:bg-[#f7f7f7]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          leaving && "pointer-events-none opacity-80",
        )}
      >
        {leaving ? <Spinner className="size-5" /> : <GoogleMark className="size-5" />}
        Continue with Google
      </a>
      <div className="flex items-center gap-4 text-sm text-muted-foreground" role="separator" aria-label="or">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
