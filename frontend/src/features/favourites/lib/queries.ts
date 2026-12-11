// BON-02 requests, through the shared client (src/lib/api.ts: the auth cookie and error codes).

import type { Messages } from "next-intl";
import { ApiError, apiFetch, apiSend, toQuery } from "@/lib/api";
import type { Favourite, FavouriteType } from "./types";

function targetPath(type: FavouriteType, targetId: string): string {
  const id = encodeURIComponent(targetId);
  return type === "HOTEL" ? `/api/favourites/hotels/${id}` : `/api/favourites/itineraries/${id}`;
}

/**
 * GET /api/favourites: every saved item, newest first. The API answers a plain array (the
 * `page` query is accepted but the list is not cut into pages), so one call is the whole list.
 */
export function listFavourites(type?: FavouriteType): Promise<Favourite[]> {
  return apiFetch<Favourite[]>(`/api/favourites${toQuery({ type })}`);
}

/** POST /api/favourites/hotels/:id or /itineraries/:id. Saving twice is not an error. */
export function saveFavourite(type: FavouriteType, targetId: string): Promise<Favourite> {
  return apiFetch<Favourite>(targetPath(type, targetId), { method: "POST" });
}

/** DELETE the same path; answers 200 with no body. Removing an unsaved item is not an error. */
export function removeFavourite(type: FavouriteType, targetId: string): Promise<void> {
  return apiSend(targetPath(type, targetId), { method: "DELETE" });
}

/** The codes Favourites.errors translates. */
export type FavouriteErrorCode = keyof Messages["Favourites"]["errors"];

const KNOWN: readonly string[] = [
  "FORBIDDEN",
  "HOTEL_NOT_FOUND",
  "INVALID_ID",
  "ITINERARY_NOT_FOUND",
  "NETWORK_ERROR",
  "UNAUTHENTICATED",
  "UNKNOWN_ERROR",
] satisfies readonly FavouriteErrorCode[];

export function favouriteErrorCode(error: unknown): FavouriteErrorCode {
  if (!(error instanceof ApiError)) return "UNKNOWN_ERROR";
  return isFavouriteErrorCode(error.code) ? error.code : "UNKNOWN_ERROR";
}

function isFavouriteErrorCode(code: string): code is FavouriteErrorCode {
  return KNOWN.includes(code);
}
