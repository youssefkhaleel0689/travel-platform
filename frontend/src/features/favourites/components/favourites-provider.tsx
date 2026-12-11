"use client";

// BON-02: which hotels and itineraries the signed-in traveller has saved, for every heart on a
// page. Wrap a page's hearts (one card list, or one details header) in a single provider: it
// loads GET /api/favourites once for all of them, never once per card.
//
// Hearts are for travellers (USER). Visitors get a sign-in link; other roles see no heart.

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useSession } from "@/features/auth/components/session-provider";
import { favouriteKey, savedKeys, startToggle, withSaved } from "../lib/favourite-state";
import {
  favouriteErrorCode,
  listFavourites,
  removeFavourite,
  saveFavourite,
} from "../lib/queries";
import type { FavouriteType } from "../lib/types";

/**
 * - hidden: not a traveller, the session is still loading, or the list failed to load (a
 *   heart that cannot say whether the item is saved would mislead);
 * - guest: a visitor, who gets the sign-in link;
 * - ready: the list is loaded.
 */
export type FavouritesStatus = "hidden" | "guest" | "ready";

type FavouritesContextValue = {
  status: FavouritesStatus;
  isSaved: (type: FavouriteType, targetId: string) => boolean;
  isPending: (type: FavouriteType, targetId: string) => boolean;
  toggle: (type: FavouriteType, targetId: string) => void;
};

const FavouritesContext = createContext<FavouritesContextValue | null>(null);

type Loaded = { userId: string; failed: boolean };

export function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Favourites");
  const { state, role } = useSession();
  const userId = state.status === "user" && role === "USER" ? state.user.id : null;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [saved, setSaved] = useState<ReadonlySet<string>>(() => new Set());
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  // The latest sets, for the click handler: a click must see the request started just before.
  const pendingRef = useRef(pending);
  const savedRef = useRef(saved);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    listFavourites()
      .then((list) => {
        if (!active) return;
        const keys = savedKeys(list);
        savedRef.current = keys;
        setSaved(keys);
        setLoaded({ userId, failed: false });
      })
      .catch(() => {
        if (active) setLoaded({ userId, failed: true });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const status: FavouritesStatus =
    state.status === "guest" || state.status === "error"
      ? "guest"
      : userId && loaded?.userId === userId && !loaded.failed
        ? "ready"
        : "hidden";

  function updatePending(key: string, running: boolean) {
    pendingRef.current = withSaved(pendingRef.current, key, running);
    setPending(pendingRef.current);
  }

  function updateSaved(next: (current: ReadonlySet<string>) => Set<string>) {
    savedRef.current = next(savedRef.current);
    setSaved(savedRef.current);
  }

  function toggle(type: FavouriteType, targetId: string) {
    const key = favouriteKey(type, targetId);
    const step = startToggle(savedRef.current, pendingRef.current, key);
    if (!step) return;
    updateSaved(() => step.optimistic);
    updatePending(key, true);
    const request = step.saving ? saveFavourite(type, targetId) : removeFavourite(type, targetId);
    request
      .then(() => {
        toast.success(step.saving ? t("toast.saved") : t("toast.removed"));
      })
      .catch((error: unknown) => {
        updateSaved(step.rollback);
        toast.error(t(`errors.${favouriteErrorCode(error)}`));
      })
      .finally(() => updatePending(key, false));
  }

  const value: FavouritesContextValue = {
    status,
    isSaved: (type, targetId) => saved.has(favouriteKey(type, targetId)),
    isPending: (type, targetId) => pending.has(favouriteKey(type, targetId)),
    toggle,
  };

  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

export function useFavourites(): FavouritesContextValue {
  const value = useContext(FavouritesContext);
  if (!value) throw new Error("useFavourites() needs a <FavouritesProvider> around it.");
  return value;
}
