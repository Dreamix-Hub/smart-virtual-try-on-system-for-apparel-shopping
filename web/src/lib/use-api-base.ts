"use client";

import * as React from "react";

export const PLACEHOLDER_API_BASE = "https://your-senexa-address/api/v1";

/** The developer API's base address on this site, e.g. "https://senexa.pk/api/v1". The
 * server can't know it, so it starts as a placeholder and is filled in after hydration. */
export function useApiBase() {
  const [api, setApi] = React.useState(PLACEHOLDER_API_BASE);
  React.useEffect(() => setApi(`${window.location.origin}/api/v1`), []);
  return api;
}
