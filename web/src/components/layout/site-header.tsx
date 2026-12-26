"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { useSession } from "@/components/auth/session-provider";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { displayName, logout } from "@/lib/api/auth";
import { cn } from "@/lib/utils";

// Layout adapted from 21st.dev "Classic Header with Sheet Menu" (ln-dev7/header-17):
// logo left, centred nav, ghost sign-in + pill CTA right, menu button on mobile.
// The sheet is replaced by a lightweight disclosure panel (no dialog dependency).

export const mainNav = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/pricing" },
  { label: "Developers", href: "/developers" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const [open, setOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const menuId = React.useId();
  const toggleRef = React.useRef<HTMLButtonElement>(null);

  // Close the mobile menu on navigation.
  React.useEffect(() => setOpen(false), [pathname]);

  // Escape closes the menu and returns focus to the toggle.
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

  async function onLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // Even if the request fails, show the signed-out state; the cookie is httpOnly
      // and the server rejects it once the session is gone.
    }
    session.setUser(null);
    setLoggingOut(false);
    setOpen(false);
    router.refresh();
  }

  const user = session.status === "authenticated" ? session.user : null;

  const isActive = (href: string) => !href.includes("#") && pathname === href;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Container className="flex h-16 items-center justify-between gap-6 md:h-18">
        <Link href="/" aria-label="SENEXA home" className="rounded-sm">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center rounded-full px-4 text-sm text-muted-foreground transition-colors hover:text-foreground",
                    "aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:decoration-ornament aria-[current=page]:underline-offset-8",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <UserBadge name={displayName(user)} email={user.email} />
              <Button asChild variant="secondary" size="sm">
                <Link href="/dashboard">
                  <LayoutDashboard aria-hidden="true" /> Dashboard
                </Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={onLogout} loading={loggingOut} loadingLabel="Logging out…">
                <LogOut aria-hidden="true" /> Log out
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild variant="accent" size="sm" className="px-5">
                <Link href="/signup">
                  Try free <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </>
          )}
        </div>

        <Button
          ref={toggleRef}
          variant="secondary"
          size="icon"
          className="md:hidden"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
      </Container>

      <div
        id={menuId}
        hidden={!open}
        className="border-t border-border bg-background md:hidden"
      >
        <Container as="nav" aria-label="Mobile" className="flex flex-col gap-1 py-4">
          <ul className="flex flex-col">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className="flex min-h-12 items-center rounded-md px-3 font-display text-xl text-foreground transition-colors hover:bg-muted"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {user ? (
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-4">
              <UserBadge name={displayName(user)} email={user.email} />
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="accent">
                  <Link href="/dashboard" onClick={() => setOpen(false)}>
                    <LayoutDashboard aria-hidden="true" /> Dashboard
                  </Link>
                </Button>
                <Button variant="secondary" onClick={onLogout} loading={loggingOut} loadingLabel="Logging out…">
                  <LogOut aria-hidden="true" /> Log out
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-4">
              <Button asChild variant="secondary">
                <Link href="/login" onClick={() => setOpen(false)}>
                  Log in
                </Link>
              </Button>
              <Button asChild variant="accent">
                <Link href="/signup" onClick={() => setOpen(false)}>
                  Try free
                </Link>
              </Button>
            </div>
          )}
        </Container>
      </div>
    </header>
  );
}

/** Signed-in indicator (name and initial). */
function UserBadge({ name, email }: { name: string; email: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5" title={email}>
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-base uppercase text-accent"
      >
        {name.charAt(0)}
      </span>
      <span className="truncate text-sm text-foreground">
        <span className="sr-only">Signed in as </span>
        {name}
      </span>
    </span>
  );
}
