import { apiFetch } from "./client";

/** Mirrors backend/models/credits.py. */
export type CreditKind = "signup_bonus" | "purchase" | "tryon" | "refund" | "adjustment";

export type CreditTransaction = {
  id: string;
  amount: number;
  balance_after: number;
  kind: CreditKind;
  description: string;
  created_at: string;
};

export type CreditTransactionPage = { items: CreditTransaction[]; next_before: string | null };

export function getCreditTransactions(before?: string, limit = 20) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set("before", before);
  return apiFetch<CreditTransactionPage>(`/api/credits/transactions?${params}`);
}
