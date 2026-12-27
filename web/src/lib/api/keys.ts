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
