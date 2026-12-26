import { Container } from "@/components/ui/container";

/**
 * Layout for legal documents. `draft` shows a visible notice: the current
 * texts are plain-language drafts and need review by a lawyer before launch.
 */
export function LegalPage({
  title,
  updated,
  draft = true,
  children,
}: {
  title: string;
  updated: string;
  draft?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Container size="narrow" className="py-16 sm:py-20">
      <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-accent">
        <span aria-hidden="true" className="h-px w-8 bg-ornament" />
        Legal
      </p>
      <h1 className="mt-4 font-display text-4xl text-foreground sm:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated {updated}</p>
      {draft && (
        <p
          role="note"
          className="mt-8 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning"
        >
          Draft for review. This text has not been checked by a lawyer and is not yet in force.
        </p>
      )}
      <div
        className={[
          "mt-10 text-foreground",
          "[&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl",
          "[&_p]:mt-4 [&_p]:text-muted-foreground",
          "[&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:text-muted-foreground",
          "[&_a]:text-accent [&_a]:underline [&_a]:underline-offset-4",
          "[&_strong]:font-medium [&_strong]:text-foreground",
        ].join(" ")}
      >
        {children}
      </div>
    </Container>
  );
}
