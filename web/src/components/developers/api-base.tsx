"use client";

import { useApiBase } from "@/lib/use-api-base";

/** The API's base address, as inline code. */
export function ApiBase({ path = "" }: { path?: string }) {
  const api = useApiBase();
  return <code className="font-mono text-[0.9em] text-foreground [overflow-wrap:anywhere]">{api + path}</code>;
}
