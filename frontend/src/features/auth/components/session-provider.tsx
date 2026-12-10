"use client";

// Who is signed in, for the whole site (ACC-04, ACC-11). The session cookies are httpOnly, so
// only GET /api/auth/me can say: this provider asks once in the browser after hydration and
// shares the answer with the shell (role menus), the account menu, the route guards and the
// forced password change.
//
// Cache Components: nothing here reads cookies, headers or the pathname, and nothing
// suspends. The prerendered shell is the visitor (GUEST) version; the real role replaces it
// once the browser has the answer. The backend stays authoritative for every protected call.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Role } from "@/lib/navigation";
import { fetchSessionUser, logout, type SessionUser } from "../lib/api";
import { authErrorCode, type AuthErrorCode } from "../lib/errors";

export type SessionState =
  | { status: "loading" }
  /** `signedOut` is true right after the user pressed Sign out (no sign-in redirect then). */
  | { status: "guest"; signedOut: boolean }
  | { status: "user"; user: SessionUser }
  /** The backend could not say (it is down): the shell shows the visitor menus meanwhile. */
  | { status: "error"; code: AuthErrorCode };

type SessionContextValue = {
  state: SessionState;
  /** The role for menus and guards: GUEST unless someone is signed in. */
  role: Role;
  /** Ask the backend again (after a password change, or "Try again"). */
  reload: () => Promise<void>;
  /** After login or registration: the backend already returned the user. */
  setUser: (user: SessionUser) => void;
  /** POST /api/auth/logout, then the visitor state. */
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const SIGNED_IN_ROLES: readonly Role[] = ["USER", "ADMIN", "AIRLINE_MODERATOR", "HOTEL_MODERATOR"];

/** A role the menus know; an unexpected value gets the visitor menus, never more. */
function roleOf(state: SessionState): Role {
  if (state.status !== "user") return "GUEST";
  return SIGNED_IN_ROLES.includes(state.user.role) ? state.user.role : "GUEST";
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  const load = useCallback(async (): Promise<SessionState> => {
    try {
      const user = await fetchSessionUser();
      return user ? { status: "user", user } : { status: "guest", signedOut: false };
    } catch (error) {
      return { status: "error", code: authErrorCode(error) };
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void load().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const reload = useCallback(async () => {
    setState(await load());
  }, [load]);

  const setUser = useCallback((user: SessionUser) => {
    setState({ status: "user", user });
  }, []);

  const signOut = useCallback(async () => {
    // Logout always answers 204 and clears the cookies; if the backend cannot be reached the
    // error reaches the caller and the user stays signed in on screen, which is the truth.
    await logout();
    setState({ status: "guest", signedOut: true });
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({ state, role: roleOf(state), reload, setUser, signOut }),
    [state, reload, setUser, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}
