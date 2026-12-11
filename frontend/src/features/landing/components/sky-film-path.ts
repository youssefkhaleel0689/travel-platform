// The camera path, roof cut and title timing of the home page's 3D film (PR 13, part 3).
// Pure: no React, no three.js, so `npm test` runs it with Node alone.
//
// Everything is a function of the section's scroll progress p (0 at the top, 1 at the end):
// - 0 to 0.21: in a 737 cockpit flying high above the clouds (its own group, far above the
//   A380), looking out through the windshield and drifting slowly forward;
// - 0.18 to 0.24: a cloud whiteout (a white layer in the page); at 0.21, under full white, the
//   camera moves to the A380's Economy aisle;
// - 0.24 to 1: the A380 path (the aisle, up through the opening roof, out to the whole plane).
//
// The A380 model (public/models/cabin-plane.glb, see cabin-zones.ts), in metres: nose to +z,
// the plane's right to -x; the cabin floor is at y 5.3, the fuselage top at y 10; the passenger
// section runs from z -15.6 to 28.6, Economy (all four cabins present) from z -15.6 to 2.07, and
// its two aisles are at x ±1.32.
//
// The cockpit model (public/models/cockpit.glb), in its own metres: nose to +z (its instrument
// panel is at z 0.5 to 1.5, the empty pilots' space behind it), the captain's seat on the +x
// side; the cockpit interior spans x -0.95..0.97, y 0.61..2.92, z -1.07..2.32.

import type { CloudSpec } from "../../flights/customer/components/cabin-explorer/cloud-layout";

export type Vec3 = [number, number, number];
export type FilmPose = { position: Vec3; target: Vec3 };
export type FilmKeyframe = { p: number } & FilmPose;

/**
 * The stage's colour before the scene has loaded: a dark dusk, like the cockpit's first frame,
 * so the swap does not flash. Kept here, not in the scene, so the page's first JavaScript can
 * use it without three.js.
 */
export const DUSK_BACKDROP = "#211c27";

/** The film camera's vertical field of view, in degrees. */
export const FILM_FOV = 40;

/** Where the cockpit model stands in the scene: 300 m above the A380, out of its views. */
export const COCKPIT_OFFSET: Vec3 = [0, 300, 0];
/** The cockpit interior, in the cockpit model's own coordinates. */
export const COCKPIT_INTERIOR = { min: [-0.95, 0.61, -1.07], max: [0.97, 2.92, 2.32] } as const;

/** A point in the cockpit model's coordinates, placed in the scene. */
function inCockpit([x, y, z]: Vec3): Vec3 {
  return [x + COCKPIT_OFFSET[0], y + COCKPIT_OFFSET[1], z + COCKPIT_OFFSET[2]];
}

/** The whiteout: in, fully white, out. The scene switches in the middle of the white. */
export const WHITEOUT_IN = [0.18, 0.205] as const;
export const WHITEOUT_OUT = [0.215, 0.24] as const;
export const SCENE_SWITCH_AT = 0.21;
/** The A380 part starts when the white has cleared. */
export const CABIN_START = 0.24;

/** The A380 part's progress: its original 0..1 timing, scaled into CABIN_START..1. */
export function cabinProgress(original: number): number {
  return CABIN_START + (1 - CABIN_START) * original;
}

/**
 * The cockpit part: the captain's eye point (checked by casting rays through the model: the
 * windshield is in front, over the glareshield), looking out and a little up at the clouds,
 * drifting 12 cm forward.
 */
export const COCKPIT_KEYFRAMES: readonly FilmKeyframe[] = [
  { p: 0, position: inCockpit([0.4, 2.15, 0.5]), target: inCockpit([0.1, 2.6, 20]) },
  { p: SCENE_SWITCH_AT, position: inCockpit([0.4, 2.15, 0.62]), target: inCockpit([0.1, 2.6, 20.12]) },
];

/** Seated eye level in the cabin, and the right-hand (-x) Economy aisle. */
const EYE_Y = 6.4;
const AISLE_X = -1.32;

/**
 * The A380 part's keyframes, in order of p. Between them each coordinate follows a monotone
 * cubic (see interpolate below): a smooth curve through every keyframe that never overshoots, so
 * the camera never dips into the seats or the floor on its way up.
 */
export const FILM_KEYFRAMES: readonly FilmKeyframe[] = [
  // In the Economy aisle near the tail end of the cabin, looking forward along it.
  { p: cabinProgress(0), position: [AISLE_X, EYE_Y, -12], target: [AISLE_X, EYE_Y, 20] },
  // The same view, a little further forward (a slow drift).
  { p: cabinProgress(0.2), position: [AISLE_X, EYE_Y, -9], target: [AISLE_X, EYE_Y, 23] },
  // Straight up through the opened roof, looking down at the seats. The target is a little
  // ahead of the camera, never straight below it (looking straight down has no "up").
  { p: cabinProgress(0.4), position: [AISLE_X, 14, -9], target: [0, 5.8, -3] },
  // Above and to the plane's right: the four open cabins seen from above.
  { p: cabinProgress(0.6), position: [-24, 40, 2], target: [0, 6, 6.5] },
  // A wide 3/4 view from the front right: the whole plane, low in the frame, lots of sky.
  { p: cabinProgress(0.85), position: [-95, 46, 116], target: [0, 15, 0] },
  // Further back still: the plane small in the sky.
  { p: 1, position: [-122, 60, 150], target: [0, 26, 0] },
];

/**
 * Clouds around the cockpit, in scene coordinates: ahead of the nose at about its height, and a
 * deck far below it. All far above the A380 and every A380 camera (cloud-layout.ts has the A380's).
 */
export const COCKPIT_CLOUDS: readonly CloudSpec[] = [
  { seed: 101, position: [-40, 296, 150], bounds: [50, 5, 30], volume: 50, segments: 6, opacity: 0.5, shade: 0 },
  { seed: 113, position: [60, 302, 215], bounds: [60, 6, 35], volume: 55, segments: 6, opacity: 0.5, shade: 0 },
  { seed: 127, position: [0, 290, 300], bounds: [120, 6, 50], volume: 65, segments: 7, opacity: 0.45, shade: 0 },
  // The deck far below the cockpit, and its faint base.
  { seed: 139, position: [10, 215, 180], bounds: [160, 4, 140], volume: 85, segments: 9, opacity: 0.45, shade: 0 },
  { seed: 149, position: [0, 192, 200], bounds: [220, 4, 200], volume: 95, segments: 8, opacity: 0.3, shade: 1 },
];

/** p limited to 0..1 (NaN counts as 0). */
export function clampProgress(p: number): number {
  return Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
}

/**
 * Tangents for a monotone cubic through (xs, ys) (Fritsch–Butland): zero where the values turn
 * or stay flat, a weighted harmonic mean of the neighbouring slopes elsewhere, and zero at both
 * ends, so each part starts and ends slowly.
 */
function monotoneTangents(xs: readonly number[], ys: readonly number[]): number[] {
  const n = xs.length;
  const slopes: number[] = [];
  for (let k = 0; k < n - 1; k++) slopes.push((ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]));
  const tangents = new Array<number>(n).fill(0);
  for (let k = 1; k < n - 1; k++) {
    const before = slopes[k - 1];
    const after = slopes[k];
    if (before * after <= 0) continue;
    const h0 = xs[k] - xs[k - 1];
    const h1 = xs[k + 1] - xs[k];
    tangents[k] = (3 * (h0 + h1)) / ((2 * h1 + h0) / before + (h1 + 2 * h0) / after);
  }
  return tangents;
}

/** One coordinate of the curve at x, by cubic Hermite interpolation between the keyframes. */
function interpolate(xs: readonly number[], ys: readonly number[], tangents: readonly number[], x: number): number {
  let k = 0;
  while (k < xs.length - 2 && x > xs[k + 1]) k++;
  const h = xs[k + 1] - xs[k];
  const t = Math.min(1, Math.max(0, (x - xs[k]) / h));
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * ys[k] +
    (t3 - 2 * t2 + t) * h * tangents[k] +
    (-2 * t3 + 3 * t2) * ys[k + 1] +
    (t3 - t2) * h * tangents[k + 1]
  );
}

type Channel = { values: number[]; tangents: number[] };
type Segment = { ps: number[]; channels: Channel[] };

/** Six channels (position x y z, target x y z) for a run of keyframes. Built once. */
function segment(keys: readonly FilmKeyframe[]): Segment {
  const ps = keys.map((key) => key.p);
  const channel = (pick: (key: FilmKeyframe) => number): Channel => {
    const values = keys.map(pick);
    return { values, tangents: monotoneTangents(ps, values) };
  };
  return {
    ps,
    channels: [0, 1, 2].flatMap((axis) => [channel((key) => key.position[axis]), channel((key) => key.target[axis])]),
  };
}

const COCKPIT_SEGMENT = segment(COCKPIT_KEYFRAMES);
const CABIN_SEGMENT = segment(FILM_KEYFRAMES);

function poseOn({ ps, channels }: Segment, x: number): FilmPose {
  const [px, tx, py, ty, pz, tz] = channels.map((c) => interpolate(ps, c.values, c.tangents, x));
  return { position: [px, py, pz], target: [tx, ty, tz] };
}

/**
 * The camera's position and target at progress p: the cockpit before the switch, the A380 after
 * it (holding the aisle view until the white clears at CABIN_START).
 */
export function filmPoseAt(p: number): FilmPose {
  const x = clampProgress(p);
  if (x < SCENE_SWITCH_AT) return poseOn(COCKPIT_SEGMENT, x);
  return poseOn(CABIN_SEGMENT, Math.max(x, CABIN_START));
}

/** Smooth 0..1 step between edge0 and edge1. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** The white layer's opacity at progress p. */
export function whiteoutAt(p: number): number {
  const x = clampProgress(p);
  return smoothstep(WHITEOUT_IN[0], WHITEOUT_IN[1], x) * (1 - smoothstep(WHITEOUT_OUT[0], WHITEOUT_OUT[1], x));
}

/** The roof cut height when nothing is cut: above the whole plane (its fin ends near y 24). */
export const CUT_CLOSED_Y = 30;
/** The cut starts just above the fuselage top (y 10), so the jump from closed shows nothing. */
export const CUT_START_Y = 10.5;
/** The open roof: just above the windows, like the explorer's cutaway. */
export const CUT_OPEN_Y = 6.9;

/** The roof over the whole passenger section opens while the camera rises... */
const CUT_OPENING = [cabinProgress(0.2), cabinProgress(0.38)] as const;
/** ...and closes again as the camera pulls back. */
const CUT_CLOSING = [cabinProgress(0.62), cabinProgress(0.8)] as const;

/** The roof cut height at progress p: closed, opening, open, closing, closed. */
export function cutHeightAt(p: number): number {
  const x = clampProgress(p);
  if (x < CUT_OPENING[0] || x > CUT_CLOSING[1]) return CUT_CLOSED_Y;
  const opened = smoothstep(CUT_OPENING[0], CUT_OPENING[1], x) * (1 - smoothstep(CUT_CLOSING[0], CUT_CLOSING[1], x));
  return CUT_START_Y + (CUT_OPEN_Y - CUT_START_Y) * opened;
}

/** The A380's passenger cabin (as in cabin-zones.ts and cabin-seats.ts; a test keeps them equal). */
export const FILM_CABIN = { topY: 10, halfWidth: 3.2, zFront: 28.6, zBack: -15.6 } as const;

/**
 * Whether the overhead bins and ceiling strips show: only while the camera is inside the A380's
 * cabin (inside the fuselage, below its top) under a closed roof. From the rise onwards the roof
 * is cut open and the camera looks down: they would hide the seats.
 */
export function ceilingShownAt(p: number): boolean {
  const x = clampProgress(p);
  if (x < SCENE_SWITCH_AT || cutHeightAt(x) !== CUT_CLOSED_Y) return false;
  const [cx, cy, cz] = filmPoseAt(x).position;
  return (
    cy < FILM_CABIN.topY &&
    Math.abs(cx) < FILM_CABIN.halfWidth &&
    cz < FILM_CABIN.zFront &&
    cz > FILM_CABIN.zBack
  );
}

/** The cabin lights are on while the camera is in or just above the cabin. */
export const CABIN_LIGHTS_UNTIL = cabinProgress(0.45);

/**
 * Whether Economy's lights are on: from the switch (under the white, so the shader change that
 * comes with new lights is hidden) until the camera is well above the cabin.
 */
export function cabinLightsOn(p: number): boolean {
  const x = clampProgress(p);
  return x >= SCENE_SWITCH_AT && x < CABIN_LIGHTS_UNTIL;
}

export type BeatTiming = {
  /** Comes in between these two p values; null: visible from the start. */
  enter: readonly [number, number] | null;
  /** Leaves between these two p values; null: stays. */
  leave: readonly [number, number] | null;
};

/** The three title beats: the first on the cockpit view, the others re-timed with the A380 part. */
export const BEATS = {
  beat1: { enter: null, leave: [0.1, 0.16] },
  beat2: { enter: [cabinProgress(0.32), cabinProgress(0.4)], leave: [cabinProgress(0.52), cabinProgress(0.6)] },
  beat3: { enter: [cabinProgress(0.84), cabinProgress(0.92)], leave: null },
} as const satisfies Record<string, BeatTiming>;
export const SCROLL_CUE_GONE_AT = 0.02;

/**
 * A title at progress p. `shown` 0..1 drives its opacity and its blur (8px at 0, sharp at 1);
 * `rise` 1..0 lifts it a few px while it comes in. A leaving title only goes soft (rise 0).
 */
export function beatAt(p: number, { enter, leave }: BeatTiming): { shown: number; rise: number } {
  const x = clampProgress(p);
  const entered = enter ? smoothstep(enter[0], enter[1], x) : 1;
  const left = leave ? smoothstep(leave[0], leave[1], x) : 0;
  return { shown: entered * (1 - left), rise: 1 - entered };
}

/** The scroll cue's opacity at progress p. */
export function scrollCueAt(p: number): number {
  return 1 - smoothstep(0, SCROLL_CUE_GONE_AT, clampProgress(p));
}

/** Seconds for the eased progress to close about 63 % of the gap to the scroll position. */
export const FOLLOW_SECONDS = 0.12;

/**
 * Time-based damping: the same feel at 60 and 120 Hz. `dt` in seconds; a long pause (a hidden
 * tab) is capped so the film does not jump.
 */
export function follow(current: number, target: number, dt: number): number {
  const step = Math.min(Math.max(dt, 0), 0.1);
  return current + (target - current) * (1 - Math.exp(-step / FOLLOW_SECONDS));
}

/**
 * The section's progress from its position: 0 when its top meets the bottom of the top bar,
 * 1 when its bottom reaches the bottom of the viewport (the sticky stage's last moment).
 */
export function sectionProgress(top: number, height: number, viewportHeight: number, navHeight: number): number {
  const travel = height - (viewportHeight - navHeight);
  if (travel <= 0) return 0;
  return clampProgress((navHeight - top) / travel);
}
