// The camera path, roof cut and title timing of the home page's 3D film (PR 13, part 3).
// Pure: no React, no three.js, so `npm test` runs it with Node alone.
//
// Everything is a function of the section's scroll progress p (0 at the top, 1 at the end).
// The plane model (public/models/cabin-plane.glb, see cabin-zones.ts), in metres: nose to +z,
// the plane's right to -x; the cabin floor is at y 5.3, the fuselage top at y 10; the passenger
// section runs from z -15.6 to 28.6, Economy (all four cabins present) from z -15.6 to 2.07, and
// its two aisles are at x ±1.32.

export type Vec3 = [number, number, number];
export type FilmPose = { position: Vec3; target: Vec3 };
export type FilmKeyframe = { p: number } & FilmPose;

/**
 * A very dark night blue: the scene's sky and fog, and the stage's background before the scene
 * has loaded (so the swap does not show). Kept here, not in the scene, so the page's first
 * JavaScript can use it without three.js.
 */
export const NIGHT_SKY = "#05070f";

/** The film camera's vertical field of view, in degrees. */
export const FILM_FOV = 40;

/** Seated eye level in the cabin, and the right-hand (-x) Economy aisle. */
const EYE_Y = 6.4;
const AISLE_X = -1.32;

/**
 * The keyframes, in order of p. Between them each coordinate follows a monotone cubic (see
 * interpolate below): a smooth curve through every keyframe that never overshoots, so the
 * camera never dips into the seats or the floor on its way up.
 */
export const FILM_KEYFRAMES: readonly FilmKeyframe[] = [
  // In the Economy aisle near the tail end of the cabin, looking forward along it.
  { p: 0, position: [AISLE_X, EYE_Y, -12], target: [AISLE_X, EYE_Y, 20] },
  // The same view, a little further forward (a slow drift).
  { p: 0.2, position: [AISLE_X, EYE_Y, -9], target: [AISLE_X, EYE_Y, 23] },
  // Straight up through the opened roof, looking down at the seats. The target is a little
  // ahead of the camera, never straight below it (looking straight down has no "up").
  { p: 0.4, position: [AISLE_X, 14, -9], target: [0, 5.8, -3] },
  // Above and to the plane's right: the four open cabins seen from above.
  { p: 0.6, position: [-24, 40, 2], target: [0, 6, 6.5] },
  // A wide 3/4 view from the front right: the whole plane, low in the frame, lots of sky.
  { p: 0.85, position: [-95, 46, 116], target: [0, 15, 0] },
  // Further back still: the plane small in the sky.
  { p: 1, position: [-122, 60, 150], target: [0, 26, 0] },
];

/** p limited to 0..1 (NaN counts as 0). */
export function clampProgress(p: number): number {
  return Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
}

/**
 * Tangents for a monotone cubic through (xs, ys) (Fritsch–Butland): zero where the values turn
 * or stay flat, a weighted harmonic mean of the neighbouring slopes elsewhere, and zero at both
 * ends, so the film starts and ends slowly.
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
  const t = (x - xs[k]) / h;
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

const KEY_PS = FILM_KEYFRAMES.map((key) => key.p);

function channel(pick: (key: FilmKeyframe) => number): Channel {
  const values = FILM_KEYFRAMES.map(pick);
  return { values, tangents: monotoneTangents(KEY_PS, values) };
}

/** Six channels: position x y z, target x y z. Built once. */
const CHANNELS: readonly Channel[] = [0, 1, 2].flatMap((axis) => [
  channel((key) => key.position[axis]),
  channel((key) => key.target[axis]),
]);

/** The camera's position and target at progress p. */
export function filmPoseAt(p: number): FilmPose {
  const x = clampProgress(p);
  const [px, tx, py, ty, pz, tz] = CHANNELS.map((c) => interpolate(KEY_PS, c.values, c.tangents, x));
  return { position: [px, py, pz], target: [tx, ty, tz] };
}

/** Smooth 0..1 step between edge0 and edge1. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** The roof cut height when nothing is cut: above the whole plane (its fin ends near y 24). */
export const CUT_CLOSED_Y = 30;
/** The cut starts just above the fuselage top (y 10), so the jump from closed shows nothing. */
export const CUT_START_Y = 10.5;
/** The open roof: just above the windows, like the explorer's cutaway. */
export const CUT_OPEN_Y = 6.9;

/** The roof over the whole passenger section opens while the camera rises... */
const CUT_OPENING = [0.2, 0.38] as const;
/** ...and closes again as the camera pulls back. */
const CUT_CLOSING = [0.62, 0.8] as const;

/** The roof cut height at progress p: closed, opening, open, closing, closed. */
export function cutHeightAt(p: number): number {
  const x = clampProgress(p);
  if (x < CUT_OPENING[0] || x > CUT_CLOSING[1]) return CUT_CLOSED_Y;
  const opened = smoothstep(CUT_OPENING[0], CUT_OPENING[1], x) * (1 - smoothstep(CUT_CLOSING[0], CUT_CLOSING[1], x));
  return CUT_START_Y + (CUT_OPEN_Y - CUT_START_Y) * opened;
}

/** The cabin lights are on while the camera is in or just above the cabin. */
export const CABIN_LIGHTS_UNTIL = 0.45;

export type BeatTiming = {
  /** Comes in between these two p values; null: visible from the start. */
  enter: readonly [number, number] | null;
  /** Leaves between these two p values; null: stays. */
  leave: readonly [number, number] | null;
};

/** The three title beats and the scroll cue. */
export const BEATS = {
  beat1: { enter: null, leave: [0.06, 0.12] },
  beat2: { enter: [0.32, 0.4], leave: [0.52, 0.6] },
  beat3: { enter: [0.84, 0.92], leave: null },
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
