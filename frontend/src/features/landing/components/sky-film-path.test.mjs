// Unit tests for the home page's 3D film path (PR 13, part 3). Run with `npm test` (Node's
// built-in test runner; Node strips the TypeScript types of sky-film-path.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BEATS,
  CABIN_LIGHTS_UNTIL,
  CABIN_START,
  COCKPIT_CLOUDS,
  COCKPIT_INTERIOR,
  COCKPIT_KEYFRAMES,
  COCKPIT_OFFSET,
  CUT_CLOSED_Y,
  CUT_OPEN_Y,
  CUT_START_Y,
  FILM_FOV,
  FILM_KEYFRAMES,
  SCENE_SWITCH_AT,
  WHITEOUT_IN,
  WHITEOUT_OUT,
  FILM_CABIN,
  beatAt,
  ceilingShownAt,
  cabinLightsOn,
  cabinProgress,
  cutHeightAt,
  filmPoseAt,
  follow,
  scrollCueAt,
  sectionProgress,
  whiteoutAt,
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
import {
  CLOUD_GROWTH,
  EXPLORER_CLOUDS,
  cloudBottomY,
  cloudTopY,
} from "../../flights/customer/components/cabin-explorer/cloud-layout.ts";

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
/** p values from a to b (inclusive) in steps. */
const range = (a, b, step) => Array.from({ length: Math.floor((b - a) / step + 1e-9) + 1 }, (_, index) => a + index * step);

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

/** A point in normalised screen space (-1..1 across and up the view), for a pose and aspect. */
function onScreen(pose, aspect, point) {
  const { forward, right, up } = axes(pose);
  const v = sub(point, pose.position);
  const depth = dot(v, forward);
  const tanV = Math.tan((FILM_FOV * Math.PI) / 360);
  return { x: dot(v, right) / depth / (tanV * aspect), y: dot(v, up) / depth / tanV, depth };
}

// The cockpit part ------------------------------------------------------------------------------

test("the parts follow each other: cockpit, whiteout around the switch, then the A380", () => {
  assert.equal(COCKPIT_KEYFRAMES[0].p, 0);
  assert.equal(COCKPIT_KEYFRAMES.at(-1).p, SCENE_SWITCH_AT);
  assert.equal(FILM_KEYFRAMES[0].p, CABIN_START);
  assert.equal(FILM_KEYFRAMES.at(-1).p, 1);
  assert.ok(WHITEOUT_IN[0] === 0.18 && WHITEOUT_OUT[1] === 0.24 && CABIN_START === 0.24);
  assert.ok(WHITEOUT_IN[1] <= SCENE_SWITCH_AT && SCENE_SWITCH_AT <= WHITEOUT_OUT[0], "the switch is under full white");
  for (const keys of [COCKPIT_KEYFRAMES, FILM_KEYFRAMES]) {
    for (let index = 1; index < keys.length; index++) assert.ok(keys[index].p > keys[index - 1].p);
  }
});

test("the cockpit stands far above the A380, out of all its views", () => {
  assert.ok(COCKPIT_OFFSET[1] >= 250);
  for (const p of range(CABIN_START, 1, 0.01)) {
    const pose = filmPoseAt(p);
    const { y, depth } = onScreen(pose, WIDE, COCKPIT_OFFSET);
    assert.ok(depth <= 0 || Math.abs(y) > 1, `the cockpit is out of view at ${p}`);
  }
});

test("before the switch the camera is inside the cockpit, at the captain's seat, looking out ahead", () => {
  const inside = (point) =>
    [0, 1, 2].every((axis) => {
      const local = point[axis] - COCKPIT_OFFSET[axis];
      return local > COCKPIT_INTERIOR.min[axis] && local < COCKPIT_INTERIOR.max[axis];
    });
  for (const p of range(0, SCENE_SWITCH_AT - 0.001, 0.005)) {
    const { position, target } = filmPoseAt(p);
    assert.ok(inside(position), `inside the cockpit at ${p}: ${position}`);
    assert.ok(position[0] - COCKPIT_OFFSET[0] > 0, "the captain's side (+x, the left facing the nose)");
    assert.ok(target[2] - position[2] > 15, "looking forward, towards the nose");
    assert.ok(target[1] >= position[1], "level or a little up, at the sky");
  }
  // A slow drift forward, never back.
  let last = -Infinity;
  for (const p of range(0, SCENE_SWITCH_AT - 0.001, 0.005)) {
    const z = filmPoseAt(p).position[2];
    assert.ok(z >= last - EPSILON);
    last = z;
  }
  const drift = filmPoseAt(SCENE_SWITCH_AT - 1e-6).position[2] - filmPoseAt(0).position[2];
  assert.ok(drift > 0 && drift < 0.3, `drift ${drift}`);
});

test("the whiteout: clear, fading in from 0.18, fully white over the switch, clear again by 0.24", () => {
  assert.equal(whiteoutAt(0), 0);
  assert.equal(whiteoutAt(0.17), 0);
  assert.ok(whiteoutAt(0.19) > 0 && whiteoutAt(0.19) < 1);
  for (const p of range(WHITEOUT_IN[1], WHITEOUT_OUT[0], 0.001)) assert.equal(whiteoutAt(p), 1, `white at ${p}`);
  assert.equal(whiteoutAt(SCENE_SWITCH_AT), 1);
  assert.ok(whiteoutAt(0.23) > 0 && whiteoutAt(0.23) < 1);
  assert.equal(whiteoutAt(CABIN_START), 0);
  assert.equal(whiteoutAt(1), 0);
});

test("the camera jumps to the Economy aisle only under the white, and holds there until it clears", () => {
  const before = filmPoseAt(SCENE_SWITCH_AT - 1e-6).position;
  const after = filmPoseAt(SCENE_SWITCH_AT).position;
  assert.ok(Math.hypot(...sub(before, after)) > 100, "a jump");
  assert.equal(whiteoutAt(SCENE_SWITCH_AT - 1e-6), 1);
  for (const p of range(SCENE_SWITCH_AT, CABIN_START, 0.005)) assert.deepEqual(filmPoseAt(p), filmPoseAt(CABIN_START));
  // Anywhere the camera moves fast enough to show the jump, the screen is white.
  for (const p of range(0, 1 - 0.001, 0.001)) {
    const step = Math.hypot(...sub(filmPoseAt(p + 0.001).position, filmPoseAt(p).position));
    if (step > 20) assert.equal(whiteoutAt(p), 1, `a ${step} m step at ${p}`);
  }
});

test("clouds fill the windshield view, and none is near the cockpit or near the A380", () => {
  const pose = filmPoseAt(0);
  const seen = COCKPIT_CLOUDS.filter((cloud) => {
    const { x, y, depth } = onScreen(pose, WIDE, cloud.position);
    return depth > 0 && Math.abs(x) < 1 && Math.abs(y) < 1;
  });
  assert.ok(seen.length >= 2, `${seen.length} clouds ahead`);
  for (const cloud of COCKPIT_CLOUDS) {
    // The gap between the cockpit's box and everything the cloud's sprites can reach.
    const sprite = ((cloud.volume + CLOUD_GROWTH) * Math.SQRT2) / 2;
    const gap = Math.hypot(
      ...[0, 1, 2].map((axis) => {
        const low = COCKPIT_OFFSET[axis] + COCKPIT_INTERIOR.min[axis];
        const high = COCKPIT_OFFSET[axis] + COCKPIT_INTERIOR.max[axis];
        const reach = cloud.bounds[axis] + sprite;
        return Math.max(0, low - (cloud.position[axis] + reach), cloud.position[axis] - reach - high);
      }),
    );
    assert.ok(gap >= 15, `${cloud.seed} is ${gap.toFixed(1)} m from the cockpit`);
    // Above every A380 camera (at most y 60) and the plane itself.
    assert.ok(cloudBottomY(cloud) > 70, `above the A380 part: ${cloudBottomY(cloud)}`);
  }
});

test("the A380's cloud deck stays below the plane, so it never hides it", () => {
  for (const cloud of EXPLORER_CLOUDS) assert.ok(cloudTopY(cloud) < -10, `${cloud.seed}: ${cloudTopY(cloud)}`);
  for (const p of range(CABIN_START, 1, 0.01)) assert.ok(filmPoseAt(p).position[1] > 0, "every A380 camera is above the deck");
});

// The A380 part ---------------------------------------------------------------------------------

test("the A380 part keeps its original timing, scaled into 0.24..1", () => {
  assert.equal(cabinProgress(0), CABIN_START);
  assert.equal(cabinProgress(1), 1);
  assert.deepEqual(
    FILM_KEYFRAMES.map((key) => key.p),
    [0, 0.2, 0.4, 0.6, 0.85, 1].map(cabinProgress),
  );
});

test("the path passes through every keyframe", () => {
  for (const key of [...COCKPIT_KEYFRAMES.slice(0, 1), ...FILM_KEYFRAMES]) {
    const pose = filmPoseAt(key.p);
    pose.position.forEach((value, axis) => assert.ok(Math.abs(value - key.position[axis]) < EPSILON, `p ${key.p} position`));
    pose.target.forEach((value, axis) => assert.ok(Math.abs(value - key.target[axis]) < EPSILON, `p ${key.p} target`));
  }
  // The cockpit's last keyframe is reached just before the switch.
  const last = COCKPIT_KEYFRAMES.at(-1);
  const pose = filmPoseAt(last.p - 1e-9);
  pose.position.forEach((value, axis) => assert.ok(Math.abs(value - last.position[axis]) < 1e-6));
});

test("the path is monotone between keyframes: no coordinate overshoots its two keyframes", () => {
  for (const keys of [COCKPIT_KEYFRAMES, FILM_KEYFRAMES]) {
    for (let index = 0; index < keys.length - 1; index++) {
      const a = keys[index];
      const b = keys[index + 1];
      for (let step = 0; step < 50; step++) {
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
  }
});

test("p outside 0..1 is clamped", () => {
  assert.deepEqual(filmPoseAt(-1), filmPoseAt(0));
  assert.deepEqual(filmPoseAt(2), filmPoseAt(1));
  assert.deepEqual(filmPoseAt(Number.NaN), filmPoseAt(0));
});

test("from the switch: seated in the Economy aisle, inside the fuselage, looking forward", () => {
  const { position, target } = filmPoseAt(CABIN_START);
  assert.ok(Math.abs(position[0]) < CABIN_INNER_HALF_WIDTH, "inside the walls");
  assert.ok(position[1] > CABIN_FLOOR_Y && position[1] < CABIN_TOP_Y, "between floor and roof");
  const economy = layoutCabinZones([...CABIN_ORDER]).find((zone) => zone.category === "ECONOMY");
  assert.ok(position[2] < economy.zStart && position[2] > economy.zEnd, "in the Economy cabin");
  assert.ok(target[2] > position[2], "looking towards the nose");
  assert.equal(target[1], position[1], "level");
});

test("the camera stays inside the cabin until the roof is open, and is above it later", () => {
  for (const p of range(SCENE_SWITCH_AT, cabinProgress(0.2), 0.005)) {
    const { position } = filmPoseAt(p);
    assert.ok(position[1] < CABIN_TOP_Y, `inside at ${p}`);
    assert.ok(position[1] >= 6.4 - EPSILON, `never lower than eye level at ${p}`);
  }
  assert.ok(filmPoseAt(cabinProgress(0.4)).position[1] > CABIN_TOP_Y);
  // While the camera crosses the roof line, the roof there is already cut below it.
  for (const p of range(cabinProgress(0.2), cabinProgress(0.4), 0.004)) {
    const { position } = filmPoseAt(p);
    if (position[1] > cutHeightAt(p) - 0.5) assert.ok(cutHeightAt(p) < CABIN_TOP_Y, `roof open at ${p}`);
  }
});

test("at the top of the rise the camera looks down at the seats", () => {
  const { position, target } = filmPoseAt(cabinProgress(0.4));
  assert.ok(target[1] < position[1] - 5);
});

/** The plane's bounding box corners (wingspan, length, wheels to fin top). */
const PLANE_BOX_CORNERS = [-40, 40].flatMap((x) =>
  [-1, 24].flatMap((y) => [-42, 40].map((z) => [x, y, z])),
);

test("p = 1: the whole plane is in view on a 16:9 stage (bounding sphere)", () => {
  assert.ok(sphereInView(filmPoseAt(1), WIDE, PLANE_SPHERE));
});

test("the 3/4 view has every corner of the plane's box on screen", () => {
  for (const corner of PLANE_BOX_CORNERS) {
    const { x, y, depth } = onScreen(filmPoseAt(cabinProgress(0.85)), WIDE, corner);
    assert.ok(depth > 0 && Math.abs(x) < 1 && Math.abs(y) < 1, `${corner}: ${x}, ${y}`);
  }
});

test("the 3/4 view and the end keep the plane in the lower half of the frame", () => {
  for (const p of [cabinProgress(0.85), 1]) {
    const pose = filmPoseAt(p);
    const { up } = axes(pose);
    assert.ok(dot(sub(PLANE_SPHERE.center, pose.position), up) < 0, `p ${p}: below the centre`);
  }
});

test("the roof: closed in the cockpit and at the start of the A380 part, open at the top, closed at 1", () => {
  assert.equal(cutHeightAt(0), CUT_CLOSED_Y);
  assert.equal(cutHeightAt(CABIN_START), CUT_CLOSED_Y);
  assert.ok(Math.abs(cutHeightAt(cabinProgress(0.45)) - CUT_OPEN_Y) < EPSILON);
  assert.equal(cutHeightAt(1), CUT_CLOSED_Y);
  // Closed means above the fuselage top; the first open step starts just above it.
  assert.ok(CUT_CLOSED_Y > CABIN_TOP_Y && CUT_START_Y > CABIN_TOP_Y);
  for (const p of range(0, 1, 0.01)) {
    const cut = cutHeightAt(p);
    assert.ok(cut === CUT_CLOSED_Y || (cut <= CUT_START_Y && cut >= CUT_OPEN_Y - EPSILON), `${p}: ${cut}`);
  }
});

test("the cut range is the whole passenger section", () => {
  assert.equal(ZONE_Z_FRONT, 28.6);
  assert.equal(ZONE_Z_BACK, -15.6);
});

test("bins and ceiling strips: shown in the aisle shots only, hidden in the cockpit and from the rise on", () => {
  assert.deepEqual(FILM_CABIN, { topY: CABIN_TOP_Y, halfWidth: CABIN_INNER_HALF_WIDTH, zFront: ZONE_Z_FRONT, zBack: ZONE_Z_BACK });
  assert.equal(ceilingShownAt(0.1), false, "the cockpit");
  for (const p of range(SCENE_SWITCH_AT, cabinProgress(0.2) - 0.001, 0.005)) assert.equal(ceilingShownAt(p), true, `aisle at ${p}`);
  for (const p of range(cabinProgress(0.2) + 0.001, 1, 0.005)) {
    assert.equal(ceilingShownAt(p), false, `rise and after at ${p}`);
  }
  // Never shown with the roof open or the camera above the fuselage.
  for (const p of range(0, 1, 0.002)) {
    if (ceilingShownAt(p)) {
      assert.equal(cutHeightAt(p), CUT_CLOSED_Y);
      assert.ok(filmPoseAt(p).position[1] < CABIN_TOP_Y);
    }
  }
});

test("the cabin lights: off in the cockpit, on from the switch until the camera is well above the cabin", () => {
  assert.equal(CABIN_LIGHTS_UNTIL, cabinProgress(0.45));
  assert.equal(cabinLightsOn(0.1), false);
  assert.equal(cabinLightsOn(SCENE_SWITCH_AT), true);
  assert.equal(whiteoutAt(SCENE_SWITCH_AT), 1, "they come on under the white");
  assert.equal(cabinLightsOn(cabinProgress(0.3)), true);
  assert.equal(cabinLightsOn(CABIN_LIGHTS_UNTIL), false);
});

test("titles: beat1 on the cockpit view, gone before the white; beat2 only in its window; beat3 stays", () => {
  assert.deepEqual(beatAt(0, BEATS.beat1), { shown: 1, rise: 0 });
  assert.equal(beatAt(WHITEOUT_IN[0], BEATS.beat1).shown, 0);
  assert.ok(BEATS.beat1.leave[1] <= WHITEOUT_IN[0]);
  assert.deepEqual(BEATS.beat2.enter, [cabinProgress(0.32), cabinProgress(0.4)]);
  assert.deepEqual(BEATS.beat2.leave, [cabinProgress(0.52), cabinProgress(0.6)]);
  assert.deepEqual(BEATS.beat3.enter, [cabinProgress(0.84), cabinProgress(0.92)]);
  assert.equal(beatAt(cabinProgress(0.3), BEATS.beat2).shown, 0);
  assert.equal(beatAt(cabinProgress(0.3), BEATS.beat2).rise, 1);
  assert.equal(beatAt(cabinProgress(0.46), BEATS.beat2).shown, 1);
  assert.equal(beatAt(cabinProgress(0.6), BEATS.beat2).shown, 0);
  assert.equal(beatAt(cabinProgress(0.6), BEATS.beat2).rise, 0, "a leaving title goes soft, it does not drop");
  assert.equal(beatAt(cabinProgress(0.8), BEATS.beat3).shown, 0);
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
