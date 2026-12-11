"use client";

// Who is signed in, for the whole site (ACC-04, ACC-11). The session cookies are httpOnly, so
// only GET /api/auth/me can say: this provider asks once in the browser after hydration and
// shares the answer with the shell (role menus), the account menu, the route guards and the
// forced password change.
//
// The answer is kept up to date without a reload (signing out in another tab, a session that
// ran out, an account an admin suspended): the backend is asked again when the tab comes back
// into view, and a sign-in or sign-out here is passed to the site's other open tabs.
//
// Cache Components: nothing here reads cookies, headers or the pathname, and nothing
// suspends. The prerendered shell is the visitor (GUEST) version; the real role replaces it
// once the browser has the answer. The backend stays authoritative for every protected call.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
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

/** Coming back to the tab asks again, but not more often than this. */
const RECHECK_AFTER_MS = 5_000;

/** The site's other open tabs hear about a sign-in or sign-out here (same origin only). */
const CHANNEL_NAME = "travel-platform:session";

type SessionMessage = { kind: "user"; user: SessionUser } | { kind: "guest" };

function isSessionMessage(data: unknown): data is SessionMessage {
  if (typeof data !== "object" || data === null || !("kind" in data)) return false;
  if (data.kind === "guest") return true;
  return (
    data.kind === "user" &&
    "user" in data &&
    typeof data.user === "object" &&
    data.user !== null &&
    "id" in data.user &&
    "role" in data.user
  );
}

/** The same answer as before: keep the old state, so nothing re-renders. */
function sameState(a: SessionState, b: SessionState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const channel = useRef<BroadcastChannel | null>(null);
  const lastCheck = useRef(0);

  const load = useCallback(async (): Promise<SessionState> => {
    lastCheck.current = Date.now();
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

  // Tell the other tabs. They take the answer as it is, without asking the backend: several
  // tabs refreshing the rotating refresh cookie at the same moment would fail each other.
  const tellOtherTabs = useCallback((next: SessionState) => {
    if (next.status === "user") channel.current?.postMessage({ kind: "user", user: next.user });
    else if (next.status === "guest") channel.current?.postMessage({ kind: "guest" });
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const opened = new BroadcastChannel(CHANNEL_NAME);
    channel.current = opened;
    opened.onmessage = (event: MessageEvent<unknown>) => {
      if (!isSessionMessage(event.data)) return;
      // signedOut stays false: a protected page in this tab goes to sign-in, as on a reload.
      const next: SessionState =
        event.data.kind === "user"
          ? { status: "user", user: event.data.user }
          : { status: "guest", signedOut: false };
      setState((current) => (sameState(current, next) ? current : next));
    };
    return () => {
      opened.close();
      channel.current = null;
    };
  }, []);

  // Back in the tab: ask again. Only a clear answer replaces the state; when the backend cannot
  // be reached, what the menus show now stays (a dropped connection is not a sign-out).
  useEffect(() => {
    const recheck = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastCheck.current < RECHECK_AFTER_MS) return;
      void load().then((next) => {
        if (next.status === "error") return;
        setState((current) => (sameState(current, next) ? current : next));
      });
    };
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [load]);

  const reload = useCallback(async () => {
    const next = await load();
    setState(next);
    tellOtherTabs(next);
  }, [load, tellOtherTabs]);

  const setUser = useCallback(
    (user: SessionUser) => {
      const next: SessionState = { status: "user", user };
      setState(next);
      tellOtherTabs(next);
    },
    [tellOtherTabs],
  );

  const signOut = useCallback(async () => {
    // Logout always answers 204 and clears the cookies; if the backend cannot be reached the
    // error reaches the caller and the user stays signed in on screen, which is the truth.
    await logout();
    const next: SessionState = { status: "guest", signedOut: true };
    setState(next);
    tellOtherTabs(next);
  }, [tellOtherTabs]);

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
