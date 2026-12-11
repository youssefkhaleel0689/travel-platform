// Unit tests for the backend-text helpers (notification bodies and refund reasons). Every
// message below is built exactly as the backend builds it (the file is named next to it);
// a changed or unknown message must return null. Run with `npm test`.

import { test } from "node:test";
import assert from "node:assert/strict";
import { notificationBody, refundReason } from "./backend-text.ts";

test("BOOKING_CONFIRMED, hotel (payment-settlement.service.ts, no summary)", () => {
  assert.deepEqual(
    notificationBody(
      "BOOKING_CONFIRMED",
      "Your hotel reservation HTL-8F2A19C04B is confirmed. 450.00 USD was paid.",
    ),
    {
      key: "confirmedHotel",
      values: { reference: "HTL-8F2A19C04B", amount: "450.00", currency: "USD" },
    },
  );
});

test("BOOKING_CONFIRMED, flight with the port adapter's summary: one and two segments", () => {
  assert.deepEqual(
    notificationBody(
      "BOOKING_CONFIRMED",
      "Your flight booking K7P2QX is confirmed: KD100 CAI to DXB on 20 Dec 2026, 08:30; 1 passenger. 223.00 USD was paid.",
    ),
    {
      key: "confirmedFlightOne",
      values: {
        reference: "K7P2QX",
        amount: "223.00",
        currency: "USD",
        passengers: 1,
        flight: "KD100",
        from: "CAI",
        to: "DXB",
        date: "2026-12-20",
        time: "08:30",
      },
    },
  );
  const two = notificationBody(
    "BOOKING_CONFIRMED",
    "Your flight booking K7P2QX is confirmed: KD100 CAI to DXB on 20 Dec 2026, 08:30 and KD101 DXB to CAI on 7 Jan 2027, 16:00; 3 passengers. 1200.50 EUR was paid.",
  );
  assert.equal(two?.key, "confirmedFlightTwo");
  assert.deepEqual(
    [two?.values.passengers, two?.values.flight2, two?.values.date2, two?.values.time2],
    [3, "KD101", "2027-01-07", "16:00"],
  );
  // "1 passengers" is not what the backend writes: no template.
  assert.equal(
    notificationBody(
      "BOOKING_CONFIRMED",
      "Your flight booking K7P2QX is confirmed: KD100 CAI to DXB on 20 Dec 2026, 08:30; 1 passengers. 223.00 USD was paid.",
    ),
    null,
  );
  // Without the summary (the adapter could not build it): the short template.
  assert.deepEqual(
    notificationBody(
      "BOOKING_CONFIRMED",
      "Your flight booking K7P2QX is confirmed. 223.00 USD was paid.",
    ),
    { key: "confirmedFlight", values: { reference: "K7P2QX", amount: "223.00", currency: "USD" } },
  );
  // A summary in another shape is not guessed at.
  assert.equal(
    notificationBody(
      "BOOKING_CONFIRMED",
      "Your flight booking K7P2QX is confirmed: KD100 from Cairo; 1 passenger. 223.00 USD was paid.",
    ),
    null,
  );
});

test("BOOKING_CANCELLED: flight (my-flight-bookings) and the three hotel endings", () => {
  assert.deepEqual(
    notificationBody("BOOKING_CANCELLED", "Booking K7P2QX was cancelled. Refund: 111.50 USD (50%)."),
    {
      key: "cancelledFlight",
      values: { reference: "K7P2QX", amount: "111.50", currency: "USD", percent: 50 },
    },
  );
  assert.deepEqual(
    notificationBody("BOOKING_CANCELLED", "Reservation HTL-8F2A19C04B was cancelled. No refund was due."),
    { key: "cancelledHotelNoRefund", values: { reference: "HTL-8F2A19C04B" } },
  );
  assert.deepEqual(
    notificationBody(
      "BOOKING_CANCELLED",
      "Reservation HTL-8F2A19C04B was cancelled. Refund: 225.00 USD (50%).",
    ),
    {
      key: "cancelledHotelRefund",
      values: { reference: "HTL-8F2A19C04B", amount: "225.00", currency: "USD", percent: 50 },
    },
  );
  assert.deepEqual(
    notificationBody(
      "BOOKING_CANCELLED",
      "Reservation HTL-8F2A19C04B was cancelled. Refund of 225.00 USD could not be started; please contact support.",
    ),
    {
      key: "cancelledHotelRefundFailed",
      values: { reference: "HTL-8F2A19C04B", amount: "225.00", currency: "USD" },
    },
  );
  // A booking without a reference ("Booking  was cancelled") falls back.
  assert.equal(
    notificationBody("BOOKING_CANCELLED", "Booking  was cancelled. Refund: 0.00 USD (0%)."),
    null,
  );
});

test("BOOKING_CANCELLED: payment after the booking could not be confirmed (payment-settlement)", () => {
  assert.deepEqual(
    notificationBody(
      "BOOKING_CANCELLED",
      "Your payment of 223.00 USD arrived after your flight booking hold had expired, so it could not be confirmed. The full amount is being refunded.",
    ),
    {
      key: "notConfirmedExpired",
      values: { amount: "223.00", currency: "USD", what: "flight", tail: "refunding" },
    },
  );
  assert.deepEqual(
    notificationBody(
      "BOOKING_CANCELLED",
      "Your payment of 450.00 USD was not needed: your hotel reservation is already confirmed by another payment. Please contact support for your refund.",
    ),
    {
      key: "notConfirmedDuplicate",
      values: { amount: "450.00", currency: "USD", what: "hotel", tail: "support" },
    },
  );
  assert.equal(
    notificationBody(
      "BOOKING_CANCELLED",
      "Your payment of 450.00 USD could not be applied: your hotel reservation can no longer be confirmed. The full amount is being refunded.",
    )?.key,
    "notConfirmedOther",
  );
});

test("REFUND_ISSUED: the three kinds (refunds.service.ts refundNotice)", () => {
  assert.deepEqual(
    notificationBody(
      "REFUND_ISSUED",
      "40.00 USD is being refunded: the fare difference after your booking moved to a cheaper flight.",
    ),
    { key: "refundFareDifference", values: { amount: "40.00", currency: "USD" } },
  );
  assert.deepEqual(
    notificationBody(
      "REFUND_ISSUED",
      "223.00 USD is being refunded in full: this payment could not be applied to your booking.",
    ),
    { key: "refundUnconfirmed", values: { amount: "223.00", currency: "USD" } },
  );
  assert.deepEqual(
    notificationBody(
      "REFUND_ISSUED",
      "111.50 USD is being refunded for your cancelled booking (50% of what you paid).",
    ),
    { key: "refundCancellation", values: { amount: "111.50", currency: "USD", percent: 50 } },
  );
});

test("FLIGHT_SCHEDULE_CHANGED (flights.service.ts notifyScheduleChange)", () => {
  assert.deepEqual(
    notificationBody(
      "FLIGHT_SCHEDULE_CHANGED",
      "Flight KD100 now departs CAI on 2026-12-20 at 09:15 (local time) and arrives at DXB on 2026-12-20 at 13:40 (local time).",
    ),
    {
      key: "scheduleChanged",
      values: {
        flight: "KD100",
        from: "CAI",
        date: "2026-12-20",
        time: "09:15",
        to: "DXB",
        arriveDate: "2026-12-20",
        arriveTime: "13:40",
      },
    },
  );
});

test("FLIGHT_CANCELLED, with and without the airline's reason (flight-cancellation.service.ts)", () => {
  const head =
    "Flight KD100 on 2026-12-20 (CAI to DXB) was cancelled by the airline. Booking K7P2QX is cancelled and you will be refunded in full.";
  assert.deepEqual(notificationBody("FLIGHT_CANCELLED", head), {
    key: "flightCancelled",
    values: { flight: "KD100", date: "2026-12-20", from: "CAI", to: "DXB", reference: "K7P2QX" },
  });
  assert.deepEqual(notificationBody("FLIGHT_CANCELLED", `${head} Reason: Technical issue.`), {
    key: "flightCancelledReason",
    values: {
      flight: "KD100",
      date: "2026-12-20",
      from: "CAI",
      to: "DXB",
      reference: "K7P2QX",
      reason: "Technical issue",
    },
  });
});

test("ACCOUNT_SUSPENDED (admin-accounts.service.ts): the fixed sentence only", () => {
  assert.deepEqual(
    notificationBody(
      "ACCOUNT_SUSPENDED",
      "An administrator suspended your account. You cannot sign in until it is reactivated. Existing bookings remain valid.",
    ),
    { key: "accountSuspended", values: {} },
  );
  assert.equal(notificationBody("ACCOUNT_SUSPENDED", "Your account was suspended."), null);
});

test("ACCOUNT_REACTIVATED (admin-accounts.service.ts): the fixed sentence only", () => {
  assert.deepEqual(
    notificationBody(
      "ACCOUNT_REACTIVATED",
      "An administrator reactivated your account. You can sign in and use it again.",
    ),
    { key: "accountReactivated", values: {} },
  );
  assert.equal(notificationBody("ACCOUNT_REACTIVATED", "Your account is back."), null);
});

test("PROVIDER_SUSPENDED and PROVIDER_REACTIVATED, moderator and traveller (admin-providers)", () => {
  assert.deepEqual(
    notificationBody(
      "PROVIDER_SUSPENDED",
      "An administrator deactivated Nile View Hotel. Its rooms are hidden from search and cannot be booked until it is reactivated. Confirmed bookings remain valid.",
    ),
    { key: "providerDeactivatedModerator", values: { name: "Nile View Hotel", kind: "hotel" } },
  );
  assert.deepEqual(
    notificationBody(
      "PROVIDER_SUSPENDED",
      "Kemet Air has been deactivated by an administrator and takes no new bookings. Your confirmed booking remains valid.",
    ),
    { key: "providerDeactivatedTraveller", values: { name: "Kemet Air" } },
  );
  assert.deepEqual(
    notificationBody(
      "PROVIDER_REACTIVATED",
      "An administrator reactivated Kemet Air. Its flights can be searched and booked again.",
    ),
    { key: "providerReactivatedModerator", values: { name: "Kemet Air", kind: "airline" } },
  );
  assert.deepEqual(
    notificationBody(
      "PROVIDER_REACTIVATED",
      "Nile View Hotel is active again. Your confirmed booking remains valid.",
    ),
    { key: "providerReactivatedTraveller", values: { name: "Nile View Hotel" } },
  );
});

test("a changed message, a message under the wrong type, or an unknown type returns null", () => {
  assert.equal(
    notificationBody("REFUND_ISSUED", "111.50 USD is being refunded for your cancelled booking."),
    null,
  );
  assert.equal(
    notificationBody("REFUND_ISSUED", "Booking K7P2QX was cancelled. Refund: 111.50 USD (50%)."),
    null,
  );
  assert.equal(
    notificationBody("FLIGHT_SCHEDULE_CHANGED", "Flight KD100 now departs CAI tomorrow."),
    null,
  );
  assert.equal(notificationBody("SOMETHING_NEW", "Anything."), null);
});

test("refundReason: the backend's own default reasons get a key; typed reasons do not", () => {
  assert.deepEqual(refundReason("User cancellation"), { key: "cancelledByYou", values: {} });
  assert.deepEqual(refundReason("Cancelled by the passenger"), {
    key: "cancelledByYou",
    values: {},
  });
  assert.deepEqual(refundReason("Flight cancelled by the airline"), {
    key: "cancelledByAirline",
    values: {},
  });
  assert.deepEqual(refundReason("A paid flight change could no longer be applied"), {
    key: "changeNotApplied",
    values: {},
  });
  assert.deepEqual(refundReason("Changed to flight KD102 at a lower fare"), {
    key: "lowerFare",
    values: { flight: "KD102" },
  });
  assert.deepEqual(
    refundReason("Payment succeeded after the booking could no longer be confirmed (HOLD_EXPIRED)"),
    { key: "paymentTooLate", values: {} },
  );
  assert.equal(refundReason("My plans changed"), null);
  assert.equal(refundReason("user cancellation"), null);
});
