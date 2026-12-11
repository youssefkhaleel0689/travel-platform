// Unit tests for the traveller dashboard's pure helpers (PR 14). Run with `npm test` (Node's
// built-in test runner strips the TypeScript types of dashboard-model.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  itineraryEndDate,
  pickNextFlight,
  pickOpenHold,
  relativeTimeBucket,
  shelfItems,
  splitReferences,
  stayRows,
  timelineDays,
  tripSummary,
} from "./dashboard-model.ts";

const NOW = Date.parse("2026-12-11T12:00:00Z");
const MINUTE = 60_000;
const at = (offsetMs) => new Date(NOW + offsetMs).toISOString();

function flight(id, departures, status = "CONFIRMED") {
  return {
    id,
    bookingReference: "K7P2QX",
    status,
    tripType: departures.length > 1 ? "ROUND_TRIP" : "ONE_WAY",
    segments: departures.map((departureAtUtc, index) => ({
      flightNumber: `MS${100 + index}`,
      departureAirportId: index === 0 ? "CAI" : "RUH",
      arrivalAirportId: index === 0 ? "RUH" : "CAI",
      departureAtUtc,
      arrivalAtUtc: departureAtUtc,
      cabin: "ECONOMY",
    })),
    passengerCount: 1,
    total: "100.00",
    currency: "USD",
    confirmedAt: null,
    cancelledAt: null,
    refund: null,
  };
}

function stay(id, hotelId, status, extra = {}) {
  return {
    _id: id,
    userId: "u1",
    hotelId,
    checkInDate: "2026-12-20T00:00:00.000Z",
    checkOutDate: "2026-12-22T00:00:00.000Z",
    roomsSnapshot: [{}, {}],
    adultCount: 2,
    childCount: 0,
    totalPrice: "200.00",
    currency: "USD",
    status,
    policySnapshot: {},
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    hotel: { id: hotelId, name: `Hotel ${hotelId}`, address: "Street 1" },
    ...extra,
  };
}

test("pickNextFlight: the confirmed booking whose next segment leaves first", () => {
  const later = flight("later", [at(3 * 86_400_000)]);
  const sooner = flight("sooner", [at(86_400_000)]);
  // A round trip whose outbound has left: its return is the next segment.
  const returning = flight("returning", [at(-86_400_000), at(2 * 86_400_000)]);
  const next = pickNextFlight([later, returning, sooner], NOW);
  assert.equal(next?.booking.id, "sooner");
  assert.equal(next?.segmentIndex, 0);

  const onlyReturn = pickNextFlight([later, returning], NOW);
  assert.equal(onlyReturn?.booking.id, "returning");
  assert.equal(onlyReturn?.segmentIndex, 1);
});

test("pickNextFlight: none when every segment has left or nothing is confirmed", () => {
  assert.equal(pickNextFlight([], NOW), null);
  assert.equal(pickNextFlight([flight("gone", [at(-MINUTE)])], NOW), null);
  assert.equal(pickNextFlight([flight("held", [at(MINUTE)], "PENDING_PAYMENT")], NOW), null);
});

test("pickOpenHold: the PENDING_PAYMENT stay that runs out first, never an expired one", () => {
  const soon = stay("soon", "h1", "PENDING_PAYMENT", { holdExpiresAt: at(2 * MINUTE) });
  const later = stay("later", "h2", "PENDING_PAYMENT", { holdExpiresAt: at(8 * MINUTE) });
  const runOut = stay("out", "h3", "PENDING_PAYMENT", { holdExpiresAt: at(-MINUTE) });
  const paid = stay("paid", "h4", "CONFIRMED");
  assert.equal(pickOpenHold([later, paid, soon, runOut], NOW)?._id, "soon");
  assert.equal(pickOpenHold([paid, runOut], NOW), null);
  assert.equal(pickOpenHold([], NOW), null);
});

test("tripSummary: paid flights and stays are trips, open holds are pending", () => {
  const items = [
    stay("hold", "h1", "PENDING_PAYMENT", { holdExpiresAt: at(5 * MINUTE) }),
    stay("stale", "h2", "PENDING_PAYMENT", { holdExpiresAt: at(-MINUTE) }),
    stay("paid", "h3", "CONFIRMED"),
  ];
  // counts.upcoming (3) includes both holds; only the paid stay is a trip.
  assert.deepEqual(
    tripSummary({ upcomingFlights: 2, upcomingStays: 3, upcomingStayItems: items }, NOW),
    { trips: 3, pending: 1 },
  );
  // A part that failed counts as nothing; both failed is unknown.
  assert.deepEqual(
    tripSummary({ upcomingFlights: 2, upcomingStays: null, upcomingStayItems: null }, NOW),
    { trips: 2, pending: 0 },
  );
  assert.equal(
    tripSummary({ upcomingFlights: null, upcomingStays: null, upcomingStayItems: null }, NOW),
    null,
  );
});

test("stayRows and shelfItems: upcoming before past, no expired holds, one card per hotel", () => {
  const upcoming = [stay("a", "h1", "CONFIRMED"), stay("b", "h2", "PENDING_PAYMENT")];
  const past = [
    stay("c", "h1", "COMPLETED"),
    stay("d", "h3", "EXPIRED"),
    stay("e", "h4", "COMPLETED"),
  ];
  assert.deepEqual(
    stayRows(upcoming, past, 5).map((row) => row._id),
    ["a", "b", "c", "e"],
  );
  assert.deepEqual(
    stayRows(upcoming, past, 2).map((row) => row._id),
    ["a", "b"],
  );
  assert.deepEqual(
    shelfItems(upcoming, past, 10).map((item) => [item.hotelId, item.booking._id]),
    [
      ["h1", "a"],
      ["h2", "b"],
      ["h4", "e"],
    ],
  );
  assert.equal(shelfItems(upcoming, past, 1).length, 1);
  assert.deepEqual(shelfItems([], [], 8), []);
});

test("timelineDays: in day order, at most the limit, with how many are left", () => {
  const days = [3, 1, 2, 5, 4, 6].map((dayNumber) => ({
    id: `d${dayNumber}`,
    dayNumber,
    date: `2026-12-${String(10 + dayNumber).padStart(2, "0")}`,
    city: `city-${dayNumber}`,
    notes: null,
    activities: [],
    budgetEntries: [],
  }));
  const { shown, more } = timelineDays(days, 5);
  assert.deepEqual(
    shown.map((day) => day.dayNumber),
    [1, 2, 3, 4, 5],
  );
  assert.equal(more, 1);
  assert.deepEqual(Object.keys(shown[0]).sort(), ["city", "date", "dayNumber", "id"]);
  assert.deepEqual(timelineDays([], 5), { shown: [], more: 0 });
});

test("itineraryEndDate: start + days - 1, across a month end", () => {
  assert.equal(itineraryEndDate("2026-12-30", 4), "2027-01-02");
  assert.equal(itineraryEndDate("2026-12-30", 1), "2026-12-30");
  assert.equal(itineraryEndDate("2026-12-30", 0), "2026-12-30");
});

test("relativeTimeBucket: now, minutes, hours, days, weeks, months, years", () => {
  assert.deepEqual(relativeTimeBucket(at(-20_000), NOW), { value: 0, unit: "second" });
  assert.deepEqual(relativeTimeBucket(at(MINUTE), NOW), { value: 0, unit: "second" });
  assert.deepEqual(relativeTimeBucket(at(-5 * MINUTE), NOW), { value: -5, unit: "minute" });
  assert.deepEqual(relativeTimeBucket(at(-3 * 60 * MINUTE), NOW), { value: -3, unit: "hour" });
  assert.deepEqual(relativeTimeBucket(at(-26 * 60 * MINUTE), NOW), { value: -1, unit: "day" });
  assert.deepEqual(relativeTimeBucket(at(-15 * 86_400_000), NOW), { value: -2, unit: "week" });
  assert.deepEqual(relativeTimeBucket(at(-65 * 86_400_000), NOW), { value: -2, unit: "month" });
  assert.deepEqual(relativeTimeBucket(at(-800 * 86_400_000), NOW), { value: -2, unit: "year" });
});

test("splitReferences: flight PNRs and hotel references, not ordinary words", () => {
  assert.deepEqual(splitReferences("Your flight booking K7P2QX is confirmed."), [
    { text: "Your flight booking ", reference: false },
    { text: "K7P2QX", reference: true },
    { text: " is confirmed.", reference: false },
  ]);
  assert.deepEqual(splitReferences("Booking HTL-8F2A19C04B was cancelled"), [
    { text: "Booking ", reference: false },
    { text: "HTL-8F2A19C04B", reference: true },
    { text: " was cancelled", reference: false },
  ]);
  // Capital words without a digit, and codes with I, O, 0 or 1, are not references.
  assert.deepEqual(splitReferences("URGENT: flight CAIRO1 changed"), [
    { text: "URGENT: flight CAIRO1 changed", reference: false },
  ]);
  assert.deepEqual(splitReferences(""), []);
});
