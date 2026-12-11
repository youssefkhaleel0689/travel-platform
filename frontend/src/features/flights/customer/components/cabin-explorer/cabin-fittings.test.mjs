// Unit tests for the cabin fittings of the cutaway (FLT-19): bulkheads, galleys, bins. Run with
// `npm test` (Node's built-in test runner; Node strips the TypeScript types itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BULKHEAD_HALF_WIDTH,
  BULKHEAD_HEIGHT,
  CEILING_STRIP_XS,
  CEILING_STRIP_Y,
  DOOR_HEIGHT,
  GALLEY_DEPTH,
  aisleRunners,
  bulkheadAt,
  bulkheadOpenings,
  galleyAt,
  overheadBins,
} from "./cabin-fittings.ts";
import { CABIN_LAYOUTS, rowAisles, rowSeatXs } from "./cabin-seats.ts";
import {
  CABIN_FLOOR_Y,
  CABIN_ORDER,
  FUSELAGE_CENTER_Y,
  FUSELAGE_HALF_HEIGHT,
  FUSELAGE_HALF_WIDTH,
  ZONE_Z_BACK,
  ZONE_Z_FRONT,
  layoutCabinZones,
} from "./cabin-zones.ts";

const EPSILON = 1e-9;
const zones = layoutCabinZones([...CABIN_ORDER]);

/** Whether a point (y up from the deck) is inside the fuselage's outer skin. */
function insideSkin(x, yFromDeck) {
  const dy = CABIN_FLOOR_Y + yFromDeck - FUSELAGE_CENTER_Y;
  return (x / FUSELAGE_HALF_WIDTH) ** 2 + (dy / FUSELAGE_HALF_HEIGHT) ** 2 < 1;
}

/** Every corner of a box (its x and y extremes) inside the skin. */
function boxInsideSkin({ center: [x, y], size: [w, h] }) {
  return [x - w / 2, x + w / 2].every((cx) => [y - h / 2, y + h / 2].every((cy) => insideSkin(cx, cy)));
}

/** The bulkheads between each pair of neighbouring zones, as the interior builds them. */
const bulkheads = zones.slice(1).map((zone, index) => {
  const front = zones[index];
  const openings = bulkheadOpenings([rowAisles(front.category), rowAisles(zone.category)]);
  return { front, back: zone, openings, ...bulkheadAt((front.zEnd + zone.zStart) / 2, openings) };
});

test("a bulkhead stands in every gap between two cabins", () => {
  assert.equal(bulkheads.length, zones.length - 1);
  for (const { front, back, panels } of bulkheads) {
    for (const panel of panels) {
      assert.ok(panel.center[2] < front.zEnd && panel.center[2] > back.zStart, "in the gap");
    }
  }
});

test("the bulkhead's openings clear every aisle of both cabins, and no panel stands in one", () => {
  for (const { front, back, openings, panels } of bulkheads) {
    for (const aisle of [...rowAisles(front.category), ...rowAisles(back.category)]) {
      const covered = openings.some((o) => o.start <= aisle.x - aisle.width / 2 + EPSILON && o.end >= aisle.x + aisle.width / 2 - EPSILON);
      assert.ok(covered, `${front.category}/${back.category}: aisle at ${aisle.x}`);
      for (const panel of panels) {
        const bottom = panel.center[1] - panel.size[1] / 2;
        if (bottom >= DOOR_HEIGHT - EPSILON) continue; // a header above the opening
        const start = panel.center[0] - panel.size[0] / 2;
        const end = panel.center[0] + panel.size[0] / 2;
        assert.ok(end <= aisle.x - aisle.width / 2 + EPSILON || start >= aisle.x + aisle.width / 2 - EPSILON, "panel in an aisle");
      }
    }
    // Openings are separate and in order.
    for (let index = 1; index < openings.length; index++) assert.ok(openings[index].start > openings[index - 1].end);
  }
});

test("panels and openings together span the bulkhead from wall to wall", () => {
  for (const { openings, panels } of bulkheads) {
    const lower = panels.filter((panel) => panel.center[1] - panel.size[1] / 2 < DOOR_HEIGHT - EPSILON);
    const width = lower.reduce((sum, panel) => sum + panel.size[0], 0) + openings.reduce((sum, o) => sum + o.end - o.start, 0);
    assert.ok(Math.abs(width - 2 * BULKHEAD_HALF_WIDTH) < 1e-6, `${width}`);
  }
});

test("each opening has a header above it and a curtain strip beside it", () => {
  for (const { openings, panels, curtains } of bulkheads) {
    assert.equal(curtains.length, openings.length);
    for (const opening of openings) {
      const header = panels.find((panel) => Math.abs(panel.center[0] - (opening.start + opening.end) / 2) < EPSILON && panel.center[1] > DOOR_HEIGHT);
      assert.ok(header, "header");
      assert.ok(Math.abs(header.center[1] + header.size[1] / 2 - BULKHEAD_HEIGHT) < EPSILON, "up to the bulkhead's top");
    }
    for (const curtain of curtains) assert.ok(curtain.size[1] === DOOR_HEIGHT && curtain.size[0] < 0.3, "a strip");
  }
});

test("galleys sit just past both ends of the passenger section, facing the cabin", () => {
  const front = galleyAt(ZONE_Z_FRONT, 1);
  const back = galleyAt(ZONE_Z_BACK, -1);
  for (const { center, size } of [...front.blocks, ...front.panels]) {
    assert.ok(center[2] - size[2] / 2 >= ZONE_Z_FRONT - EPSILON, "past the front");
    assert.ok(center[2] + size[2] / 2 <= ZONE_Z_FRONT + GALLEY_DEPTH + EPSILON, "within the galley depth");
  }
  for (const { center, size } of [...back.blocks, ...back.panels]) {
    assert.ok(center[2] + size[2] / 2 <= ZONE_Z_BACK + EPSILON, "past the back");
    assert.ok(center[2] - size[2] / 2 >= ZONE_Z_BACK - GALLEY_DEPTH - EPSILON, "within the galley depth");
  }
  // The lit panels are on the cabin side of the back wall.
  const wall = front.blocks.at(-1);
  for (const panel of front.panels) assert.ok(panel.center[2] < wall.center[2]);
  assert.ok(front.panels.length >= 3);
});

test("bins: both sidewalls, above the outer seats; a centre row only with two aisles", () => {
  for (const [category, layout] of Object.entries(CABIN_LAYOUTS)) {
    const aisles = rowAisles(category);
    const bins = overheadBins(aisles);
    assert.equal(bins.length, aisles.length >= 2 ? 3 : 2, category);
    const xs = rowSeatXs(layout);
    const outer = [xs[0], xs.at(-1)];
    for (const side of bins.filter((bin) => bin.x !== 0)) {
      const near = outer.find((x) => Math.sign(x) === Math.sign(side.x));
      assert.ok(Math.abs(side.x - near) < layout.seatWidth * layout.groups[0] + 0.5, `${category}: over the outer seats`);
      for (const aisle of aisles) assert.ok(Math.abs(side.x - aisle.x) > side.width / 2, `${category}: not over an aisle`);
    }
    assert.ok(bins.every((bin) => bin.y - bin.height / 2 > 1.6), "above head height");
  }
});

test("bulkheads, galleys, bins and strips stay inside the fuselage skin", () => {
  for (const { panels, curtains } of bulkheads) for (const box of [...panels, ...curtains]) assert.ok(boxInsideSkin(box), JSON.stringify(box));
  for (const { blocks, panels } of [galleyAt(ZONE_Z_FRONT, 1), galleyAt(ZONE_Z_BACK, -1)]) {
    for (const box of [...blocks, ...panels]) assert.ok(boxInsideSkin(box), JSON.stringify(box));
  }
  for (const category of Object.keys(CABIN_LAYOUTS)) {
    for (const bin of overheadBins(rowAisles(category))) {
      assert.ok(boxInsideSkin({ center: [bin.x, bin.y], size: [bin.width, bin.height] }), `${category} bin`);
    }
  }
  for (const x of CEILING_STRIP_XS) assert.ok(insideSkin(x, CEILING_STRIP_Y));
});

test("aisle runners lie inside their aisles", () => {
  for (const category of Object.keys(CABIN_LAYOUTS)) {
    const aisles = rowAisles(category);
    aisleRunners(aisles).forEach((runner, index) => {
      assert.equal(runner.x, aisles[index].x);
      assert.ok(runner.width < aisles[index].width && runner.width > 0);
    });
  }
});
