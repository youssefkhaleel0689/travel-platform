// Unit tests for the home page's 3D film path (PR 13, part 3). Run with `npm test` (Node's
// built-in test runner; Node strips the TypeScript types of sky-film-path.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BEATS,
  CABIN_LIGHTS_UNTIL,
  CUT_CLOSED_Y,
  CUT_OPEN_Y,
  CUT_START_Y,
  FILM_FOV,
  FILM_KEYFRAMES,
  beatAt,
  cutHeightAt,
  filmPoseAt,
  follow,
  scrollCueAt,
  sectionProgress,
} from "./sky-film-path.ts";
import {
  CABIN_FLOOR_Y,
  CABIN_TOP_Y,
  ZONE_Z_BACK,
  ZONE_Z_FRONT,
  layoutCabinZones,
  CABIN_ORDER,
} from "../../flights/customer/components/cabin-explorer/cabin-zones.ts";
import { CABIN_INNER_HALF_WIDTH } from "../../flights/customer/components/cabin-explorer/cabin-seats.ts";

const EPSILON = 1e-9;
const WIDE = 16 / 9;
/**
 * A sphere around the whole plane model: wingspan x -39.9..39.9, length about z -42..40, from
 * the wheels (y -1) to the fin top (about y 24).
 */
const PLANE_SPHERE = { center: [0, 10, -1], radius: 48 };

const sub = (a, b) => a.map((value, index) => value - b[index]);
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const unit = (v) => {
  const length = Math.hypot(...v);
  return v.map((value) => value / length);
};

/** The camera's view axes for a pose (y up, like three.js' lookAt). */
function axes({ position, target }) {
  const forward = unit(sub(target, position));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  return { forward, right, up };
}

/** Whether a sphere is wholly inside the camera's view (all four side planes). */
function sphereInView(pose, aspect, { center, radius }) {
  const { forward, right, up } = axes(pose);
  const v = sub(center, pose.position);
  const depth = dot(v, forward);
  const halfV = (FILM_FOV * Math.PI) / 360;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  const inV = depth * Math.sin(halfV) - Math.abs(dot(v, up)) * Math.cos(halfV) >= radius;
  const inH = depth * Math.sin(halfH) - Math.abs(dot(v, right)) * Math.cos(halfH) >= radius;
  return inV && inH;
}

test("the keyframes are in order of p, from 0 to 1", () => {
  assert.equal(FILM_KEYFRAMES[0].p, 0);
  assert.equal(FILM_KEYFRAMES.at(-1).p, 1);
  for (let index = 1; index < FILM_KEYFRAMES.length; index++) {
    assert.ok(FILM_KEYFRAMES[index].p > FILM_KEYFRAMES[index - 1].p);
  }
});

test("the path passes through every keyframe", () => {
  for (const key of FILM_KEYFRAMES) {
    const pose = filmPoseAt(key.p);
    pose.position.forEach((value, axis) => assert.ok(Math.abs(value - key.position[axis]) < EPSILON, `p ${key.p} position`));
    pose.target.forEach((value, axis) => assert.ok(Math.abs(value - key.target[axis]) < EPSILON, `p ${key.p} target`));
  }
});

test("the path is monotone between keyframes: no coordinate overshoots its two keyframes", () => {
  for (let index = 0; index < FILM_KEYFRAMES.length - 1; index++) {
    const a = FILM_KEYFRAMES[index];
    const b = FILM_KEYFRAMES[index + 1];
    for (let step = 0; step <= 50; step++) {
      const pose = filmPoseAt(a.p + ((b.p - a.p) * step) / 50);
      for (const key of ["position", "target"]) {
        pose[key].forEach((value, axis) => {
          const low = Math.min(a[key][axis], b[key][axis]) - EPSILON;
          const high = Math.max(a[key][axis], b[key][axis]) + EPSILON;
          assert.ok(value >= low && value <= high, `${key}[${axis}] between p ${a.p} and ${b.p}: ${value}`);
        });
      }
    }
  }
});

test("p outside 0..1 is clamped", () => {
  assert.deepEqual(filmPoseAt(-1), filmPoseAt(0));
  assert.deepEqual(filmPoseAt(2), filmPoseAt(1));
  assert.deepEqual(filmPoseAt(Number.NaN), filmPoseAt(0));
});

test("p = 0: seated in the Economy aisle, inside the fuselage, looking forward", () => {
  const { position, target } = filmPoseAt(0);
  assert.ok(Math.abs(position[0]) < CABIN_INNER_HALF_WIDTH, "inside the walls");
  assert.ok(position[1] > CABIN_FLOOR_Y && position[1] < CABIN_TOP_Y, "between floor and roof");
  const economy = layoutCabinZones([...CABIN_ORDER]).find((zone) => zone.category === "ECONOMY");
  assert.ok(position[2] < economy.zStart && position[2] > economy.zEnd, "in the Economy cabin");
  assert.ok(target[2] > position[2], "looking towards the nose");
  assert.equal(target[1], position[1], "level");
});

test("the camera stays inside the cabin until the roof is open, and is above it at p = 0.4", () => {
  for (let p = 0; p <= 0.2; p += 0.01) {
    const { position } = filmPoseAt(p);
    assert.ok(position[1] < CABIN_TOP_Y, `inside at ${p}`);
    assert.ok(position[1] >= 6.4 - EPSILON, `never lower than eye level at ${p}`);
  }
  assert.ok(filmPoseAt(0.4).position[1] > CABIN_TOP_Y);
  // While the camera crosses the roof line, the roof there is already cut below it.
  for (let p = 0.2; p <= 0.4; p += 0.005) {
    const { position } = filmPoseAt(p);
    if (position[1] > cutHeightAt(p) - 0.5) assert.ok(cutHeightAt(p) < CABIN_TOP_Y, `roof open at ${p}`);
  }
});

test("p = 0.4 looks down at the seats", () => {
  const { position, target } = filmPoseAt(0.4);
  assert.ok(target[1] < position[1] - 5);
});

/** The plane's bounding box corners (wingspan, length, wheels to fin top). */
const PLANE_BOX_CORNERS = [-40, 40].flatMap((x) =>
  [-1, 24].flatMap((y) => [-42, 40].map((z) => [x, y, z])),
);

/** A point in normalised screen space (-1..1 across and up the view), for a pose and aspect. */
function onScreen(pose, aspect, point) {
  const { forward, right, up } = axes(pose);
  const v = sub(point, pose.position);
  const depth = dot(v, forward);
  const tanV = Math.tan((FILM_FOV * Math.PI) / 360);
  return { x: dot(v, right) / depth / (tanV * aspect), y: dot(v, up) / depth / tanV, depth };
}

test("p = 1: the whole plane is in view on a 16:9 stage (bounding sphere)", () => {
  assert.ok(sphereInView(filmPoseAt(1), WIDE, PLANE_SPHERE));
});

test("p = 0.85: the 3/4 view has every corner of the plane's box on screen", () => {
  for (const corner of PLANE_BOX_CORNERS) {
    const { x, y, depth } = onScreen(filmPoseAt(0.85), WIDE, corner);
    assert.ok(depth > 0 && Math.abs(x) < 1 && Math.abs(y) < 1, `${corner}: ${x}, ${y}`);
  }
});

test("the 3/4 view and the end keep the plane in the lower half of the frame", () => {
  for (const p of [0.85, 1]) {
    const pose = filmPoseAt(p);
    const { up } = axes(pose);
    assert.ok(dot(sub(PLANE_SPHERE.center, pose.position), up) < 0, `p ${p}: below the centre`);
  }
});

test("the roof: closed at 0, open at 0.45, closed again at 1", () => {
  assert.equal(cutHeightAt(0), CUT_CLOSED_Y);
  assert.ok(Math.abs(cutHeightAt(0.45) - CUT_OPEN_Y) < EPSILON);
  assert.equal(cutHeightAt(1), CUT_CLOSED_Y);
  // Closed means above the fuselage top; the first open step starts just above it.
  assert.ok(CUT_CLOSED_Y > CABIN_TOP_Y && CUT_START_Y > CABIN_TOP_Y);
  for (let p = 0; p <= 1; p += 0.01) {
    const cut = cutHeightAt(p);
    assert.ok(cut === CUT_CLOSED_Y || (cut <= CUT_START_Y && cut >= CUT_OPEN_Y - EPSILON), `${p}: ${cut}`);
  }
});

test("the cut range is the whole passenger section", () => {
  assert.equal(ZONE_Z_FRONT, 28.6);
  assert.equal(ZONE_Z_BACK, -15.6);
});

test("the cabin lights are on until the camera is well above the cabin", () => {
  assert.ok(CABIN_LIGHTS_UNTIL > 0.4 && CABIN_LIGHTS_UNTIL < 0.6);
});

test("titles: beat1 visible at load and gone by 0.12; beat2 only in its window; beat3 stays", () => {
  assert.deepEqual(beatAt(0, BEATS.beat1), { shown: 1, rise: 0 });
  assert.equal(beatAt(0.12, BEATS.beat1).shown, 0);
  assert.equal(beatAt(0.3, BEATS.beat2).shown, 0);
  assert.equal(beatAt(0.3, BEATS.beat2).rise, 1);
  assert.equal(beatAt(0.46, BEATS.beat2).shown, 1);
  assert.equal(beatAt(0.6, BEATS.beat2).shown, 0);
  assert.equal(beatAt(0.6, BEATS.beat2).rise, 0, "a leaving title goes soft, it does not drop");
  assert.equal(beatAt(0.8, BEATS.beat3).shown, 0);
  assert.equal(beatAt(1, BEATS.beat3).shown, 1);
  assert.equal(scrollCueAt(0), 1);
  assert.equal(scrollCueAt(0.02), 0);
});

test("follow: the same distance after the same time at 60 and 120 Hz", () => {
  let at60 = 0;
  let at120 = 0;
  for (let frame = 0; frame < 30; frame++) at60 = follow(at60, 1, 1 / 60);
  for (let frame = 0; frame < 60; frame++) at120 = follow(at120, 1, 1 / 120);
  assert.ok(Math.abs(at60 - at120) < 1e-9);
  assert.ok(at60 > 0.9 && at60 < 1);
  assert.equal(follow(0.5, 1, 0), 0.5);
  assert.ok(follow(0, 1, 10) < 1, "a long pause is capped");
});

test("sectionProgress: 0 at the top bar, 1 when the section's bottom meets the viewport's", () => {
  // A 5000 px section, a 1000 px viewport, a 64 px top bar: 5000 - 936 px of travel.
  assert.equal(sectionProgress(64, 5000, 1000, 64), 0);
  assert.equal(sectionProgress(64 - 4064, 5000, 1000, 64), 1);
  assert.ok(Math.abs(sectionProgress(64 - 2032, 5000, 1000, 64) - 0.5) < EPSILON);
  assert.equal(sectionProgress(500, 5000, 1000, 64), 0, "below the top bar");
  assert.equal(sectionProgress(0, 500, 1000, 64), 0, "a section no taller than the stage");
});
