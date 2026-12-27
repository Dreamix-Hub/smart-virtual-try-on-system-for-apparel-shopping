"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, LogOut, Menu, Wallet, X } from "lucide-react";
import { useSession } from "@/components/auth/session-provider";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { displayName, logout, type User } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import { adminNav, dashboardNav, type NavItem } from "./nav";

/**
 * Signed-in app frame: sidebar on wide screens, a top bar with a menu on phones.
 * `initialUser` comes from the server layout; after edits (e.g. a new name) the
 * session context has the fresher copy.
 */
export function DashboardShell({ initialUser, children }: { initialUser: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const session = useSession();
  const user = session.user ?? initialUser;
  const [open, setOpen] = React.useState(false);
  const menuId = React.useId();
  const toggleRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => setOpen(false), [pathname]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[17rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-sm lg:hidden">
        <Link href="/dashboard" aria-label="SENEXA dashboard" className="rounded-sm">
          <Logo size="sm" />
        </Link>
        <Button
          ref={toggleRef}
          variant="secondary"
          size="icon"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
      </header>
      <div id={menuId} hidden={!open} className="sticky top-16 z-30 border-b border-border bg-background lg:hidden">
        <SidebarContent user={user} pathname={pathname} />
      </div>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-muted/40 lg:flex">
        <div className="flex h-18 shrink-0 items-center px-6">
          <Link href="/dashboard" aria-label="SENEXA dashboard" className="rounded-sm">
            <Logo size="sm" />
          </Link>
        </div>
        <SidebarContent user={user} pathname={pathname} />
      </aside>

      <main id="main" tabIndex={-1} className="min-w-0 outline-none">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">{children}</div>
      </main>
    </div>
  );
}

function SidebarContent({ user, pathname }: { user: User; pathname: string }) {
  const isActive = ({ href, match }: NavItem) =>
    match
      ? match(pathname)
      : href === "/dashboard"
        ? pathname === href
        : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-4 lg:py-2">
        {(user.role === "admin" ? [...dashboardNav, adminNav] : dashboardNav).map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="px-3 pb-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        active
                          ? "bg-surface font-medium text-foreground shadow-xs ring-1 ring-border"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <item.icon aria-hidden="true" className={cn("size-4.5 shrink-0", active && "text-accent")} />
                      <span className="flex-1">{item.label}</span>
                      {item.soon && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          Soon
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <AccountCard user={user} />
    </div>
  );
}

function AccountCard({ user }: { user: User }) {
  const router = useRouter();
  const session = useSession();
  const [loggingOut, setLoggingOut] = React.useState(false);
  const name = displayName(user);

  async function onLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // The cookie is httpOnly; once the server session is gone it is useless anyway.
    }
    session.setUser(null);
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="shrink-0 border-t border-border p-3">
      <Link
        href="/dashboard/credits"
        className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex items-center gap-2 text-muted-foreground">
          <Wallet aria-hidden="true" className="size-4" /> Credits
        </span>
        <span className="font-semibold tabular-nums text-foreground">{user.credit_balance}</span>
      </Link>
      <div className="flex items-center gap-3 rounded-lg px-3 py-2">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-base uppercase text-accent"
        >
          {name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{user.full_name || name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Button asChild variant="ghost" size="sm" className="justify-start px-3">
          <Link href="/">
            <ArrowLeft aria-hidden="true" /> Website
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start px-3"
          onClick={onLogout}
          loading={loggingOut}
          loadingLabel="Logging out…"
        >
          <LogOut aria-hidden="true" /> Log out
        </Button>
      </div>
    </div>
  );
}
