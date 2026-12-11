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
  ModeratorReview,
  ModeratorReviewsPage,
} from "./types"
export { createHotelApi, HotelApiError, errorMessage } from "./api-client"
export { API_URL } from "./env"
