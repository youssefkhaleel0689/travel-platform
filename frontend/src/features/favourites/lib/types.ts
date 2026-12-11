// BON-02: a traveller's saved hotels and public itineraries (backend/src/favourites,
// docs/api/openapi.yaml "Favourites (BON-02)").

export const FAVOURITE_TYPES = ["HOTEL", "ITINERARY"] as const;
export type FavouriteType = (typeof FAVOURITE_TYPES)[number];

/**
 * FavouriteDto. `label` is the hotel's name or the itinerary's title when it was saved (a
 * snapshot: it does not follow later renames).
 */
export type Favourite = {
  id: string;
  type: FavouriteType;
  targetId: string;
  label: string;
  createdAt?: string;
};
