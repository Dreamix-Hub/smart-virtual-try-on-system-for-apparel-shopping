import type { AdminAction, AdminUser } from "@/lib/api/admin";

export const number = new Intl.NumberFormat("en-PK");
export const dateFormat = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" });
export const dateTimeFormat = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export const categoryLabel = { kurta: "Kurta", shalwar_kameez: "Shalwar kameez", waistcoat: "Waistcoat" } as const;

export function accountName(user: Pick<AdminUser, "full_name" | "email">) {
  return user.full_name?.trim() || user.email.split("@")[0];
}

/** One audit-log entry in words: "added 10 credits: Sorry about the outage". */
export function describeAction(action: AdminAction): string {
  const d = action.details;
  switch (action.action) {
    case "credits.adjust": {
      const amount = Number(d.amount);
      const credits = Math.abs(amount) === 1 ? "credit" : "credits";
      return `${amount > 0 ? "added" : "removed"} ${Math.abs(amount)} ${credits}: “${String(d.reason ?? "")}”`;
    }
    case "account.disable":
      return "disabled the account";
    case "account.enable":
      return "enabled the account";
    case "role.change":
      return d.to === "admin" ? "made the account an admin" : "removed admin access";
    default:
      return action.action;
  }
}
