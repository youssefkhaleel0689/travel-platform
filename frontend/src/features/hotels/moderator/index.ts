// B2 Hotel moderator feature module public exports.

export type {
  Room,
  CreateRoomInput,
  UpdateRoomInput,
  AvailabilityRange,
  CreateAvailabilityInput,
  UpdateAvailabilityInput,
  CancellationTier,
  HotelPolicy,
  UpsertHotelPolicyInput,
  Reservation,
  ReservationsPage,
  RoomStatusView,
  RoomStatusSegment,
  PageMeta,
  ApiError,
  AvailabilityStatus,
  RoomStatusSegmentStatus,
} from "./types"
export { hotelApi, isMockMode } from "./api-client"
export { mockData, mockApi } from "./mock"
export { MODERATOR_HOTEL_ID } from "./env"
