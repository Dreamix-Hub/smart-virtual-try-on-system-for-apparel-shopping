import { apiFetch } from "./client";

/** Mirrors backend/models/api_keys.py. The key itself is only in `ApiKeyCreated`. */
export type ApiKey = {
  id: string;
  name: string;
  /** The key's first characters, e.g. "snx_live_Ab12Cd", to tell keys apart. */
  start: string;
  created_at: string;
  last_used_at: string | null;
};

export type ApiKeyCreated = ApiKey & { key: string };

export const API_KEY_NAME_MAX = 60;
export const MAX_ACTIVE_KEYS = 10;

const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

export function listApiKeys() {
  return apiFetch<ApiKey[]>("/api/keys");
}

export function createApiKey(name: string) {
  return apiFetch<ApiKeyCreated>("/api/keys", { method: "POST", ...json({ name }) });
}

export function renameApiKey(id: string, name: string) {
  return apiFetch<ApiKey>(`/api/keys/${id}`, { method: "PATCH", ...json({ name }) });
}

export function revokeApiKey(id: string) {
  return apiFetch<void>(`/api/keys/${id}`, { method: "DELETE" });
}

/** Mirrors ApiUsage in backend/models/api_keys.py. Dates are "YYYY-MM-DD" in `timezone`. */
export type UsageDay = { date: string; requests: number; errors: number; tryons: number; credits: number };
export type UsageTotals = Omit<UsageDay, "date">;
export type UsageByKey = {
  id: string;
  name: string;
  start: string;
  revoked: boolean;
  requests: number;
  tryons: number;
};
export type ApiUsage = { days: UsageDay[]; totals: UsageTotals; keys: UsageByKey[]; timezone: string };
export type ApiRequestLog = {
  id: number;
  key_name: string;
  method: string;
  path: string;
  status_code: number;
  duration_ms: number;
  created_at: string;
};

export const USAGE_PERIODS = [7, 30, 90] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];

function usageQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value !== undefined) query.set(name, String(value));
  return query.toString();
}

export function getApiUsage(days: UsagePeriod, keyId?: string) {
  return apiFetch<ApiUsage>(`/api/keys/usage?${usageQuery({ days, key_id: keyId })}`);
}

export function getRecentApiRequests(keyId?: string, limit = 20) {
  return apiFetch<ApiRequestLog[]>(`/api/keys/usage/requests?${usageQuery({ limit, key_id: keyId })}`);
}
