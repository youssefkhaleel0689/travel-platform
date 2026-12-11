// B2 Hotel moderator operations (HTL-03, HTL-04, HTL-05, HTL-06, HTL-08, HTL-09, HTL-10, HTL-22).
// TypeScript mirrors of the backend response/request shapes documented in docs/api/openapi.yaml.

export type AvailabilityStatus = "AVAILABLE" | "BLOCKED"
export type RoomStatusSegmentStatus = "AVAILABLE" | "BOOKED" | "BLOCKED"

export interface Room {
  _id: string
  hotelId: string
  roomNumber: string
  name: string
  type: string
  beds: number
  maxOccupancy: number
  pricePerNight: string
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface CreateRoomInput {
  roomNumber: string
  name: string
  type: string
  beds: number
  maxOccupancy: number
  pricePerNight: string
}

export interface UpdateRoomInput {
  roomNumber?: string
  name?: string
  type?: string
  beds?: number
  maxOccupancy?: number
  pricePerNight?: string
  isActive?: boolean
}

export interface AvailabilityRange {
  _id: string
  hotelId: string
  roomId: string
  startDate: string // ISO date, inclusive
  endDate: string   // ISO date, exclusive
  status: AvailabilityStatus
}

export interface CreateAvailabilityInput {
  roomId: string
  startDate: string
  endDate: string
  status: AvailabilityStatus
}

export interface UpdateAvailabilityInput {
  availabilityId: string
  startDate?: string
  endDate?: string
  status?: AvailabilityStatus
}

export interface CancellationTier {
  daysBeforeCheckIn: number // integer >= 0
  refundPercentage: number  // 0-100
}

export interface HotelPolicy {
  hotelId: string
  checkInTime: string   // HH:mm
  checkOutTime: string  // HH:mm
  cancellationTiers: CancellationTier[]
  version: number
  isDefault?: boolean
}

export interface UpsertHotelPolicyInput {
  checkInTime: string
  checkOutTime: string
  cancellationTiers: CancellationTier[]
}

export interface Reservation {
  id: string
  bookingReference: string | null
  guest: { id: string; name: string; email?: string | null }
  checkInDate: string   // ISO date
  checkOutDate: string  // ISO date
  status: string
  rooms: { roomId: string; roomNumber: string; name: string }[]
  adultCount: number
  childCount: number
  totalPrice: string    // decimal string
  currency: string
}

export interface PageMeta {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface ReservationsPage {
  items: Reservation[]
  meta: PageMeta
}

export interface RoomStatusSegment {
  status: RoomStatusSegmentStatus
  startDate: string // ISO date
  endDate: string   // ISO date (exclusive)
  bookingReference?: string | null
  bookingStatus?: string
}

export interface RoomStatusViewRoom {
  roomId: string
  roomNumber: string
  name: string
  isActive: boolean
  segments: RoomStatusSegment[]
}

export interface RoomStatusView {
  hotelId: string
  startDate: string
  endDate: string
  rooms: RoomStatusViewRoom[]
}

export interface ApiError {
  status: number
  code: string
  message: string
}

// -------- Reviews (HTL-24 list, HTL-26 reply) --------

/** HotelReviewItemResponseDto: one visible review, from GET /api/hotels/:id/reviews. */
export interface ModeratorReview {
  id: string
  rating: number
  comment?: string
  reply?: { body: string; repliedAt: string }
  createdAt: string
  updatedAt: string
  author: { name: string }
}

/** HotelReviewListResponseDto: newest first, 10 per page. */
export interface ModeratorReviewsPage {
  ratingAverage: number
  ratingCount: number
  items: ModeratorReview[]
  meta: PageMeta
}

/** POST /api/reviews/:id/reply answers the saved review document; only its reply is read. */
export interface ReviewReplyResponse {
  reply?: { body: string; repliedAt: string }
}
