// Response and request shapes of the hotel endpoints the traveller pages use, copied from
// docs/api/openapi.yaml (the DTO names are kept so each type can be found there). Optional
// fields stay optional and nullable fields stay `| null`, exactly as the schemas say. Money is
// always a decimal string: the browser shows it but never calculates with it.

import type { Page, PageMeta } from "@/lib/api";
import type { BookingStatus } from "@/lib/booking-status";

// ---------------------------------------------------------------- enums

/** HotelSearchDto.sortBy */
export const HOTEL_SORT_FIELDS = ["price", "rating"] as const;
export type HotelSortField = (typeof HOTEL_SORT_FIELDS)[number];

/** HotelSearchDto.sortOrder */
export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

/** HotelResponseDto.status */
export const HOTEL_STATUSES = ["ACTIVE", "DEACTIVATED"] as const;
export type HotelStatus = (typeof HOTEL_STATUSES)[number];

/** HotelPhotoResponseDto.mimeType, HotelSearchPhotoDto.mimeType */
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png"] as const;
export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number];

/** AssignedGuestDto.type, HotelBookingGuestResponseDto.type */
export const GUEST_TYPES = ["ADULT", "CHILD"] as const;
export type GuestType = (typeof GUEST_TYPES)[number];

/** GET /api/hotel-bookings `group`, HotelBookingListResponseDto.group */
export const BOOKING_GROUPS = ["UPCOMING", "PAST", "CANCELLED"] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];

/** HotelReviewResponseDto.moderationState */
export const REVIEW_MODERATION_STATES = ["VISIBLE", "HIDDEN", "DELETED"] as const;
export type ReviewModerationState = (typeof REVIEW_MODERATION_STATES)[number];

// HotelBookingResponseDto.status is the shared booking lifecycle (GEN-11): PENDING_PAYMENT,
// CONFIRMED, COMPLETED, EXPIRED, CANCELLED. It lives in src/lib/booking-status.ts, which
// mirrors the backend enum, so it is re-exported here instead of being copied.
export { BOOKING_STATUSES, type BookingStatus } from "@/lib/booking-status";

// ---------------------------------------------------------------- reference data

/** CityDto: `id` is the seeded slug, e.g. "cairo" (GEN-12). */
export type City = { id: string; name: string; countryId: string };

/** CountryDto: `id` is the country code, e.g. "EG" (GEN-12). */
export type Country = { id: string; name: string; currency: string };

// ---------------------------------------------------------------- search (HTL-11, HTL-12)

/** HotelSearchPhotoDto: the first photo of a hotel. `url` is relative: see hotelPhotoSrc. */
export type HotelSearchPhoto = {
  _id: string;
  url: string;
  mimeType: PhotoMimeType;
  sizeBytes: number;
  /** Only on photos stored before MediaService (GEN-08). */
  storageKey?: string;
};

/** HotelSearchItemDto */
export type HotelSearchItem = {
  hotelId: string;
  name: string;
  address: string;
  cityId: string;
  countryId: string;
  starClass: number;
  /** Absent when the hotel has no photos. */
  photo?: HotelSearchPhoto;
  /** null when the hotel has no reviews yet (see hasRating in ./format). */
  ratingAverage: number | null;
  ratingCount: number;
  /** Nightly price of the cheapest qualifying room, decimal string (PAY-04). */
  pricePerNight: string;
  freeRoomCount: number;
  /** Map position (HTL-02); null when the hotel has none. */
  location: HotelLocation | null;
};

/** HotelLocationDto: a hotel's map position. */
export type HotelLocation = { latitude: number; longitude: number };

/**
 * HotelSearchResponseDto: a Page of hotels plus the stay. checkInDate, checkOutDate,
 * guestCount and roomCount are absent when the destination has no active hotel at all.
 */
export type HotelSearchResponse = Page<HotelSearchItem> & {
  /** UTC midnight, e.g. "2026-12-20T00:00:00.000Z". */
  checkInDate?: string;
  checkOutDate?: string;
  nights: number;
  guestCount?: number;
  roomCount?: number;
};

// ---------------------------------------------------------------- hotel details (HTL-02)

/** HotelPhotoResponseDto. `url` is relative: see hotelPhotoSrc. */
export type HotelPhoto = {
  id: string;
  url: string;
  mimeType: PhotoMimeType;
  sizeBytes: number;
};

/** HotelResponseDto */
export type Hotel = {
  id: string;
  name: string;
  address: string;
  cityId: string;
  countryId: string;
  description: string;
  starClass: number;
  status: HotelStatus;
  deactivatedAt: string | null;
  /** Average of VISIBLE reviews; null while unrated. */
  ratingAverage: number | null;
  ratingCount: number;
  photos: HotelPhoto[];
  amenities: string[];
  createdAt: string;
  updatedAt: string;
};

/** HotelPolicyTierResponseDto */
export type HotelPolicyTier = { daysBeforeCheckIn: number; refundPercentage: number };

/**
 * HotelPolicyResponseDto: the configured policy, or the defaults (isDefault: true, version 0,
 * no tiers, check-in 14:00, check-out 12:00) when the hotel has none yet.
 */
export type HotelPolicy = {
  /** Absent for the defaults. */
  _id?: string;
  hotelId: string;
  /** Largest daysBeforeCheckIn first. Empty for the defaults. */
  cancellationTiers: HotelPolicyTier[];
  /** Hotel-local "HH:mm". */
  checkInTime: string;
  checkOutTime: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  version: number;
  /** true only for the defaults; absent on a configured policy. */
  isDefault?: boolean;
};

/** HotelReviewReplyResponseDto */
export type HotelReviewReply = { body: string; repliedAt: string };

/** HotelReviewAuthorResponseDto: "Deleted user" for a deactivated or missing account (ACC-12). */
export type HotelReviewAuthor = { name: string };

/** HotelReviewItemResponseDto */
export type HotelReviewItem = {
  id: string;
  rating: number;
  /** Absent when the guest left a rating without a comment. */
  comment?: string;
  /** Absent when the hotel has not replied. */
  reply?: HotelReviewReply;
  createdAt: string;
  updatedAt: string;
  author: HotelReviewAuthor;
};

/**
 * HotelReviewListResponseDto (HTL-24): visible reviews, newest first. ratingAverage is 0 (not
 * null) for an unrated hotel, unlike search and HotelResponseDto: check ratingCount instead.
 */
export type HotelReviewList = Page<HotelReviewItem> & {
  ratingAverage: number;
  ratingCount: number;
};

/** AvailableRoomResponseDto */
export type AvailableRoom = {
  roomId: string;
  roomNumber: string;
  name: string;
  /** Free text set by the hotel (e.g. DOUBLE, SUITE), not an enum. */
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: string;
  nights: number;
  /** pricePerNight x nights, computed by the backend (PAY-04). */
  totalStayPrice: string;
};

/** AvailableRoomsResponseDto (HTL-15): not paginated, cheapest first. */
export type AvailableRooms = {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  rooms: AvailableRoom[];
};

// ---------------------------------------------------------------- booking (HTL-16 to HTL-21)

/** AssignedGuestDto. `age` is required for CHILD (0-17); see ./guests. */
export type AssignedGuestInput = { type: GuestType; fullName?: string; age?: number };

/** RoomSelectionDto */
export type RoomSelectionInput = { roomId: string; assignedGuests: AssignedGuestInput[] };

/** CreateHotelBookingDto: the body of POST /api/hotel-bookings. Dates are "YYYY-MM-DD". */
export type CreateHotelBookingRequest = {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
  rooms: RoomSelectionInput[];
};

/** HotelBookingGuestResponseDto */
export type HotelBookingGuest = { type: GuestType; fullName?: string; age?: number };

/** HotelBookingRoomResponseDto: the room as it was at booking time. */
export type HotelBookingRoom = {
  roomId: string;
  roomNumberSnapshot: string;
  roomNameSnapshot: string;
  roomTypeSnapshot: string;
  bedsSnapshot: number;
  maxOccupancySnapshot: number;
  pricePerNightSnapshot: string;
  assignedGuests: HotelBookingGuest[];
  nights: number;
  lineTotal: string;
};

/** HotelBookingPolicySnapshotResponseDto: the policy as it was at booking time. */
export type HotelBookingPolicySnapshot = {
  policyVersion: number;
  checkInTime: string;
  checkOutTime: string;
  cancellationTiers: HotelPolicyTier[];
};

/** HotelBookingCancellationResponseDto */
export type HotelBookingCancellation = {
  cancelledBy: string;
  reason?: string;
  refundPercentage: number;
  /** "0.00" when no refund was due. */
  refundAmount: string;
  refundId?: string;
  /** true when the refund could not be started: never say money is on its way. */
  refundFailed?: boolean;
  cancelledAt: string;
};

/**
 * HotelBookingResponseDto: the booking document, returned by POST /api/hotel-bookings and by
 * cancel. The id is `_id`, and there is no `hotel` here (see HotelBookingWithHotel).
 */
export type HotelBooking = {
  _id: string;
  userId: string;
  hotelId: string;
  /** Only after payment: CONFIRMED, COMPLETED and CANCELLED. */
  bookingReference?: string;
  checkInDate: string;
  checkOutDate: string;
  roomsSnapshot: HotelBookingRoom[];
  adultCount: number;
  childCount: number;
  totalPrice: string;
  currency: string;
  status: BookingStatus;
  /** PENDING_PAYMENT and EXPIRED only. */
  holdExpiresAt?: string;
  policySnapshot: HotelBookingPolicySnapshot;
  /** Not set by the current backend: the acceptance is stored on the Payment. */
  policyAcceptanceId?: string;
  paymentId?: string;
  /** CANCELLED only. */
  cancellation?: HotelBookingCancellation;
  confirmedAt?: string;
  completedAt?: string;
  expiredAt?: string;
  createdAt: string;
  updatedAt: string;
};

/** HotelBookingHotelResponseDto */
export type HotelBookingHotel = { id: string; name: string; address: string };

/** HotelBookingWithHotelResponseDto: list items and GET /api/hotel-bookings/{id}. */
export type HotelBookingWithHotel = HotelBooking & {
  /** Absent only when the hotel document no longer exists. */
  hotel?: HotelBookingHotel;
};

/** HotelBookingCountsResponseDto */
export type HotelBookingCounts = { upcoming: number; past: number; cancelled: number };

/** HotelBookingListResponseDto (HTL-20) */
export type HotelBookingList = Page<HotelBookingWithHotel> & {
  group: BookingGroup;
  counts: HotelBookingCounts;
};

/** HotelBookingCancellationPreviewResponseDto (HTL-21): nothing is cancelled. */
export type HotelBookingCancellationPreview = {
  bookingId: string;
  bookingReference: string;
  daysBeforeCheckIn: number;
  refundPercentage: number;
  totalPrice: string;
  refundAmount: string;
  currency: string;
};

/** CancelBookingDto: `confirm` must be true (GEN-03). */
export type CancelBookingRequest = { confirm: true; reason?: string };

// ---------------------------------------------------------------- reviews (HTL-23)

/** CreateHotelReviewDto */
export type CreateHotelReviewRequest = { rating: number; comment?: string };

/** UpdateHotelReviewDto: at least one of the two (the backend answers "Nothing to update"). */
export type UpdateHotelReviewRequest = { rating?: number; comment?: string };

/** HotelReviewModeratorReplyResponseDto */
export type HotelReviewModeratorReply = { body: string; moderatorId: string; repliedAt: string };

/**
 * HotelReviewResponseDto: the review document returned by create, update and
 * GET /api/hotel-bookings/{id}/review. Create and update always answer VISIBLE; the GET can
 * answer HIDDEN or DELETED too, after a moderator acted (GEN-10).
 */
export type HotelReview = {
  _id: string;
  hotelId: string;
  userId: string;
  bookingId: string;
  rating: number;
  comment?: string;
  moderationState: ReviewModerationState;
  hiddenAt?: string | null;
  hiddenBy?: string | null;
  reply?: HotelReviewModeratorReply;
  createdAt: string;
  updatedAt: string;
};

/** HotelReviewDeleteResponseDto */
export type HotelReviewDeleteResult = { deleted: boolean; id: string };

/** PageMetaDto, re-exported for the pages' pagers. */
export type { PageMeta };
