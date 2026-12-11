// Unit tests for the linked-booking and PDF helpers (ITN-27, ITN-28). Run with `npm test`
// (Node's built-in test runner strips the TypeScript types of booking-links.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allLinks,
  fromFlightBooking,
  fromHotelBooking,
  isLinked,
  linkableBookings,
  pdfFileName,
} from "./booking-links.ts";

const flight = (id, status, departure = "2026-12-20T08:00:00.000Z") => ({
  id,
  bookingReference: `FL${id}`,
  status,
  segments: [
    { flightNumber: "MS911", departureAirportId: "CAI", arrivalAirportId: "DXB", departureAtUtc: departure, arrivalAtUtc: "2026-12-20T12:00:00.000Z" },
  ],
  total: "420.00",
  currency: "USD",
});

const hotel = (id, status, checkInDate = "2026-12-20") => ({
  _id: id,
  bookingReference: `HT${id}`,
  status,
  checkInDate,
  checkOutDate: "2026-12-23",
  totalPrice: "300.00",
  currency: "EGP",
  hotel: { name: "Nile View" },
});

test("only CONFIRMED and COMPLETED bookings can be linked", () => {
  const offered = linkableBookings(
    [flight("f1", "CONFIRMED"), flight("f2", "PENDING_PAYMENT"), flight("f3", "CANCELLED")],
    [hotel("h1", "COMPLETED"), hotel("h2", "EXPIRED")],
    [],
  );
  assert.deepEqual(offered.map((item) => item.id), ["f1", "h1"]);
});

test("a booking linked to any day is not offered again", () => {
  const days = [
    { id: "d1", bookingLinks: [{ bookingType: "HOTEL", bookingId: "h1", amount: "1", currency: "EGP", reference: null, label: null }] },
    { id: "d2" },
  ];
  const links = allLinks(days);
  assert.equal(isLinked(links, "HOTEL", "h1"), true);
  // Same id, other type: a different booking.
  assert.equal(isLinked(links, "FLIGHT", "h1"), false);
  const offered = linkableBookings([flight("h1", "CONFIRMED")], [hotel("h1", "CONFIRMED")], links);
  assert.deepEqual(offered.map((item) => `${item.type}:${item.id}`), ["FLIGHT:h1"]);
});

test("soonest first, flights before hotels on the same day", () => {
  const offered = linkableBookings(
    [flight("f1", "CONFIRMED", "2026-12-22T08:00:00.000Z"), flight("f2", "CONFIRMED", "2026-12-20T08:00:00.000Z")],
    [hotel("h1", "CONFIRMED", "2026-12-20")],
    [],
  );
  assert.deepEqual(offered.map((item) => item.id), ["f2", "h1", "f1"]);
});

test("labels, dates and prices come from the booking", () => {
  const two = {
    ...flight("f1", "CONFIRMED"),
    segments: [
      ...flight("f1", "CONFIRMED").segments,
      { flightNumber: "EK1", departureAirportId: "DXB", arrivalAirportId: "LHR", departureAtUtc: "2026-12-21T01:00:00.000Z", arrivalAtUtc: "2026-12-21T06:00:00.000Z" },
    ],
  };
  assert.deepEqual(fromFlightBooking(two), {
    type: "FLIGHT",
    id: "f1",
    reference: "FLf1",
    label: "CAI → DXB → LHR · MS911, EK1",
    startDate: "2026-12-20",
    endDate: "2026-12-21",
    amount: "420.00",
    currency: "USD",
  });
  const stay = fromHotelBooking({ ...hotel("h1", "CONFIRMED"), bookingReference: undefined, hotel: undefined });
  assert.equal(stay.reference, null);
  assert.equal(stay.label, "");
  assert.equal(stay.amount, "300.00");
});

test("the PDF file name is the title made safe", () => {
  assert.equal(pdfFileName("Cairo & Luxor: 5 days!"), "Cairo-Luxor-5-days.pdf");
  assert.equal(pdfFileName("  ../../etc/passwd  "), "etc-passwd.pdf");
  assert.equal(pdfFileName("رحلة القاهرة"), "رحلة-القاهرة.pdf");
  assert.equal(pdfFileName("Köln im Winter"), "Köln-im-Winter.pdf");
  assert.equal(pdfFileName("***"), "itinerary.pdf");
  assert.ok(pdfFileName("a".repeat(300)).length <= 84);
});
