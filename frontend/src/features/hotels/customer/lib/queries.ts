// One function per backend operation the traveller hotel pages use (docs/api/openapi.yaml).
// The public ones (cities, countries, search, hotel details, policies, reviews, available
// rooms) also run in Server Components; the others need the signed-in user's cookie, so only
// Client Components call them.

import { API_URL, apiFetch, toQuery, type Page } from "@/lib/api";
import type { SearchCriteria } from "./search-params";
import type {
  AvailableRooms,
  BookingGroup,
  CancelBookingRequest,
  City,
  Country,
  CreateHotelBookingRequest,
  CreateHotelReviewRequest,
  Hotel,
  HotelBooking,
  HotelBookingCancellationPreview,
  HotelBookingList,
  HotelBookingWithHotel,
  HotelPolicy,
  HotelReview,
  HotelReviewDeleteResult,
  HotelReviewList,
  HotelSearchResponse,
  UpdateHotelReviewRequest,
} from "./types";

/** The most pages read from a reference list; the seeded lists are far shorter (GEN-12). */
const MAX_REFERENCE_PAGES = 50;

/** Every page of a paginated reference list, stopping at MAX_REFERENCE_PAGES. */
async function readAllPages<T>(path: string, filters: Record<string, string | undefined> = {}) {
  const items: T[] = [];
  for (let page = 1; page <= MAX_REFERENCE_PAGES; page++) {
    const result = await apiFetch<Page<T>>(`${path}${toQuery({ ...filters, page })}`);
    items.push(...result.items);
    if (!result.meta.hasNextPage) break;
  }
  return items;
}

/** GET /api/cities, every page; optionally the cities of one country (GEN-12). */
export function getAllCities(countryId?: string): Promise<City[]> {
  return readAllPages<City>("/api/cities", { countryId });
}

/** GET /api/countries, every page (GEN-12). */
export function getAllCountries(): Promise<Country[]> {
  return readAllPages<Country>("/api/countries");
}

/** GET /api/hotels/search (HTL-11, HTL-12). Check canSearch first. */
export function searchHotels(criteria: SearchCriteria): Promise<HotelSearchResponse> {
  return apiFetch<HotelSearchResponse>(
    `/api/hotels/search${toQuery({
      cityId: criteria.cityId,
      countryId: criteria.countryId,
      checkInDate: criteria.checkInDate,
      checkOutDate: criteria.checkOutDate,
      guestCount: criteria.guestCount,
      roomCount: criteria.roomCount,
      minPricePerNight: criteria.minPricePerNight,
      maxPricePerNight: criteria.maxPricePerNight,
      minAverageRating: criteria.minAverageRating,
      sortBy: criteria.sortBy,
      sortOrder: criteria.sortOrder,
      page: criteria.page,
    })}`,
  );
}

/** GET /api/hotels/{id} (HTL-02). */
export function getHotel(hotelId: string): Promise<Hotel> {
  return apiFetch<Hotel>(`/api/hotels/${encodeURIComponent(hotelId)}`);
}

/** GET /api/hotels/{hotelId}/policies: the policy, or the defaults (isDefault: true). */
export function getHotelPolicy(hotelId: string): Promise<HotelPolicy> {
  return apiFetch<HotelPolicy>(`/api/hotels/${encodeURIComponent(hotelId)}/policies`);
}

/** GET /api/hotels/{hotelId}/reviews: one page of visible reviews, newest first (HTL-24). */
export function getHotelReviews(hotelId: string, page: number): Promise<HotelReviewList> {
  return apiFetch<HotelReviewList>(
    `/api/hotels/${encodeURIComponent(hotelId)}/reviews${toQuery({ page })}`,
  );
}

/** GET /api/hotels/{hotelId}/rooms/available: rooms free for the whole stay (HTL-15). */
export function getAvailableRooms(
  hotelId: string,
  checkInDate: string,
  checkOutDate: string,
): Promise<AvailableRooms> {
  return apiFetch<AvailableRooms>(
    `/api/hotels/${encodeURIComponent(hotelId)}/rooms/available${toQuery({
      checkInDate,
      checkOutDate,
    })}`,
  );
}

/**
 * POST /api/hotel-bookings: holds the rooms for 10 minutes in PENDING_PAYMENT (HTL-16,
 * HTL-18). Role USER only, and a verified email when ACC-02 is on. Build the body with
 * buildBookingRequest from ./guests.
 */
export function createHotelBooking(request: CreateHotelBookingRequest): Promise<HotelBooking> {
  return apiFetch<HotelBooking>("/api/hotel-bookings", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

/** GET /api/hotel-bookings: one page of one group of the user's own bookings (HTL-20). */
export function getMyHotelBookings(group: BookingGroup, page: number): Promise<HotelBookingList> {
  return apiFetch<HotelBookingList>(`/api/hotel-bookings${toQuery({ group, page })}`);
}

/** GET /api/hotel-bookings/{id}: one booking with its hotel (HTL-20). */
export function getHotelBooking(bookingId: string): Promise<HotelBookingWithHotel> {
  return apiFetch<HotelBookingWithHotel>(`/api/hotel-bookings/${encodeURIComponent(bookingId)}`);
}

/** GET /api/hotel-bookings/{id}/cancellation-preview: what cancelling now refunds (HTL-21). */
export function getCancellationPreview(
  bookingId: string,
): Promise<HotelBookingCancellationPreview> {
  return apiFetch<HotelBookingCancellationPreview>(
    `/api/hotel-bookings/${encodeURIComponent(bookingId)}/cancellation-preview`,
  );
}

/** POST /api/hotel-bookings/{id}/cancel (HTL-21). Call it only after the preview (GEN-03). */
export function cancelHotelBooking(bookingId: string, reason?: string): Promise<HotelBooking> {
  const body: CancelBookingRequest = { confirm: true, ...(reason ? { reason } : {}) };
  return apiFetch<HotelBooking>(`/api/hotel-bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** POST /api/hotel-bookings/{id}/review: review a completed stay (HTL-23). */
export function createHotelReview(
  bookingId: string,
  request: CreateHotelReviewRequest,
): Promise<HotelReview> {
  return apiFetch<HotelReview>(`/api/hotel-bookings/${encodeURIComponent(bookingId)}/review`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}

/**
 * GET /api/hotel-bookings/{id}/review: my review of one of my bookings (HTL-23), in any
 * moderationState. 404 NOT_FOUND both when the booking has no review ("Review not found") and
 * when the booking is not mine or does not exist ("Hotel booking not found").
 */
export function getMyHotelReview(bookingId: string): Promise<HotelReview> {
  return apiFetch<HotelReview>(`/api/hotel-bookings/${encodeURIComponent(bookingId)}/review`);
}

/** PATCH /api/reviews/{id}: edit my review (HTL-23). */
export function updateHotelReview(
  reviewId: string,
  request: UpdateHotelReviewRequest,
): Promise<HotelReview> {
  return apiFetch<HotelReview>(`/api/reviews/${encodeURIComponent(reviewId)}`, {
    method: "PATCH",
    body: JSON.stringify(request),
  });
}

/** DELETE /api/reviews/{id}: delete my review (HTL-23). */
export function deleteHotelReview(reviewId: string): Promise<HotelReviewDeleteResult> {
  return apiFetch<HotelReviewDeleteResult>(`/api/reviews/${encodeURIComponent(reviewId)}`, {
    method: "DELETE",
  });
}

/**
 * The src of a hotel photo. The API returns it relative to the backend
 * ("/api/hotels/<id>/photos/<photoId>"), so it is prefixed with API_URL.
 */
export function hotelPhotoSrc(url: string): string {
  return `${API_URL}${url}`;
}
