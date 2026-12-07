// API client for the hotel moderator dashboard.
// Real mode: fetch with `credentials: "include"` against the backend on localhost:3000.
// Mock mode (NEXT_PUBLIC_HOTEL_MODERATOR_MOCKS=true): in-memory demo data, no network.
// Real authenticated mode cannot be browser-tested until auth/nav merges (integration TODO with Taher).

"use client"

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
import { API_BASE, MODERATOR_HOTEL_ID, HOTEL_MODERATOR_MOCKS } from "./env"
import { mockApi } from "./mock"

export class HotelApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
    this.name = "HotelApiError"
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let body: { code?: string; message?: string } = {}
    try {
      body = (await res.json()) as { code?: string; message?: string }
    } catch {
      // ignore malformed error bodies
    }
    throw new HotelApiError(res.status, body.code ?? "UNKNOWN", body.message ?? res.statusText)
  }
  return (await res.json()) as T
}

function requestHeaders(extra?: Record<string, string>): Record<string, string> {
  return { "Content-Type": "application/json", ...extra }
}

async function fetchApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: requestHeaders(init.headers as Record<string, string>),
  })
  return parseJson<T>(res)
}

/** Real API operations (backend contracts). */
const realApi = {
  // -------- Rooms (HTL-03, HTL-05, HTL-06) --------
  listRooms: (page: number) =>
    fetchApi<{ items: Room[]; meta: ReservationsPage["meta"] }>(
      `/hotels/${MODERATOR_HOTEL_ID}/rooms?page=${page}`,
    ),
  getRoom: (roomId: string) =>
    fetchApi<Room>(`/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}`),
  createRoom: (dto: CreateRoomInput) =>
    fetchApi<Room>(`/hotels/${MODERATOR_HOTEL_ID}/rooms`, {
      method: "POST",
      body: JSON.stringify(dto),
    }),
  updateRoom: (roomId: string, dto: UpdateRoomInput) =>
    fetchApi<Room>(`/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}`, {
      method: "PATCH",
      body: JSON.stringify(dto),
    }),
  deactivateRoom: (roomId: string) =>
    fetchApi<Room>(`/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}/deactivate`, {
      method: "PATCH",
    }),
  activateRoom: (roomId: string) =>
    fetchApi<Room>(`/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}/activate`, {
      method: "PATCH",
    }),
  deleteRoom: (roomId: string) =>
    fetchApi<{ deleted: boolean; id: string }>(
      `/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}`,
      { method: "DELETE" },
    ),

  // -------- Availability (HTL-04, HTL-05, HTL-06, HTL-08) --------
  listAvailability: (roomId: string) =>
    fetchApi<AvailabilityRange[]>(
      `/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}/availability`,
    ),
  createAvailability: (roomId: string, dto: CreateAvailabilityInput) =>
    fetchApi<AvailabilityRange>(
      `/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}/availability`,
      { method: "POST", body: JSON.stringify(dto) },
    ),
  updateAvailability: (roomId: string, dto: UpdateAvailabilityInput) =>
    fetchApi<AvailabilityRange>(
      `/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}/availability`,
      { method: "PATCH", body: JSON.stringify(dto) },
    ),
  deleteAvailability: (roomId: string, availabilityId: string) =>
    fetchApi<{ deleted: boolean; id: string }>(
      `/hotels/${MODERATOR_HOTEL_ID}/rooms/${roomId}/availability/${availabilityId}`,
      { method: "DELETE" },
    ),
  statusView: (startDate: string, endDate: string) =>
    fetchApi<RoomStatusView>(
      `/hotels/${MODERATOR_HOTEL_ID}/availability?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
    ),

  // -------- Policies (HTL-09, HTL-10) --------
  getPolicy: () =>
    fetchApi<HotelPolicy>(`/hotels/${MODERATOR_HOTEL_ID}/policies`),
  upsertPolicy: (dto: UpsertHotelPolicyInput) =>
    fetchApi<HotelPolicy>(`/hotels/${MODERATOR_HOTEL_ID}/policies`, {
      method: "PUT",
      body: JSON.stringify(dto),
    }),

  // -------- Reservations (HTL-22) --------
  listReservations: (page: number, status?: string) =>
    fetchApi<ReservationsPage>(
      `/hotels/${MODERATOR_HOTEL_ID}/reservations?page=${page}${
        status ? `&status=${encodeURIComponent(status)}` : ""
      }`,
    ),
}

/** Exported API: delegates to mock or real implementation based on env. */
export const hotelApi = HOTEL_MODERATOR_MOCKS ? mockApi : realApi

/** Whether we are running against mock demo data. Used to render a "Demo data" badge. */
export { HOTEL_MODERATOR_MOCKS as isMockMode }
