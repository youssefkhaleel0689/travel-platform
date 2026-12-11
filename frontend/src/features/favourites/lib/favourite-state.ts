// Pure helpers behind the heart toggles and the favourites page (BON-02). No React and no
// fetch, so favourite-state.test.mjs can run them with Node's test runner.

import type { Favourite, FavouriteType } from "./types";

/** One saved item's key in the "saved" set, e.g. "HOTEL:6720f1c2…". */
export function favouriteKey(type: FavouriteType, targetId: string): string {
  return `${type}:${targetId}`;
}

/** The keys of every saved item in GET /api/favourites. */
export function savedKeys(list: readonly Favourite[]): Set<string> {
  return new Set(list.map((item) => favouriteKey(item.type, item.targetId)));
}

/** A copy of `keys` with `key` saved or not; the input is never changed (React state). */
export function withSaved(keys: ReadonlySet<string>, key: string, saved: boolean): Set<string> {
  const next = new Set(keys);
  if (saved) next.add(key);
  else next.delete(key);
  return next;
}

/**
 * The optimistic step of a click: what to show now and what to restore if the request fails.
 * `null` while a request for the same item is still running, so a double click sends one
 * request, not two.
 */
export function startToggle(
  keys: ReadonlySet<string>,
  pending: ReadonlySet<string>,
  key: string,
): { saving: boolean; optimistic: Set<string>; rollback: (current: ReadonlySet<string>) => Set<string> } | null {
  if (pending.has(key)) return null;
  const wasSaved = keys.has(key);
  return {
    saving: !wasSaved,
    optimistic: withSaved(keys, key, !wasSaved),
    // Applied to the state as it is when the error arrives, so other items' changes stay.
    rollback: (current) => withSaved(current, key, wasSaved),
  };
}

/** The favourites page's two sections, each newest first as the API sends them. */
export function splitFavourites(list: readonly Favourite[]): {
  hotels: Favourite[];
  itineraries: Favourite[];
} {
  return {
    hotels: list.filter((item) => item.type === "HOTEL"),
    itineraries: list.filter((item) => item.type === "ITINERARY"),
  };
}
