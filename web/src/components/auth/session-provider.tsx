"use client";

import * as React from "react";
import { getSession, type User } from "@/lib/api/auth";

type SessionState =
  | { status: "loading"; user: null }
  | { status: "authenticated"; user: User }
  | { status: "anonymous"; user: null };

type SessionContextValue = SessionState & {
  /** Call after login/signup (with the user) or logout (with null). */
  setUser: (user: User | null) => void;
};

const SessionContext = React.createContext<SessionContextValue | null>(null);

/** Knows who is signed in, for client components such as the header. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<SessionState>({ status: "loading", user: null });

  const setUser = React.useCallback((user: User | null) => {
    setState(user ? { status: "authenticated", user } : { status: "anonymous", user: null });
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    getSession()
      .then((user) => !cancelled && setUser(user))
      // If the check fails (backend down), show the signed-out UI.
      .catch(() => !cancelled && setUser(null));
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  const value = React.useMemo(() => ({ ...state, setUser }), [state, setUser]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = React.useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside <SessionProvider>");
  return context;
}
