import { History, KeyRound, LayoutDashboard, Settings, Shirt, Sparkles, Wallet, type LucideIcon } from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  soon?: boolean;
  /** Which paths highlight this item. Default: the href and everything below it. */
  match?: (pathname: string) => boolean;
};
export type NavGroup = { label: string; items: NavItem[] };

/** Dashboard navigation. `soon` marks sections whose feature isn't built yet. */
export const dashboardNav: NavGroup[] = [
  {
    label: "Try-on",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      {
        label: "New try-on",
        href: "/dashboard/try-on",
        icon: Sparkles,
        match: (pathname) => pathname === "/dashboard/try-on",
      },
      { label: "Catalogue", href: "/dashboard/catalog", icon: Shirt },
      {
        label: "History",
        href: "/dashboard/history",
        icon: History,
        // A saved try-on's own page (/dashboard/try-on/<id>) belongs to History.
        match: (pathname) => pathname === "/dashboard/history" || pathname.startsWith("/dashboard/try-on/"),
      },
    ],
  },
  {
    label: "Billing",
    items: [{ label: "Credits", href: "/dashboard/credits", icon: Wallet }],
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
