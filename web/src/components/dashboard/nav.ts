import { History, KeyRound, LayoutDashboard, Settings, Sparkles, Wallet, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; soon?: boolean };
export type NavGroup = { label: string; items: NavItem[] };

/** Dashboard navigation. `soon` marks sections whose feature isn't built yet. */
export const dashboardNav: NavGroup[] = [
  {
    label: "Try-on",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "New try-on", href: "/dashboard/try-on", icon: Sparkles, soon: true },
      { label: "History", href: "/dashboard/history", icon: History, soon: true },
    ],
  },
  {
    label: "Billing",
    items: [{ label: "Credits", href: "/dashboard/credits", icon: Wallet, soon: true }],
  },
  {
    label: "Developers",
    items: [{ label: "API keys", href: "/dashboard/developers", icon: KeyRound, soon: true }],
  },
  {
    label: "Account",
    items: [{ label: "Settings", href: "/dashboard/settings", icon: Settings }],
  },
];
