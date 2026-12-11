// Unit tests for the seat numbering (FLT-28) and the fare difference shown before a flight
// change (FLT-27). Run with `npm test` (Node strips the TypeScript types itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import { isSeatInCabin, seatKind, seatRows } from "./seat-map.ts";
import { differenceKind, fareDifference, fromCents, toCents } from "./fare.ts";

test("seatRows numbers six seats a row from 1A, with a short last row", () => {
  const rows = seatRows(14);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], ["1A", "1B", "1C", "1D", "1E", "1F"]);
  assert.deepEqual(rows[2], ["3A", "3B"]);
  assert.deepEqual(seatRows(0), []);
});

test("isSeatInCabin follows the backend's seatIndex < totalSeats rule", () => {
  assert.equal(isSeatInCabin("3B", 14), true);
  assert.equal(isSeatInCabin("3C", 14), false);
  assert.equal(isSeatInCabin("0A", 14), false);
  assert.equal(isSeatInCabin("1G", 14), false);
  assert.equal(isSeatInCabin("12a", 120), false);
});

test("seatKind marks windows and aisles", () => {
  assert.equal(seatKind("12A"), "window");
  assert.equal(seatKind("12D"), "aisle");
  assert.equal(seatKind("12B"), "middle");
});

test("cents conversion never goes through floating point", () => {
  assert.equal(toCents("223.5"), 22350);
  assert.equal(toCents("0.1"), 10);
  assert.equal(toCents("12"), 1200);
  assert.equal(toCents("1e3"), null);
  assert.equal(fromCents(22350), "223.50");
  assert.equal(fromCents(-505), "-5.05");
});

test("fareDifference: adults and children pay the full difference", () => {
  assert.equal(fareDifference(["ADULT", "CHILD"], "200.00", "242.00"), "84.00");
  assert.equal(fareDifference(["ADULT"], "242.00", "200.00"), "-42.00");
  assert.equal(fareDifference(["ADULT"], "200.00", "200.00"), "0.00");
});

test("fareDifference: an infant pays 10% of each fare, rounded half up", () => {
  // 10% of 199.95 = 19.995 -> 20.00; 10% of 100.00 = 10.00.
  assert.equal(fareDifference(["INFANT"], "100.00", "199.95"), "10.00");
  assert.equal(fareDifference(["ADULT", "INFANT"], "100.00", "199.95"), "109.95");
});

test("fareDifference refuses an unreadable price", () => {
  assert.equal(fareDifference(["ADULT"], "abc", "10.00"), null);
});

test("differenceKind tells pay, refund and no difference apart", () => {
  assert.equal(differenceKind("84.00"), "pay");
  assert.equal(differenceKind("-20.00"), "refund");
  assert.equal(differenceKind("0.00"), "none");
});
