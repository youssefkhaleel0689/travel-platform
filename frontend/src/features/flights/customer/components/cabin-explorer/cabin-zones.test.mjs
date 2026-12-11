// Unit tests for the cabin zones of the 3D cabin explorer (FLT-19). Run with `npm test` (Node's
// built-in test runner; Node strips the TypeScript types of cabin-zones.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CABIN_ORDER,
  CAMERA_FOV,
  CABIN_TOP_Y,
  FUSELAGE_HALF_WIDTH,
  ZONE_GAP,
  ZONE_TARGET_Y,
  ZONE_VIEW_PITCH_DEGREES,
  SHORT_ZONE_LENGTH,
  SHORT_ZONE_MIN_DISTANCE,
  SHORT_ZONE_VIEW_PITCH_DEGREES,
  ZONE_TUBE_HALF_HEIGHT,
  ZONE_Z_BACK,
  ZONE_Z_FRONT,
  cameraPoseFor,
  horizontalFov,
  overviewDistance,
  OVERVIEW_HALF_SPAN,
  layoutCabinZones,
  zoneViewDistance,
} from "./cabin-zones.ts";

const EPSILON = 1e-9;
const WIDE = 16 / 9;
const PHONE = 390 / 600;
/** The cut height when a cabin opens (cabin-stage.tsx animates it from here down to 6.9). */
const CUT_START_Y = 10.5;

const distance = ({ position, target }) =>
  Math.hypot(...position.map((value, index) => value - target[index]));
const downAngle = ({ position, target }) =>
  (Math.asin((position[1] - target[1]) / distance({ position, target })) * 180) / Math.PI;
const tanHalf = (degrees) => Math.tan((degrees * Math.PI) / 360);

test("only the cabins present get a zone", () => {
  const zones = layoutCabinZones(["ECONOMY", "BUSINESS"]);
  assert.deepEqual(
    zones.map((zone) => zone.category),
    ["BUSINESS", "ECONOMY"],
  );
});

test("zones run nose to tail in CABIN_ORDER, whatever the input order", () => {
  const zones = layoutCabinZones(["ECONOMY", "FIRST", "PREMIUM_ECONOMY", "BUSINESS"]);
  assert.deepEqual(
    zones.map((zone) => zone.category),
    [...CABIN_ORDER],
  );
  for (let index = 1; index < zones.length; index++) {
    assert.ok(zones[index].centerZ < zones[index - 1].centerZ, "each zone is behind the one before");
  }
});

test("zones do not overlap, keep the gap and stay inside the cabin", () => {
  const zones = layoutCabinZones(["FIRST", "BUSINESS", "PREMIUM_ECONOMY", "ECONOMY"]);
  for (const zone of zones) {
    assert.ok(zone.zStart > zone.zEnd, `${zone.category} has a length`);
    assert.ok(zone.zStart <= ZONE_Z_FRONT + EPSILON, `${zone.category} starts inside`);
    assert.ok(zone.zEnd >= ZONE_Z_BACK - EPSILON, `${zone.category} ends inside`);
    assert.ok(Math.abs(zone.centerZ - (zone.zStart + zone.zEnd) / 2) < EPSILON);
  }
  for (let index = 1; index < zones.length; index++) {
    const gap = zones[index - 1].zEnd - zones[index].zStart;
    assert.ok(Math.abs(gap - ZONE_GAP) < EPSILON, "zones are one gap apart");
  }
  assert.equal(zones[0].zStart, ZONE_Z_FRONT);
  assert.equal(zones.at(-1).zEnd, ZONE_Z_BACK);
});

test("lengths follow the weights (economy 3 times first)", () => {
  const [first, , , economy] = layoutCabinZones([...CABIN_ORDER]);
  const ratio = (economy.zStart - economy.zEnd) / (first.zStart - first.zEnd);
  assert.ok(Math.abs(ratio - 3) < 1e-6, `ratio ${ratio}`);
});

test("one cabin takes the whole range", () => {
  assert.deepEqual(layoutCabinZones(["ECONOMY"]), [
    {
      category: "ECONOMY",
      zStart: ZONE_Z_FRONT,
      zEnd: ZONE_Z_BACK,
      centerZ: (ZONE_Z_FRONT + ZONE_Z_BACK) / 2,
    },
  ]);
});

test("no cabins, no zones", () => {
  assert.deepEqual(layoutCabinZones([]), []);
});

test("the overview looks at the plane from the front, the right side and above", () => {
  const { position, target } = cameraPoseFor(null);
  assert.ok(position[2] > target[2], "in front of the nose side");
  assert.ok(position[0] < 0, "on the plane's right (-x)");
  assert.ok(position[1] > target[1], "above");
});

test("a zone close-up looks down into the cabin from the right and the nose side", () => {
  for (const zone of layoutCabinZones([...CABIN_ORDER])) {
    const { position, target } = cameraPoseFor(zone);
    assert.deepEqual(target, [0, ZONE_TARGET_Y, zone.centerZ]);
    assert.ok(position[0] < -FUSELAGE_HALF_WIDTH, "on the plane's right, outside the fuselage");
    assert.ok(position[2] > target[2], "from the nose side");
    const length = zone.zStart - zone.zEnd;
    const expected = length < SHORT_ZONE_LENGTH ? SHORT_ZONE_VIEW_PITCH_DEGREES : ZONE_VIEW_PITCH_DEGREES;
    assert.ok(Math.abs(downAngle({ position, target }) - expected) < 1e-6, `${zone.category}: ${expected}° down`);
  }
});

test("a close-up camera is above the cut and sees the zone centre over the fuselage wall", () => {
  for (const aspect of [WIDE, PHONE]) {
    for (const zone of layoutCabinZones([...CABIN_ORDER])) {
      const { position, target } = cameraPoseFor(zone, aspect);
      assert.ok(position[1] > CUT_START_Y, `camera above the cut start (${position[1]})`);
      // Where the line of sight crosses the fuselage side (x = -3.5), it is above the roof (y 10).
      const share = (-FUSELAGE_HALF_WIDTH - target[0]) / (position[0] - target[0]);
      const yAtWall = target[1] + (position[1] - target[1]) * share;
      assert.ok(yAtWall > CABIN_TOP_Y, `sight line over the wall at y ${yAtWall}`);
    }
  }
});

test("a short zone (First) is seen steeper and from further away; a longer one is not", () => {
  const short = { category: "FIRST", zStart: 28.6, zEnd: 22.6, centerZ: 25.6 };
  const long = { category: "BUSINESS", zStart: 28.6, zEnd: 16.6, centerZ: 22.6 };
  const shortPose = cameraPoseFor(short, WIDE);
  const longPose = cameraPoseFor(long, WIDE);
  assert.ok(Math.abs(downAngle(shortPose) - SHORT_ZONE_VIEW_PITCH_DEGREES) < 1e-6);
  assert.ok(distance(shortPose) >= SHORT_ZONE_MIN_DISTANCE - EPSILON);
  assert.ok(Math.abs(downAngle(longPose) - ZONE_VIEW_PITCH_DEGREES) < 1e-6);
  // The real layout: First (all four cabins) is short, so it gets the steeper view.
  const [first] = layoutCabinZones([...CABIN_ORDER]);
  assert.ok(first.zStart - first.zEnd < SHORT_ZONE_LENGTH);
  assert.ok(Math.abs(downAngle(cameraPoseFor(first)) - SHORT_ZONE_VIEW_PITCH_DEGREES) < 1e-6);
});

test("horizontalFov: equal to the vertical one at aspect 1, wider when wider", () => {
  assert.ok(Math.abs(horizontalFov(35, 1) - 35) < 1e-9);
  assert.ok(horizontalFov(35, WIDE) > 35);
  assert.ok(horizontalFov(35, PHONE) < 35);
  // tan(h/2) = tan(v/2) * aspect
  assert.ok(Math.abs(tanHalf(horizontalFov(35, WIDE)) - tanHalf(35) * WIDE) < 1e-9);
});

test("zoneViewDistance frames the whole zone with a margin, at any length and aspect", () => {
  for (const aspect of [WIDE, 4 / 3, 1, PHONE]) {
    for (const length of [4, 9, 20, 47]) {
      const d = zoneViewDistance(length, aspect);
      const across = length / 2 / d;
      const upDown = ZONE_TUBE_HALF_HEIGHT / d;
      assert.ok(across <= tanHalf(horizontalFov(CAMERA_FOV, aspect)) / 1.1, `length ${length} at ${aspect}`);
      assert.ok(upDown <= tanHalf(CAMERA_FOV) / 1.1, `height at ${aspect}`);
    }
  }
});

test("zoneViewDistance never comes closer than its minimum, and grows with the length", () => {
  const short = zoneViewDistance(2, WIDE);
  assert.ok(short >= 16, `minimum, got ${short}`);
  assert.ok(zoneViewDistance(47, WIDE) > zoneViewDistance(20, WIDE));
  assert.ok(zoneViewDistance(20, PHONE) > zoneViewDistance(20, WIDE), "a narrow stage stands back");
});

test("one cabin (the whole 44 m) is seen from far enough to fit, not from up close", () => {
  const [only] = layoutCabinZones(["ECONOMY"]);
  const pose = cameraPoseFor(only, WIDE);
  assert.ok(distance(pose) >= 40, `got ${distance(pose)}`);
});

test("a narrow view moves the overview back until the wingspan fits with a margin", () => {
  const wide = cameraPoseFor(null, WIDE);
  for (const aspect of [0.99, 620 / 1018, PHONE, 390 / 700, 0.4]) {
    const pose = cameraPoseFor(null, aspect);
    assert.ok(distance(pose) > distance(wide), `${aspect}: further back than 16:9`);
    assert.ok(Math.abs(distance(pose) - overviewDistance(aspect)) < 1e-6);
    // The plane's half-width as seen, plus 10 %, fits half the horizontal view.
    const halfView = distance(pose) * tanHalf(horizontalFov(CAMERA_FOV, aspect));
    assert.ok(OVERVIEW_HALF_SPAN * 1.1 <= halfView + 1e-6, `${aspect}: wingspan fits`);
  }
});

test("the overview is about 78 m from the plane on a 16:9 stage", () => {
  assert.ok(Math.abs(distance(cameraPoseFor(null, WIDE)) - 78) < 1e-6);
});

test("square and wider stages keep the 78 m overview; the wingspan rule is for aspect below 1", () => {
  for (const aspect of [1, 4 / 3, WIDE, 3]) {
    assert.ok(Math.abs(distance(cameraPoseFor(null, aspect)) - 78) < 1e-6, `${aspect}: 78 m`);
  }
  assert.ok(distance(cameraPoseFor(null, 0.99)) > 78, "just below 1 stands back");
});
