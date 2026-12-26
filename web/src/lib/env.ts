/**
 * Public (browser-exposed) environment configuration.
 *
 * Next.js inlines `process.env.NEXT_PUBLIC_*` at build time, so each variable
 * must be referenced by its full literal name here.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Copy web/.env.example to web/.env.local.`,
    );
  }
  return value;
}

export const env = {
  apiBaseUrl: required(
    "NEXT_PUBLIC_API_BASE_URL",
    process.env.NEXT_PUBLIC_API_BASE_URL,
  ).replace(/\/+$/, ""),
} as const;
