// Where each cabin sits along the plane model, and where the camera looks from (FLT-19).
// Pure: no React, no three.js, so `npm test` runs it with Node alone.
//
// The model (public/models/cabin-plane.glb), in metres: the nose points to +Z and the tail to -Z;
// the fuselage cross-section is centred at x = 0, y = 5.9, 3.5 wide on each side and 4.1 high
// on each side (y 1.8 to 10); the main-deck floor is at y = 5.3 (windows y 6.1 to 6.5, the
// upper deck's at about 8.9); the passenger windows run from z = -15.6 to z = 28.6.

import type { CabinCategory } from "../../lib/types";

/** Nose to tail, as airlines lay out their cabins. */
export const CABIN_ORDER = ["FIRST", "BUSINESS", "PREMIUM_ECONOMY", "ECONOMY"] as const;

/** How much of the cabin length each class takes, relative to the others present. */
const CABIN_WEIGHTS: Record<CabinCategory, number> = {
  FIRST: 1,
  BUSINESS: 2,
  PREMIUM_ECONOMY: 1.2,
  ECONOMY: 3,
};

/** The passenger part of the fuselage the zones share (its windows), nose side to tail side. */
export const ZONE_Z_FRONT = 28.6;
export const ZONE_Z_BACK = -15.6;
/** Space left between two zones, so their outlines do not touch. */
export const ZONE_GAP = 0.6;

export const FUSELAGE_CENTER_Y = 5.9;
export const FUSELAGE_HALF_WIDTH = 3.5;
export const FUSELAGE_HALF_HEIGHT = 4.1;
export const CABIN_FLOOR_Y = 5.3;
export const CABIN_TOP_Y = FUSELAGE_CENTER_Y + FUSELAGE_HALF_HEIGHT;

/** The zone tubes hug the fuselage just outside its skin. */
export const ZONE_TUBE_HALF_WIDTH = 3.75;
export const ZONE_TUBE_HALF_HEIGHT = 4.35;

/** The stage camera's vertical field of view, in degrees. */
export const CAMERA_FOV = 35;

export type CabinZone = {
  category: CabinCategory;
  /** The nose-side end (the larger z). */
  zStart: number;
  /** The tail-side end (the smaller z). */
  zEnd: number;
  centerZ: number;
};

export type Vec3 = [number, number, number];
export type CameraPose = { position: Vec3; target: Vec3 };

/** One zone per cabin present, nose to tail; unknown or repeated categories are ignored. */
export function layoutCabinZones(categories: readonly CabinCategory[]): CabinZone[] {
  const present = CABIN_ORDER.filter((category) => categories.includes(category));
  if (present.length === 0) return [];

  const totalWeight = present.reduce((sum, category) => sum + CABIN_WEIGHTS[category], 0);
  const usable = ZONE_Z_FRONT - ZONE_Z_BACK - ZONE_GAP * (present.length - 1);

  const zones: CabinZone[] = [];
  let zStart = ZONE_Z_FRONT;
  present.forEach((category, index) => {
    const last = index === present.length - 1;
    // The last zone ends exactly at the back, so rounding never leaves it short or past it.
    const zEnd = last ? ZONE_Z_BACK : zStart - (CABIN_WEIGHTS[category] / totalWeight) * usable;
    zones.push({ category, zStart, zEnd, centerZ: (zStart + zEnd) / 2 });
    zStart = zEnd - ZONE_GAP;
  });
  return zones;
}

/** Overview: from the front, on the plane's right (-x when the nose is +z), slightly above. */
const OVERVIEW_TARGET: Vec3 = [0, 8, 0];
const OVERVIEW_DIRECTION = normalize([-75, 37, 92]);
/**
 * About 80 % of a 16:9 stage's width for the plane (about 80 m wingspan, 73 m long): measured
 * at 124 m it filled about half, so 124 × 0.5 / 0.8.
 */
const OVERVIEW_DISTANCE = 78;
/**
 * Half the plane's width as the overview sees it: the wingspan is about 80 m (x -39.9 to 39.9),
 * and in the 3/4 view the near wing looks bigger, so 44 m. On a stage narrower than it is tall
 * (aspect below 1) the camera stands back until this, plus OVERVIEW_MARGIN, fits the horizontal
 * field of view. Square and wider stages keep OVERVIEW_DISTANCE.
 */
export const OVERVIEW_HALF_SPAN = 44;
const OVERVIEW_MARGIN = 1.1;

/** A close-up looks down this many degrees into the cutaway cabin. */
export const ZONE_VIEW_PITCH_DEGREES = 50;
/**
 * Close-ups: from the plane's right (-x) and a little from the nose (+z), high above the deck,
 * looking ZONE_VIEW_PITCH_DEGREES down, so the cut-away cabin and its seats are in view.
 */
const ZONE_HEADING: Vec3 = [-1, 0, 0.45];
const ZONE_DIRECTION = pitchedDirection(normalize(ZONE_HEADING), ZONE_VIEW_PITCH_DEGREES);
/**
 * A zone shorter than this (First, usually) has few rows, so from the usual angle its tall
 * seats hide the columns behind them: it is seen more from above and from further away.
 */
export const SHORT_ZONE_LENGTH = 10;
export const SHORT_ZONE_VIEW_PITCH_DEGREES = 60;
export const SHORT_ZONE_MIN_DISTANCE = 20;
const SHORT_ZONE_DIRECTION = pitchedDirection(
  normalize(ZONE_HEADING),
  SHORT_ZONE_VIEW_PITCH_DEGREES,
);
/** Close-ups aim just above the main-deck floor, at seat height. */
export const ZONE_TARGET_Y = 5.8;
/** Space around the zone in a close-up (15 % on each side). */
const FRAME_MARGIN = 1.15;
/** Never closer than this, so the fuselage never fills the screen. */
const MIN_ZONE_DISTANCE = 16;

/** A horizontal direction tilted up by `degrees`, as a unit vector. */
function pitchedDirection([x, , z]: Vec3, degrees: number): Vec3 {
  const pitch = toRadians(degrees);
  return [x * Math.cos(pitch), Math.sin(pitch), z * Math.cos(pitch)];
}

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** The horizontal field of view, in degrees, of a camera with this vertical fov and aspect. */
export function horizontalFov(verticalFovDegrees: number, aspect: number): number {
  const half = Math.atan(Math.tan(toRadians(verticalFovDegrees) / 2) * aspect);
  return (2 * half * 180) / Math.PI;
}

/**
 * How far the camera stands from a zone's centre so the whole zone (its length across the
 * view, the tube's height up and down) fits with FRAME_MARGIN, at least MIN_ZONE_DISTANCE.
 */
export function zoneViewDistance(zoneLength: number, aspect: number, fov = CAMERA_FOV): number {
  const across = (zoneLength / 2) * FRAME_MARGIN / Math.tan(toRadians(horizontalFov(fov, aspect)) / 2);
  const upDown = ZONE_TUBE_HALF_HEIGHT * FRAME_MARGIN / Math.tan(toRadians(fov) / 2);
  return Math.max(MIN_ZONE_DISTANCE, across, upDown);
}

/**
 * How far the overview camera stands: OVERVIEW_DISTANCE (78 m) at aspect 1 and wider; on a
 * narrower stage (a phone in portrait), far enough that the whole wingspan fits across the view
 * with a 10 % margin.
 */
export function overviewDistance(aspect: number, fov = CAMERA_FOV): number {
  if (aspect >= 1) return OVERVIEW_DISTANCE;
  const halfView = Math.tan(toRadians(horizontalFov(fov, Math.max(aspect, 0.1))) / 2);
  return Math.max(OVERVIEW_DISTANCE, (OVERVIEW_HALF_SPAN * OVERVIEW_MARGIN) / halfView);
}

/**
 * The camera for the overview (zone = null) or for one cabin: on the same side as the overview,
 * high above the deck, looking about 50° down into the cut-away cabin at its centre (60° and
 * from at least SHORT_ZONE_MIN_DISTANCE for a zone shorter than SHORT_ZONE_LENGTH).
 * `aspect` (width / height of the stage) matters on narrow screens: the overview moves back
 * until the wingspan fits, and a close-up uses the narrower horizontal field of view.
 */
export function cameraPoseFor(zone: CabinZone | null, aspect = 16 / 9): CameraPose {
  const safeAspect = Math.max(aspect, 0.1);

  if (zone === null) {
    return {
      position: along(OVERVIEW_TARGET, OVERVIEW_DIRECTION, overviewDistance(safeAspect)),
      target: [...OVERVIEW_TARGET],
    };
  }

  const target: Vec3 = [0, ZONE_TARGET_Y, zone.centerZ];
  const length = zone.zStart - zone.zEnd;
  const short = length < SHORT_ZONE_LENGTH;
  const distance = Math.max(
    zoneViewDistance(length, safeAspect),
    short ? SHORT_ZONE_MIN_DISTANCE : 0,
  );
  return { position: along(target, short ? SHORT_ZONE_DIRECTION : ZONE_DIRECTION, distance), target };
}

function along([x, y, z]: Vec3, [dx, dy, dz]: Vec3, distance: number): Vec3 {
  return [x + dx * distance, y + dy * distance, z + dz * distance];
}
