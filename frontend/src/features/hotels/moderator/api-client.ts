// API client for the hotel moderator dashboard.
// Calls go through the shared client in src/lib/api.ts (same one the flight and hotel pages
// use). Backend error codes are stable; the backend's English message is never shown.

import type {
  Room,
  CreateRoomInput,
  UpdateRoomInput,
  AvailabilityRange,
  CreateAvailabilityInput,
  UpdateAvailabilityInput,
  HotelPolicy,
  UpsertHotelPolicyInput,
  ReservationsPage,
  RoomStatusView,
  ModeratorReviewsPage,
  ReviewReplyResponse,
} from "./types"
import { ApiError as HotelApiError, apiFetch as fetchApi } from "@/lib/api"

// The shared client (src/lib/api.ts): JSON in and out, the auth cookie, a stable error `code`,
// and NETWORK_ERROR when the backend cannot be reached. HotelApiError is its ApiError, so
// `instanceof HotelApiError` in errorMessage() keeps working.
export { HotelApiError }

/** Build API operations for a specific hotel. The hotelId comes from the URL ([hotelId]),
 * never hard-coded. The backend asserts the moderator manages the hotel (assertManagesHotel). */
export function createHotelApi(hotelId: string) {
  return {
    // -------- Rooms (HTL-03, HTL-05, HTL-06) --------
    listRooms: (page: number) =>
      fetchApi<{ items: Room[]; meta: ReservationsPage["meta"] }>(
        `/api/hotels/${hotelId}/rooms?page=${page}`,
      ),
    getRoom: (roomId: string) =>
      fetchApi<Room>(`/api/hotels/${hotelId}/rooms/${roomId}`),
    createRoom: (dto: CreateRoomInput) =>
      fetchApi<Room>(`/api/hotels/${hotelId}/rooms`, {
        method: "POST",
        body: JSON.stringify(dto),
      }),
    updateRoom: (roomId: string, dto: UpdateRoomInput) =>
      fetchApi<Room>(`/api/hotels/${hotelId}/rooms/${roomId}`, {
        method: "PATCH",
        body: JSON.stringify(dto),
      }),
    deactivateRoom: (roomId: string) =>
      fetchApi<Room>(`/api/hotels/${hotelId}/rooms/${roomId}/deactivate`, {
        method: "PATCH",
      }),
    activateRoom: (roomId: string) =>
      fetchApi<Room>(`/api/hotels/${hotelId}/rooms/${roomId}/activate`, {
        method: "PATCH",
      }),
    deleteRoom: (roomId: string) =>
      fetchApi<{ deleted: boolean; id: string }>(
        `/api/hotels/${hotelId}/rooms/${roomId}`,
        { method: "DELETE" },
      ),

    // -------- Availability (HTL-04, HTL-05, HTL-06, HTL-08) --------
    listAvailability: (roomId: string) =>
      fetchApi<AvailabilityRange[]>(
        `/api/hotels/${hotelId}/rooms/${roomId}/availability`,
      ),
    createAvailability: (roomId: string, dto: CreateAvailabilityInput) =>
      fetchApi<AvailabilityRange>(
        `/api/hotels/${hotelId}/rooms/${roomId}/availability`,
        // The room is in the path; the body has only these three fields (the backend
        // rejects any other property with 400).
        {
          method: "POST",
          body: JSON.stringify({ startDate: dto.startDate, endDate: dto.endDate, status: dto.status }),
        },
      ),
    updateAvailability: (roomId: string, dto: UpdateAvailabilityInput) =>
      fetchApi<AvailabilityRange>(
        `/api/hotels/${hotelId}/rooms/${roomId}/availability`,
        { method: "PATCH", body: JSON.stringify(dto) },
      ),
    deleteAvailability: (roomId: string, availabilityId: string) =>
      fetchApi<{ deleted: boolean; id: string }>(
        `/api/hotels/${hotelId}/rooms/${roomId}/availability/${availabilityId}`,
        { method: "DELETE" },
      ),
    statusView: (startDate: string, endDate: string) =>
      fetchApi<RoomStatusView>(
        `/api/hotels/${hotelId}/availability?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
      ),

    // -------- Policies (HTL-09, HTL-10) --------
    getPolicy: () =>
      fetchApi<HotelPolicy>(`/api/hotels/${hotelId}/policies`),
    upsertPolicy: (dto: UpsertHotelPolicyInput) =>
      fetchApi<HotelPolicy>(`/api/hotels/${hotelId}/policies`, {
        method: "PUT",
        body: JSON.stringify(dto),
      }),

    // -------- Reservations (HTL-22) --------
    listReservations: (page: number, status?: string) =>
      fetchApi<ReservationsPage>(
        `/api/hotels/${hotelId}/reservations?page=${page}${
          status ? `&status=${encodeURIComponent(status)}` : ""
        }`,
      ),

    // -------- Reviews (HTL-24 list, HTL-26 reply) --------
    // The public list of the hotel's visible reviews, newest first, 10 per page.
    listReviews: (page: number) =>
      fetchApi<ModeratorReviewsPage>(`/api/hotels/${hotelId}/reviews?page=${page}`),
    // One reply per review: posting again replaces it. The backend checks that the
    // moderator is assigned to the review's hotel.
    replyToReview: (reviewId: string, body: string) =>
      fetchApi<ReviewReplyResponse>(`/api/reviews/${encodeURIComponent(reviewId)}/reply`, {
        method: "POST",
        body: JSON.stringify({ body }),
      }),
  }
}

/** Translates a backend error into a user-facing message using the page's locale.
 * Backend error codes are stable; the backend's English message is never shown.
 * Falls back to errors.unknown when the code isn't recognised. */
export function errorMessage(t: (key: string, opts?: Record<string, string | number>) => string, err: unknown): string {
  if (!(err instanceof HotelApiError)) return t("errors.unknown")
  switch (err.code) {
    case "UNAUTHENTICATED": return t("errors.unauthenticated")
    case "FORBIDDEN":
    // The backend answers HOTEL_MODERATOR_ONLY (not a moderator) or HOTEL_NOT_ASSIGNED
    // (a moderator of another hotel) for every hotel-scoped call; both are "no access".
    case "HOTEL_MODERATOR_ONLY":
    case "HOTEL_NOT_ASSIGNED": return t("errors.forbidden")
    case "HOTEL_NOT_FOUND": return t("errors.hotelNotFound")
    case "NOT_FOUND": return t("errors.notFound")
    // The only 409 in this feature is a duplicate room number/name.
    case "CONFLICT": return t("validation.duplicate")
    case "VALIDATION_FAILED":
    case "BAD_REQUEST":
      // Availability answers carry the field that failed; use a specific translated
      // message instead of showing the backend's English text.
      if (err.fieldErrors?.[0]?.field === "status") return t("validation.blockedOverlapsBooking")
      if (err.fieldErrors?.[0]?.field === "endDate") return t("validation.invalidRange")
      // RoomsService.setActive/remove use roomId when a reservation still blocks the change.
      if (err.fieldErrors?.[0]?.field === "roomId") return t("validation.roomHasReservations")
      return t("validation.invalidInput")
    default:
      return t("errors.unknown")
  }
}
