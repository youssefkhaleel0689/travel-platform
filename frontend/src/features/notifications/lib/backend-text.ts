// The backend writes notification messages and default refund reasons in English. These pure
// helpers recognise the fixed formats it uses (copied from backend/src, listed per type below)
// and return a translation key with the values taken out of the text, so the pages can show
// the sentence in the reader's language. A message that does not match its pattern exactly
// returns null and is shown unchanged: never a wrong or half-filled sentence.
//
// Sources (backend, read only):
// - BOOKING_CONFIRMED: payments/payment-settlement.service.ts (settle), with the flight summary
//   from flights/flight-bookings/flight-bookings-port.adapter.ts (summary).
// - BOOKING_CANCELLED: flights/my-bookings/my-flight-bookings.service.ts (cancel),
//   hotel-bookings/hotel-bookings.service.ts (cancel), payments/payment-settlement.service.ts
//   (refundLatePayment, whyNotConfirmed).
// - REFUND_ISSUED: payments/refunds.service.ts (refundNotice).
// - FLIGHT_SCHEDULE_CHANGED: flights/flights/flights.service.ts (notifyScheduleChange).
// - FLIGHT_CANCELLED: flights/flight-cancellation/flight-cancellation.service.ts (notifyAll).
// - ACCOUNT_SUSPENDED, ACCOUNT_REACTIVATED: administration/admin-accounts.service.ts.
// - PROVIDER_SUSPENDED, PROVIDER_REACTIVATED: administration/admin-providers.service.ts (notice).

/** A flight PNR (6 of A-Z without I and O, 2-9) or a hotel reference ("HTL-" + 10 hex). */
const REF = "(HTL-[0-9A-F]{10}|[A-HJ-NP-Z2-9]{6})";
/** Money as the backend writes it: "120.00", then the currency code. */
const MONEY = "(\\d+\\.\\d{2}) ([A-Z]{3})";
const PERCENT = "(\\d+(?:\\.\\d+)?)";
const FLIGHT = "([A-Z0-9]{2}\\d{1,4}[A-Z]?)";
const AIRPORT = "([A-Z]{3})";
const ISO_DATE = "(\\d{4}-\\d{2}-\\d{2})";
const TIME = "(\\d{2}:\\d{2})";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Whole-message regular expression from pieces; the backend's dots and brackets escaped. */
function pattern(source: string): RegExp {
  return new RegExp(`^${source}$`);
}

/** The translation keys under Notifications.body. */
export type BodyKey =
  | "confirmedHotel"
  | "confirmedFlight"
  | "confirmedFlightOne"
  | "confirmedFlightTwo"
  | "cancelledFlight"
  | "cancelledHotelNoRefund"
  | "cancelledHotelRefund"
  | "cancelledHotelRefundFailed"
  | "notConfirmedExpired"
  | "notConfirmedDuplicate"
  | "notConfirmedOther"
  | "refundFareDifference"
  | "refundUnconfirmed"
  | "refundCancellation"
  | "scheduleChanged"
  | "flightCancelled"
  | "flightCancelledReason"
  | "accountSuspended"
  | "accountReactivated"
  | "providerDeactivatedModerator"
  | "providerDeactivatedTraveller"
  | "providerReactivatedModerator"
  | "providerReactivatedTraveller";

/**
 * The values of a template. Money stays as the backend's decimal string with its currency
 * (the page formats it); dates are "YYYY-MM-DD" calendar dates and times "HH:mm", local to the
 * airport, so the page formats them in UTC and the day never shifts.
 */
export type BodyValues = {
  reference?: string;
  amount?: string;
  currency?: string;
  percent?: number;
  passengers?: number;
  flight?: string;
  from?: string;
  to?: string;
  date?: string;
  time?: string;
  flight2?: string;
  from2?: string;
  to2?: string;
  date2?: string;
  time2?: string;
  arriveDate?: string;
  arriveTime?: string;
  /** Provider name or the airline's reason: user content, shown as written. */
  name?: string;
  reason?: string;
  /** Booking kind in "not confirmed" notices. */
  what?: "flight" | "hotel";
  /** How a "not confirmed" notice ends. */
  tail?: "refunding" | "support";
  /** Provider kind in provider notices. */
  kind?: "hotel" | "airline";
};

export type NotificationBody = { key: BodyKey; values: BodyValues };

/** "20 Dec 2026" (the backend's e-ticket format) -> "2026-12-20", or null. */
function isoFromShortDate(day: string, month: string, year: string): string | null {
  const index = MONTHS.indexOf(month);
  if (index < 0) return null;
  return `${year}-${String(index + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

const SEGMENT = `${FLIGHT} ${AIRPORT} to ${AIRPORT} on (\\d{1,2}) (${MONTHS.join("|")}) (\\d{4}), ${TIME}`;

function confirmed(message: string): NotificationBody | null {
  const hotel = pattern(`Your hotel reservation ${REF} is confirmed\\. ${MONEY} was paid\\.`).exec(
    message,
  );
  if (hotel) {
    const [, reference, amount, currency] = hotel;
    return { key: "confirmedHotel", values: { reference, amount, currency } };
  }
  // The adapter leaves the summary out when it could not build it.
  const bare = pattern(`Your flight booking ${REF} is confirmed\\. ${MONEY} was paid\\.`).exec(
    message,
  );
  if (bare) {
    const [, reference, amount, currency] = bare;
    return { key: "confirmedFlight", values: { reference, amount, currency } };
  }
  const flight = pattern(
    `Your flight booking ${REF} is confirmed: (.+); (\\d+) passengers?\\. ${MONEY} was paid\\.`,
  ).exec(message);
  if (!flight) return null;
  const [, reference, summary = "", count = "", amount, currency] = flight;
  const passengers = Number(count);
  // "passenger" for 1, "passengers" otherwise, as the backend writes it.
  if (!message.includes(`; ${count} passenger${passengers === 1 ? "" : "s"}.`)) return null;
  const parts = summary.split(" and ");
  if (parts.length < 1 || parts.length > 2) return null;
  const segments = parts.map((part) => pattern(SEGMENT).exec(part));
  if (segments.some((segment) => segment === null)) return null;
  const read = (match: RegExpExecArray) => {
    const [, flightNumber, from, to, day = "", month = "", year = "", time] = match;
    const date = isoFromShortDate(day, month, year);
    return date ? { flight: flightNumber, from, to, date, time } : null;
  };
  const first = read(segments[0] as RegExpExecArray);
  if (!first) return null;
  const base = { reference, amount, currency, passengers, ...first };
  if (segments.length === 1) return { key: "confirmedFlightOne", values: base };
  const second = read(segments[1] as RegExpExecArray);
  if (!second) return null;
  return {
    key: "confirmedFlightTwo",
    values: {
      ...base,
      flight2: second.flight,
      from2: second.from,
      to2: second.to,
      date2: second.date,
      time2: second.time,
    },
  };
}

const WHAT = "(flight booking|hotel reservation)";
const TAIL = "(Please contact support for your refund\\.|The full amount is being refunded\\.)";

function cancelled(message: string): NotificationBody | null {
  const flight = pattern(`Booking ${REF} was cancelled\\. Refund: ${MONEY} \\(${PERCENT}%\\)\\.`).exec(
    message,
  );
  if (flight) {
    const [, reference, amount, currency, percent] = flight;
    return {
      key: "cancelledFlight",
      values: { reference, amount, currency, percent: Number(percent) },
    };
  }
  const hotelNone = pattern(`Reservation ${REF} was cancelled\\. No refund was due\\.`).exec(message);
  if (hotelNone) return { key: "cancelledHotelNoRefund", values: { reference: hotelNone[1] } };
  const hotelRefund = pattern(
    `Reservation ${REF} was cancelled\\. Refund: ${MONEY} \\(${PERCENT}%\\)\\.`,
  ).exec(message);
  if (hotelRefund) {
    const [, reference, amount, currency, percent] = hotelRefund;
    return {
      key: "cancelledHotelRefund",
      values: { reference, amount, currency, percent: Number(percent) },
    };
  }
  const hotelFailed = pattern(
    `Reservation ${REF} was cancelled\\. Refund of ${MONEY} could not be started; please contact support\\.`,
  ).exec(message);
  if (hotelFailed) {
    const [, reference, amount, currency] = hotelFailed;
    return { key: "cancelledHotelRefundFailed", values: { reference, amount, currency } };
  }

  // A payment that arrived for a booking that could no longer be confirmed.
  const variants: { key: BodyKey; why: string }[] = [
    {
      key: "notConfirmedExpired",
      why: `arrived after your ${WHAT} hold had expired, so it could not be confirmed\\.`,
    },
    {
      key: "notConfirmedDuplicate",
      why: `was not needed: your ${WHAT} is already confirmed by another payment\\.`,
    },
    { key: "notConfirmedOther", why: `could not be applied: your ${WHAT} can no longer be confirmed\\.` },
  ];
  for (const variant of variants) {
    const match = pattern(`Your payment of ${MONEY} ${variant.why} ${TAIL}`).exec(message);
    if (!match) continue;
    const [, amount, currency, what, tail] = match;
    return {
      key: variant.key,
      values: {
        amount,
        currency,
        what: what === "flight booking" ? "flight" : "hotel",
        tail: tail?.startsWith("Please") ? "support" : "refunding",
      },
    };
  }
  return null;
}

function refund(message: string): NotificationBody | null {
  const fare = pattern(
    `${MONEY} is being refunded: the fare difference after your booking moved to a cheaper flight\\.`,
  ).exec(message);
  if (fare) return { key: "refundFareDifference", values: { amount: fare[1], currency: fare[2] } };
  const unconfirmed = pattern(
    `${MONEY} is being refunded in full: this payment could not be applied to your booking\\.`,
  ).exec(message);
  if (unconfirmed) {
    return { key: "refundUnconfirmed", values: { amount: unconfirmed[1], currency: unconfirmed[2] } };
  }
  const cancellation = pattern(
    `${MONEY} is being refunded for your cancelled booking \\(${PERCENT}% of what you paid\\)\\.`,
  ).exec(message);
  if (cancellation) {
    const [, amount, currency, percent] = cancellation;
    return { key: "refundCancellation", values: { amount, currency, percent: Number(percent) } };
  }
  return null;
}

function scheduleChanged(message: string): NotificationBody | null {
  const match = pattern(
    `Flight ${FLIGHT} now departs ${AIRPORT} on ${ISO_DATE} at ${TIME} \\(local time\\) and arrives at ${AIRPORT} on ${ISO_DATE} at ${TIME} \\(local time\\)\\.`,
  ).exec(message);
  if (!match) return null;
  const [, flight, from, date, time, to, arriveDate, arriveTime] = match;
  return { key: "scheduleChanged", values: { flight, from, date, time, to, arriveDate, arriveTime } };
}

function flightCancelled(message: string): NotificationBody | null {
  const head = `Flight ${FLIGHT} on ${ISO_DATE} \\(${AIRPORT} to ${AIRPORT}\\) was cancelled by the airline\\. Booking ${REF} is cancelled and you will be refunded in full\\.`;
  const plain = pattern(head).exec(message);
  if (plain) {
    const [, flight, date, from, to, reference] = plain;
    return { key: "flightCancelled", values: { flight, date, from, to, reference } };
  }
  const withReason = pattern(`${head} Reason: (.+)\\.`).exec(message);
  if (!withReason) return null;
  const [, flight, date, from, to, reference, reason] = withReason;
  return { key: "flightCancelledReason", values: { flight, date, from, to, reference, reason } };
}

const ACCOUNT_REACTIVATED_TEXT =
  "An administrator reactivated your account. You can sign in and use it again.";

const ACCOUNT_SUSPENDED_TEXT =
  "An administrator suspended your account. You cannot sign in until it is reactivated. Existing bookings remain valid.";

function provider(message: string, deactivated: boolean): NotificationBody | null {
  const kindOf = (what: string | undefined) => (what === "Its rooms" ? "hotel" : "airline");
  if (deactivated) {
    const moderator = pattern(
      "An administrator deactivated (.+)\\. (Its rooms|Its flights) are hidden from search and cannot be booked until it is reactivated\\. Confirmed bookings remain valid\\.",
    ).exec(message);
    if (moderator) {
      return {
        key: "providerDeactivatedModerator",
        values: { name: moderator[1], kind: kindOf(moderator[2]) },
      };
    }
    const traveller = pattern(
      "(.+) has been deactivated by an administrator and takes no new bookings\\. Your confirmed booking remains valid\\.",
    ).exec(message);
    return traveller ? { key: "providerDeactivatedTraveller", values: { name: traveller[1] } } : null;
  }
  const moderator = pattern(
    "An administrator reactivated (.+)\\. (Its rooms|Its flights) can be searched and booked again\\.",
  ).exec(message);
  if (moderator) {
    return {
      key: "providerReactivatedModerator",
      values: { name: moderator[1], kind: kindOf(moderator[2]) },
    };
  }
  const traveller = pattern(
    "(.+) is active again\\. Your confirmed booking remains valid\\.",
  ).exec(message);
  return traveller ? { key: "providerReactivatedTraveller", values: { name: traveller[1] } } : null;
}

/**
 * The translated template for a notification's message, or null when the message is not in
 * one of the backend's known formats for its type (then the page shows it unchanged).
 */
export function notificationBody(type: string, message: string): NotificationBody | null {
  switch (type) {
    case "BOOKING_CONFIRMED":
      return confirmed(message);
    case "BOOKING_CANCELLED":
      return cancelled(message);
    case "REFUND_ISSUED":
      return refund(message);
    case "FLIGHT_SCHEDULE_CHANGED":
      return scheduleChanged(message);
    case "FLIGHT_CANCELLED":
      return flightCancelled(message);
    case "ACCOUNT_SUSPENDED":
      return message === ACCOUNT_SUSPENDED_TEXT ? { key: "accountSuspended", values: {} } : null;
    case "ACCOUNT_REACTIVATED":
      return message === ACCOUNT_REACTIVATED_TEXT ? { key: "accountReactivated", values: {} } : null;
    case "PROVIDER_SUSPENDED":
      return provider(message, true);
    case "PROVIDER_REACTIVATED":
      return provider(message, false);
    default:
      return null;
  }
}

/** The translation keys under Refund.reasons. */
export type RefundReasonKey =
  | "cancelledByYou"
  | "cancelledByAirline"
  | "lowerFare"
  | "changeNotApplied"
  | "paymentTooLate";

/**
 * A refund reason the backend wrote itself (a default when nobody typed one) as a translation
 * key, or null for a reason someone typed, which is shown as written. Sources:
 * hotel-bookings.service.ts ("User cancellation"), my-flight-bookings.service.ts ("Cancelled by
 * the passenger"), flight-cancellation.service.ts ("Flight cancelled by the airline"),
 * change-flight.service.ts (lower fare, change not applied), payment-settlement.service.ts
 * (payment after the booking could no longer be confirmed).
 */
export function refundReason(
  reason: string,
): { key: RefundReasonKey; values: { flight?: string } } | null {
  switch (reason) {
    case "User cancellation":
    case "Cancelled by the passenger":
      return { key: "cancelledByYou", values: {} };
    case "Flight cancelled by the airline":
      return { key: "cancelledByAirline", values: {} };
    case "A paid flight change could no longer be applied":
      return { key: "changeNotApplied", values: {} };
  }
  const lowerFare = pattern(`Changed to flight ${FLIGHT} at a lower fare`).exec(reason);
  if (lowerFare) return { key: "lowerFare", values: { flight: lowerFare[1] } };
  if (pattern("Payment succeeded after the booking could no longer be confirmed \\([A-Z_]+\\)").test(reason)) {
    return { key: "paymentTooLate", values: {} };
  }
  return null;
}
