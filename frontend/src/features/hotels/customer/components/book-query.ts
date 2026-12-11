// The query of the booking page (/hotels/book) and the room selection on the details page:
// the hotel, the stay with the search's names, and the chosen rooms as `roomIds`
// (comma-separated ids). Shared by server and client code, so it has no React and no clock.

import {
  MAX_GUESTS,
  MAX_ROOMS,
  first,
  isCalendarDate,
  type RawSearchParams,
} from "../lib/search-params";

/** A MongoDB ObjectId, the format of hotel and room ids (the backend's oid()). */
const OBJECT_ID = /^[a-f\d]{24}$/i;

/** The chosen room ids from `roomIds`: valid ids only, no repeats, at most MAX_ROOMS. */
export function readRoomIds(params: RawSearchParams): string[] {
  const ids = first(params.roomIds)
    .split(",")
    .map((id) => id.trim())
    .filter((id) => OBJECT_ID.test(id));
  return [...new Set(ids)].slice(0, MAX_ROOMS);
}

export type BookRequestQuery = {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
  guestCount: number;
  roomIds: string[];
};

/**
 * What the booking page needs from its URL, or null when something is missing or malformed
 * (the page then offers a way back). Whether the dates are in the future is checked by the
 * page with today's date.
 */
export function readBookQuery(params: RawSearchParams): BookRequestQuery | null {
  const hotelId = first(params.hotelId);
  const checkInDate = first(params.checkInDate);
  const checkOutDate = first(params.checkOutDate);
  const guests = first(params.guestCount);
  const roomIds = readRoomIds(params);
  if (!OBJECT_ID.test(hotelId)) return null;
  if (!isCalendarDate(checkInDate) || !isCalendarDate(checkOutDate)) return null;
  if (roomIds.length === 0) return null;
  const guestCount =
    /^\d+$/.test(guests) && Number(guests) >= 1 && Number(guests) <= MAX_GUESTS
      ? Number(guests)
      : 1;
  return { hotelId, checkInDate, checkOutDate, guestCount, roomIds };
}

/** The booking page's query values (the reverse of readBookQuery). */
export function bookQuery(query: BookRequestQuery): Record<string, string> {
  return {
    hotelId: query.hotelId,
    checkInDate: query.checkInDate,
    checkOutDate: query.checkOutDate,
    guestCount: String(query.guestCount),
    roomIds: query.roomIds.join(","),
  };
}

/** True for a hotel id the backend can look up; anything else is a broken link. */
export function isObjectId(value: string): boolean {
  return OBJECT_ID.test(value);
}
