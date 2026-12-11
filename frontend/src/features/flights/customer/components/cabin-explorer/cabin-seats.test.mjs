// Unit tests for the decorative seat rows of the cabin cutaway (FLT-19). Run with `npm test`
// (Node's built-in test runner; Node strips the TypeScript types of cabin-seats.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CABIN_INNER_HALF_WIDTH,
  CABIN_LAYOUTS,
  interiorLightZs,
  rowAisles,
  rowSeatXs,
  seatPositionsFor,
  seatsPerUnit,
} from "./cabin-seats.ts";
import { CABIN_ORDER, layoutCabinZones } from "./cabin-zones.ts";

const EPSILON = 1e-9;
const zone = (category, zStart, zEnd) => ({ category, zStart, zEnd, centerZ: (zStart + zEnd) / 2 });
const allZones = layoutCabinZones([...CABIN_ORDER]);

/** The seats of a layout grouped by row (same z). */
function rows({ seats }) {
  const byZ = new Map();
  for (const seat of seats) byZ.set(seat.z, [...(byZ.get(seat.z) ?? []), seat]);
  return [...byZ.values()];
}

test("every seat stays inside its zone (z) and inside the cabin walls (x), size included", () => {
  for (const cabinZone of [...allZones, ...layoutCabinZones(["ECONOMY"])]) {
    const layout = seatPositionsFor(cabinZone);
    assert.ok(layout.seats.length > 0, `${cabinZone.category} has seats`);
    for (const { x, z } of layout.seats) {
      assert.ok(z + layout.pitch / 2 <= cabinZone.zStart + EPSILON, `${cabinZone.category} front`);
      assert.ok(z - layout.pitch / 2 >= cabinZone.zEnd - EPSILON, `${cabinZone.category} back`);
      assert.ok(x - layout.seatWidth / 2 >= -CABIN_INNER_HALF_WIDTH - EPSILON, `${cabinZone.category} start wall`);
      assert.ok(x + layout.seatWidth / 2 <= CABIN_INNER_HALF_WIDTH + EPSILON, `${cabinZone.category} end wall`);
    }
  }
});

test("each row has the layout's count: Economy 10 seats, Premium 8, Business 3 pairs, First 2 pairs", () => {
  const expected = { ECONOMY: 10, PREMIUM_ECONOMY: 8, BUSINESS: 3, FIRST: 2 };
  for (const cabinZone of allZones) {
    for (const row of rows(seatPositionsFor(cabinZone))) {
      assert.equal(row.length, expected[cabinZone.category], cabinZone.category);
    }
  }
});

test("seats in a row do not overlap, and rows are one pitch apart", () => {
  for (const cabinZone of allZones) {
    const layout = seatPositionsFor(cabinZone);
    const all = rows(layout);
    for (const row of all) {
      for (let index = 1; index < row.length; index++) {
        assert.ok(row[index].x - row[index - 1].x >= layout.seatWidth - EPSILON, cabinZone.category);
      }
    }
    for (let index = 1; index < all.length; index++) {
      assert.ok(Math.abs(all[index - 1][0].z - all[index][0].z - layout.pitch) < 1e-6, "pitch");
    }
  }
});

test("there is an aisle between groups, and the row is centred", () => {
  for (const [category, layout] of Object.entries(CABIN_LAYOUTS)) {
    const xs = rowSeatXs(layout);
    let index = 0;
    for (const count of layout.groups.slice(0, -1)) {
      index += count;
      const gap = xs[index] - xs[index - 1] - layout.seatWidth;
      assert.ok(gap >= 0.4, `${category}: aisle after seat ${index} is ${gap}`);
    }
    assert.ok(Math.abs(xs[0] + xs.at(-1)) < EPSILON, `${category} is centred`);
  }
});

test("a longer zone gives more rows", () => {
  const short = seatPositionsFor(zone("ECONOMY", 10, 0)).seats.length;
  const long = seatPositionsFor(zone("ECONOMY", 20, 0)).seats.length;
  assert.ok(long > short, `${long} > ${short}`);
  assert.equal(short, Math.floor(10 / CABIN_LAYOUTS.ECONOMY.pitch) * 10);
});

test("an empty or tiny zone gives no seats", () => {
  assert.deepEqual(seatPositionsFor(zone("FIRST", 5, 5)).seats, []);
  assert.deepEqual(seatPositionsFor(zone("FIRST", 5, 3)).seats, [], "shorter than one 2.6 m pitch");
  assert.deepEqual(seatPositionsFor(zone("ECONOMY", 0, 1)).seats, [], "inverted");
});

test("the soft lights: 3 to 5, evenly spread inside the zone", () => {
  for (const cabinZone of [...allZones, ...layoutCabinZones(["ECONOMY"])]) {
    const zs = interiorLightZs(cabinZone);
    assert.ok(zs.length >= 3 && zs.length <= 5, `${cabinZone.category}: ${zs.length}`);
    const share = (cabinZone.zStart - cabinZone.zEnd) / zs.length;
    zs.forEach((z, index) => {
      assert.ok(z < cabinZone.zStart && z > cabinZone.zEnd, "inside");
      assert.ok(Math.abs(z - (cabinZone.zStart - share * (index + 0.5))) < 1e-9, "evenly spread");
    });
  }
  assert.equal(interiorLightZs(layoutCabinZones(["ECONOMY"])[0]).length, 5, "a long cabin gets the most");
  assert.deepEqual(interiorLightZs(zone("FIRST", 5, 5)), []);
});

test("seatPositionsFor reports the cabin's kind, width and pitch", () => {
  const layout = seatPositionsFor(zone("BUSINESS", 10, 0));
  assert.equal(layout.kind, "pair");
  assert.equal(layout.seatWidth, 1.55);
  assert.equal(layout.pitch, 2.0);
  const economy = seatPositionsFor(zone("ECONOMY", 10, 0));
  assert.equal(economy.kind, "single");
  assert.equal(economy.seatWidth, 0.46);
  assert.equal(economy.pitch, 0.82);
});

test("the real layouts: First 2-2 pairs, Business 2-2-2 pairs, Premium 2-4-2, Economy 3-4-3", () => {
  const seatsAcross = (category) => {
    const { groups, kind } = CABIN_LAYOUTS[category];
    return groups.map((count) => count * seatsPerUnit(kind));
  };
  assert.deepEqual(seatsAcross("FIRST"), [2, 2]);
  assert.deepEqual(seatsAcross("BUSINESS"), [2, 2, 2]);
  assert.deepEqual(seatsAcross("PREMIUM_ECONOMY"), [2, 4, 2]);
  assert.deepEqual(seatsAcross("ECONOMY"), [3, 4, 3]);
  assert.equal(CABIN_LAYOUTS.FIRST.pitch, 2.6);
  assert.equal(CABIN_LAYOUTS.PREMIUM_ECONOMY.seatWidth, 0.55);
  assert.equal(CABIN_LAYOUTS.PREMIUM_ECONOMY.pitch, 1.0);
  // First's single aisle is the widest of all.
  const widest = Math.max(...Object.keys(CABIN_LAYOUTS).flatMap((category) => rowAisles(category).map((aisle) => aisle.width)));
  assert.equal(rowAisles("FIRST").length, 1);
  assert.equal(rowAisles("FIRST")[0].width, widest);
  assert.ok(widest > 1.2, `First's aisle is ${widest}`);
});

test("rowAisles: one per gap between groups, centred between the seats either side", () => {
  for (const [category, layout] of Object.entries(CABIN_LAYOUTS)) {
    const aisles = rowAisles(category);
    assert.equal(aisles.length, layout.groups.length - 1, category);
    const xs = rowSeatXs(layout);
    for (const aisle of aisles) {
      assert.ok(aisle.width >= 0.4, `${category} aisle width`);
      for (const x of xs) {
        assert.ok(Math.abs(x - aisle.x) >= aisle.width / 2 + layout.seatWidth / 2 - EPSILON, `${category}: no seat in the aisle`);
      }
    }
  }
  assert.deepEqual(rowAisles("FIRST").map((aisle) => aisle.x), [0], "First's aisle is on the centre line");
});
