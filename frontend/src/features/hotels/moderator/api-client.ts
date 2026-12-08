// API client for the hotel moderator dashboard.
// Real mode: fetch with `credentials: "include"` against the backend origin (/api paths).
// Follows the same pattern as features/flights/customer/lib/api.ts:
//   API_URL is the origin (http://localhost:3000); every route is under /api.
//   Backend error codes are stable; the backend's English message is never shown to users.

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
} from "./types"
import { API_URL } from "./env"

export class HotelApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: Array<{ field?: string; messages?: string[] }> = []
  readonly detail?: string

  constructor(
    status: number,
    code: string,
    fieldErrors: Array<{ field?: string; messages?: string[] }> = [],
    detail?: string,
  ) {
    super(`${code} (HTTP ${status})${detail ? `: ${detail}` : ""}`)
    this.name = "HotelApiError"
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.detail = detail
  }
}

async function parseError(res: Response): Promise<HotelApiError> {
  let body: { code?: string; message?: string; errors?: unknown } | null = null
  try {
    body = (await res.json()) as { code?: string; message?: string; errors?: unknown }
  } catch {
    // ignore malformed error bodies
  }
  const code = typeof body?.code === "string" ? body.code : "UNKNOWN_ERROR"
  const message = typeof body?.message === "string" ? body.message : "no JSON error body"
  const fieldErrors = Array.isArray(body?.errors) ? (body.errors as Array<{ field?: string; messages?: string[] }>) : []
  return new HotelApiError(res.status, code, fieldErrors, `${res.url}: ${message}`)
}

async function fetchApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  })
  if (!res.ok) {
    throw await parseError(res)
  }
  return (await res.json()) as T
}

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
        { method: "POST", body: JSON.stringify(dto) },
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
  }
}

/** Translates a backend error into a user-facing message using the page's locale.
 * Backend error codes are stable; the backend's English message is never shown.
 * Falls back to errors.unknown when the code isn't recognised. */
export function errorMessage(t: (key: string, opts?: Record<string, string | number>) => string, err: unknown): string {
  if (!(err instanceof HotelApiError)) return t("errors.unknown")
  switch (err.code) {
    case "UNAUTHENTICATED": return t("errors.unauthenticated")
    case "FORBIDDEN": return t("errors.forbidden")
    case "HOTEL_NOT_FOUND": return t("errors.hotelNotFound")
    case "NOT_FOUND": return t("errors.notFound")
    case "VALIDATION_FAILED":
    case "BAD_REQUEST":
      if (err.fieldErrors?.[0]?.messages?.[0]) return t("validation.invalidInput", { field: err.fieldErrors[0].messages[0] })
      return t("validation.invalidInput")
    default:
      return t("errors.unknown")
  }
}
