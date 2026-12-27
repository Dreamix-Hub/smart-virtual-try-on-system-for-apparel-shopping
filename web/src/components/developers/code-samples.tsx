"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiSample, sampleLanguages, type SampleLanguage } from "@/lib/api-samples";
import { useApiBase } from "@/lib/use-api-base";
import { cn } from "@/lib/utils";

/** "Start a try-on from your server" in curl, JavaScript and Python, as tabs. On the docs
 * page itself, `docsLink` is off. */
export function CodeSamples({ docsLink = true }: { docsLink?: boolean }) {
  const api = useApiBase();
  const [language, setLanguage] = React.useState<SampleLanguage>("curl");
  const [copied, setCopied] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const codeRef = React.useRef<HTMLPreElement>(null);

  const code = apiSample(language, api);
  const current = sampleLanguages.find((l) => l.id === language)!;

  function choose(id: SampleLanguage, focus = false) {
    setLanguage(id);
    setCopied(false);
    setCopyFailed(false);
    if (focus) tabRefs.current[id]?.focus();
  }

  // Arrow keys move between tabs (the WAI-ARIA tabs pattern).
  function onKeyDown(event: React.KeyboardEvent) {
    const index = sampleLanguages.findIndex((l) => l.id === language);
    const last = sampleLanguages.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    choose(sampleLanguages[next].id, true);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // No clipboard access: select the code so Ctrl+C works.
      setCopyFailed(true);
      const range = document.createRange();
      if (codeRef.current) {
        range.selectNodeContents(codeRef.current);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
    }
  }

  return (
    <Card>
      <section aria-labelledby="code-samples">
        <CardHeader>
          <CardTitle as="h2" id="code-samples">
            Start a try-on from your server
          </CardTitle>
          <CardDescription>
            Send your customer&apos;s photo and a garment, then check back until the picture is ready. Each try-on uses
            1 credit, and failed ones are refunded. Call the API from your server only, never from a web page or app.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Language"
              onKeyDown={onKeyDown}
              className="inline-flex rounded-full border border-border bg-muted p-0.5 text-sm"
            >
              {sampleLanguages.map((l) => {
                const selected = l.id === language;
                return (
                  <button
                    key={l.id}
                    ref={(el) => {
                      tabRefs.current[l.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`sample-tab-${l.id}`}
                    aria-selected={selected}
                    aria-controls="sample-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => choose(l.id)}
                    className={cn(
                      "min-h-9 rounded-full px-4 font-medium transition-colors duration-200",
                      "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      selected ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
            <Button variant="secondary" size="sm" onClick={copy}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? "Copied" : `Copy ${current.label}`}
            </Button>
          </div>

          <div
            role="tabpanel"
            id="sample-panel"
            aria-labelledby={`sample-tab-${language}`}
            className="flex flex-col gap-2"
          >
            <p className="text-sm text-muted-foreground">{current.note}</p>
            <pre
              ref={codeRef}
              tabIndex={0}
              aria-label={`${current.label} example`}
              className="max-h-[32rem] overflow-auto rounded-lg bg-primary p-4 font-mono text-[13px] leading-relaxed text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <code>{code}</code>
            </pre>
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
            {copyFailed ? "Couldn't copy automatically. The code is selected: press Ctrl+C (⌘C on a Mac)." : ""}
          </p>
          <p className="text-sm text-muted-foreground">
            Check a key and its credits any time with{" "}
            <code className="font-mono text-foreground">GET {api}/account</code>.
            {docsLink && (
              <>
                {" "}
                Every endpoint, error and limit is in the{" "}
                <Link href="/developers" className="text-accent underline underline-offset-4 hover:text-accent-hover">
                  API docs
                </Link>
                .
              </>
            )}
          </p>
        </CardContent>
      </section>
    </Card>
  );
}
