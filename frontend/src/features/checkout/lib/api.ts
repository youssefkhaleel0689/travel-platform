// Calls of the shared checkout (PAY-01, PAY-02, PAY-04) and the refund page (PAY-03). They
// run on the traveller's own cookie, so they run in the browser (Client Components).
//
// The browser never decides that a booking is paid: Stripe's verified webhook confirms it on
// the backend, and this page only reads the result back (GET booking, GET payment).

import { apiFetch } from "@/lib/api";

export const CHECKOUT_TYPES = ["FLIGHT", "HOTEL"] as const;
export type CheckoutType = (typeof CHECKOUT_TYPES)[number];

/** What the checkout shows about the booking, the same for flights and hotels. */
export type CheckoutBooking = {
  id: string;
  type: CheckoutType;
  status: string;
  /** End of the 10-minute hold, while the booking is PENDING_PAYMENT. */
  holdExpiresAt: string | null;
  /** Set once the payment confirmed the booking. */
  reference: string | null;
  /** Decimal string (PAY-04). */
  total: string;
  currency: string;
  flight?: {
    flightNumbers: string[];
    departureAtUtc: string;
    passengers: number;
    freeBaggageCount: number | null;
    maxBagWeightKg: number | null;
  };
  hotel?: {
    name: string | null;
    checkInDate: string;
    checkOutDate: string;
    guests: number;
  };
};

type FlightBookingResponse = {
  id: string;
  status: string;
  holdExpiresAt?: string | null;
  bookingReference?: string | null;
  segments: {
    flightNumber: string;
    departureAtUtc: string;
    freeBaggageCount?: number | null;
    maxBagWeightKg?: number | null;
  }[];
  passengers: unknown[];
  price: { total: string; currency: string };
};

type HotelBookingResponse = {
  _id: string;
  status: string;
  holdExpiresAt?: string | null;
  bookingReference?: string | null;
  checkInDate: string;
  checkOutDate: string;
  adultCount: number;
  childCount?: number | null;
  totalPrice: string;
  currency: string;
  hotel?: { name?: string | null } | null;
};

/** GET /api/flight-bookings/:id or /api/hotel-bookings/:id, reduced to what checkout shows. */
export async function getCheckoutBooking(type: CheckoutType, id: string): Promise<CheckoutBooking> {
  const path = encodeURIComponent(id);
  if (type === "FLIGHT") {
    const booking = await apiFetch<FlightBookingResponse>(`/api/flight-bookings/${path}`);
    const first = booking.segments[0];
    return {
      id: booking.id,
      type,
      status: booking.status,
      holdExpiresAt: booking.holdExpiresAt ?? null,
      reference: booking.bookingReference ?? null,
      total: booking.price.total,
      currency: booking.price.currency,
      flight: {
        flightNumbers: booking.segments.map((segment) => segment.flightNumber),
        departureAtUtc: first?.departureAtUtc ?? "",
        passengers: booking.passengers.length,
        freeBaggageCount: first?.freeBaggageCount ?? null,
        maxBagWeightKg: first?.maxBagWeightKg ?? null,
      },
    };
  }
  const booking = await apiFetch<HotelBookingResponse>(`/api/hotel-bookings/${path}`);
  return {
    id: booking._id,
    type,
    status: booking.status,
    holdExpiresAt: booking.holdExpiresAt ?? null,
    reference: booking.bookingReference ?? null,
    total: booking.totalPrice,
    currency: booking.currency,
    hotel: {
      name: booking.hotel?.name ?? null,
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      guests: booking.adultCount + (booking.childCount ?? 0),
    },
  };
}

export type CancellationTier = {
  /** Flights count days before departure, hotels days before check-in. */
  days: number;
  refundPercentage: number;
};

/** The terms the booking carries, as the policies endpoint sends them (PAY-02). */
export type BookingPolicies = {
  policyVersion: number;
  accepted: boolean;
  acceptedAt: string | null;
  cancellationTiers: CancellationTier[];
  /** Airlines only. */
  extraBagPrice: string | null;
  maxExtraBagsPerPassenger: number | null;
  /** Hotels only, "14:00". */
  checkInTime: string | null;
  checkOutTime: string | null;
};

type PoliciesResponse = {
  policyVersion: number;
  accepted: boolean;
  acceptedAt?: string | null;
  policySnapshot: Record<string, unknown>;
};

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function stringOrNull(value: unknown): string | null {
  if (typeof value === "string" && value !== "") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function readTiers(value: unknown): CancellationTier[] {
  if (!Array.isArray(value)) return [];
  const tiers: CancellationTier[] = [];
  for (const raw of value) {
    if (typeof raw !== "object" || raw === null) continue;
    const tier = raw as Record<string, unknown>;
    const days = numberOrNull(tier.daysBeforeDeparture ?? tier.daysBeforeCheckIn);
    const refundPercentage = numberOrNull(tier.refundPercentage);
    if (days !== null && refundPercentage !== null) tiers.push({ days, refundPercentage });
  }
  // Furthest ahead first: the order a traveller reads a refund table in.
  return tiers.sort((a, b) => b.days - a.days);
}

const bookingPath = (type: CheckoutType, id: string) =>
  `/api/bookings/${type.toLowerCase()}/${encodeURIComponent(id)}`;

/** GET /api/bookings/:type/:id/policies (PAY-02): the terms taken when the booking was made. */
export async function getPolicies(type: CheckoutType, id: string): Promise<BookingPolicies> {
  const response = await apiFetch<PoliciesResponse>(`${bookingPath(type, id)}/policies`);
  const snapshot = response.policySnapshot ?? {};
  return {
    policyVersion: response.policyVersion,
    accepted: response.accepted,
    acceptedAt: response.acceptedAt ?? null,
    cancellationTiers: readTiers(snapshot.cancellationTiers),
    extraBagPrice: stringOrNull(snapshot.extraBagPrice),
    maxExtraBagsPerPassenger: numberOrNull(snapshot.maxExtraBagsPerPassenger),
    checkInTime: stringOrNull(snapshot.checkInTime),
    checkOutTime: stringOrNull(snapshot.checkOutTime),
  };
}

/** POST /api/bookings/:type/:id/accept-policies: only for the version that was shown. */
export function acceptPolicies(type: CheckoutType, id: string, policyVersion: number) {
  return apiFetch<{ id: string; acceptedAt: string }>(`${bookingPath(type, id)}/accept-policies`, {
    method: "POST",
    body: JSON.stringify({ accepted: true, policyVersion }),
  });
}

export const PAYMENT_STATUSES = [
  "REQUIRES_PAYMENT_METHOD",
  "PROCESSING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** PaymentDto; PaymentIntentDto adds clientSecret. */
export type Payment = {
  id: string;
  bookingType: CheckoutType;
  bookingId: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
  attempt: number;
  failureMessage?: string | null;
  createdAt: string;
};

export type PaymentIntent = Payment & {
  /** For Stripe Elements; null once the attempt is finished. */
  clientSecret?: string | null;
};

/**
 * POST /api/payments (PAY-01): opens a payment attempt for the booking, or returns the one
 * still open. The amount comes from the booking on the backend, never from here.
 */
export function startPayment(type: CheckoutType, bookingId: string) {
  return apiFetch<PaymentIntent>("/api/payments", {
    method: "POST",
    body: JSON.stringify({ bookingType: type, bookingId }),
  });
}

/** POST /api/payments/:id/retry: a fresh attempt after a failed one, or the open one as is. */
export function retryPayment(paymentId: string) {
  return apiFetch<PaymentIntent>(`/api/payments/${encodeURIComponent(paymentId)}/retry`, {
    method: "POST",
  });
}

/** GET /api/payments/:id: refreshed from Stripe on each read, so a late webhook is not missed. */
export function getPayment(paymentId: string) {
  return apiFetch<Payment>(`/api/payments/${encodeURIComponent(paymentId)}`);
}

export const REFUND_STATUSES = ["PENDING", "REFUNDED", "FAILED"] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

/** RefundDto (PAY-03) */
export type Refund = {
  id: string;
  bookingType: CheckoutType;
  bookingId: string;
  paymentId: string;
  amount: string;
  currency: string;
  status: RefundStatus;
  cancelledBy?: "USER" | "PROVIDER" | "SYSTEM" | null;
  kind?: "CANCELLATION" | "FARE_DIFFERENCE" | "UNCONFIRMED_PAYMENT" | null;
  reason?: string | null;
  refundPercentage?: number | null;
  requestedAt: string;
  completedAt?: string | null;
  failureMessage?: string | null;
};

/** GET /api/refunds/:id: the traveller's own refund (an admin may read any). */
export function getRefund(id: string) {
  return apiFetch<Refund>(`/api/refunds/${encodeURIComponent(id)}`);
}

/** POST /api/refunds/:id/retry: admins only, for a FAILED refund. */
export function retryRefund(id: string) {
  return apiFetch<Refund>(`/api/refunds/${encodeURIComponent(id)}/retry`, { method: "POST" });
}
