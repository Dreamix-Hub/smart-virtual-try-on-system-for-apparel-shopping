import { apiFetch } from "./client";
import type { CreditTransaction } from "./credits";

/** Mirrors backend/models/admin.py. */

export type AdminAction = {
  id: string;
  action: "credits.adjust" | "account.disable" | "account.enable" | "role.change" | string;
  details: Record<string, unknown>;
  admin_email: string;
  target_user_id: string;
  target_email: string;
  created_at: string;
};

export type AdminStats = {
  users: { total: number; verified: number; new_7d: number; disabled: number; admins: number };
  tryons: { last_24h: number; last_7d: number; done_7d: number; failed_7d: number; api_7d: number };
  credits_spent_7d: number;
  api: { active_keys: number; requests_24h: number };
  daily_tryons: { date: string; tryons: number; done: number; failed: number }[];
  recent_actions: AdminAction[];
  timezone: string;
};

export type AdminUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: "user" | "admin";
  is_active: boolean;
  is_email_verified: boolean;
  credit_balance: number;
  created_at: string;
  last_login_at: string | null;
};

export type AdminUserPage = { items: (AdminUser & { tryon_count: number })[]; total: number };

export type TryOnStatus = "pending" | "processing" | "done" | "failed";

export type AdminTryOn = {
  id: string;
  status: TryOnStatus;
  category: "kurta" | "shalwar_kameez" | "waistcoat";
  result_url: string | null;
  error_message: string | null;
  failure_detail: string | null;
  created_at: string;
  completed_at: string | null;
  from_api: boolean;
};

export type AdminUserDetail = {
  user: AdminUser;
  google_linked: boolean;
  has_password: boolean;
  tryons_total: number;
  tryons_done: number;
  tryons_failed: number;
  tryons_api: number;
  active_api_keys: number;
  transactions: CreditTransaction[];
  tryons: AdminTryOn[];
  actions: AdminAction[];
};

export type AdminTryOnPage = {
  items: (AdminTryOn & { user_id: string; user_email: string; api_key_name: string | null; refunded: boolean })[];
  total: number;
};

export function adjustCredits(userId: string, body: { amount: number; reason: string; request_id: string }) {
  return apiFetch<{ transaction: CreditTransaction; balance: number }>(`/api/admin/users/${userId}/credits`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateUser(userId: string, body: { is_active?: boolean; role?: "user" | "admin" }) {
  return apiFetch<AdminUser>(`/api/admin/users/${userId}`, { method: "PATCH", body: JSON.stringify(body) });
}
