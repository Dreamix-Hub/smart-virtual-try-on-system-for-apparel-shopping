"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { deleteTryOn } from "@/lib/api/tryons";

/** "Delete" with an inline confirmation step, then back to History. */
export function DeleteTryOn({ tryonId }: { tryonId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  const startRef = React.useRef<HTMLButtonElement>(null);
  const mounted = React.useRef(false);

  // Keep keyboard focus on the step the user is in.
  React.useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    (confirming ? confirmRef : startRef).current?.focus();
  }, [confirming]);

  async function remove() {
    setDeleting(true);
    setError(undefined);
    try {
      await deleteTryOn(tryonId);
      router.push("/dashboard/history");
      router.refresh();
    } catch (err) {
      setDeleting(false);
      setError(err instanceof ApiError ? err.message : "Couldn't delete it. Please try again.");
    }
  }

  if (!confirming) {
    return (
      <Button ref={startRef} variant="ghost" className="text-danger" onClick={() => setConfirming(true)}>
        <Trash2 aria-hidden="true" /> Delete
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={`delete-${tryonId}`}
      className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger-soft/50 p-4"
    >
      <p id={`delete-${tryonId}`} className="text-sm text-foreground">
        Delete this try-on and its photos for good? This can&apos;t be undone, and the credit isn&apos;t returned.
      </p>
      {error && <FormAlert>{error}</FormAlert>}
      <div className="flex flex-wrap gap-2">
        <Button ref={confirmRef} size="sm" variant="danger" onClick={remove} loading={deleting} loadingLabel="Deleting">
          Delete for good
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setConfirming(false)} disabled={deleting}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
