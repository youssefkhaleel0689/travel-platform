// One function per backend operation the hotel profile pages use (docs/api/openapi.yaml).
// Creating, editing and the photo uploads need the signed-in user's cookie, so only Client
// Components call them. Who may do what is checked by the backend (ACC-11): POST /api/hotels
// is admin only; PATCH and the photo endpoints are for the hotel's assigned moderator.

import { apiFetch, apiUpload, toQuery } from "./api";
import type { City, Country, Hotel, HotelInput, HotelUpdate, Page } from "./types";

const id = encodeURIComponent;
const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

// HTL-01: the hotel profile.

/**
 * GET /api/my-hotel (hotel moderator): the hotel the signed-in moderator is assigned to,
 * also when it is DEACTIVATED. 403 NO_HOTEL_ASSIGNED without an assignment.
 */
export function getMyHotel(): Promise<Hotel> {
  return apiFetch<Hotel>("/api/my-hotel");
}

/** GET /api/hotels/:id. A DEACTIVATED hotel is only returned to admins and its moderator. */
export function getHotel(hotelId: string): Promise<Hotel> {
  return apiFetch<Hotel>(`/api/hotels/${id(hotelId)}`);
}

/** POST /api/hotels (admin only). The hotel starts ACTIVE, with no photos. */
export function createHotel(input: HotelInput): Promise<Hotel> {
  return apiFetch<Hotel>("/api/hotels", json("POST", input));
}

/** PATCH /api/hotels/:id (assigned moderator): only the fields that changed. */
export function updateHotel(hotelId: string, changes: HotelUpdate): Promise<Hotel> {
  return apiFetch<Hotel>(`/api/hotels/${id(hotelId)}`, json("PATCH", changes));
}

// GEN-08: the hotel photos (up to 5).

/** POST /api/hotels/:id/photos: multipart field "file", one JPG or PNG up to 5 MB. */
export function uploadHotelPhoto(hotelId: string, file: File): Promise<Hotel> {
  const body = new FormData();
  body.append("file", file);
  return apiUpload<Hotel>(`/api/hotels/${id(hotelId)}/photos`, body);
}

/** DELETE /api/hotels/:id/photos/:photoId: answers with the hotel without that photo. */
export function removeHotelPhoto(hotelId: string, photoId: string): Promise<Hotel> {
  return apiFetch<Hotel>(`/api/hotels/${id(hotelId)}/photos/${id(photoId)}`, {
    method: "DELETE",
  });
}

// GEN-12: the seeded reference data (public).

/** Every page of a reference list (the API pages at 10). */
async function getAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page += 1) {
    const answer = await apiFetch<Page<T>>(`${path}${toQuery({ page })}`);
    items.push(...answer.items);
    if (!answer.meta.hasNextPage) return items;
  }
}

/** GET /api/countries, every page. */
export function getAllCountries(): Promise<Country[]> {
  return getAll<Country>("/api/countries");
}

/** GET /api/cities, every page. */
export function getAllCities(): Promise<City[]> {
  return getAll<City>("/api/cities");
}
