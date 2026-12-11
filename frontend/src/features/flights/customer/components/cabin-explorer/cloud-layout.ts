// Where the clouds float around the plane (FLT-19 explorer, home page film). Pure: no React, no
// three.js, so `npm test` runs it with Node alone. cabin-sky.tsx draws them with drei's
// <Clouds>/<Cloud>, which scatters each cloud's sprites within `bounds` of its position on every
// axis; a sprite is at most `volume + CLOUD_GROWTH` metres across (it breathes by up to the
// growth), and turns to face the camera, so its corners reach half that times √2.
//
// The look is a broad, continuous deck: few sprites, each tens of metres wide and faint, so they
// overlap into one layer instead of reading as separate glowing dots. A fainter, lower "base"
// layer in the haze's colour fades the deck's underside into the fog.

export type Vec3 = [number, number, number];

export type CloudSpec = {
  /** drei's seed: the same sprites every time. */
  seed: number;
  position: Vec3;
  /** Half the spread of the sprites on each axis. */
  bounds: Vec3;
  /** The largest sprite, in metres (before growth). */
  volume: number;
  /** Sprites in this cloud on a large screen (halved on small ones). */
  segments: number;
  /** Each sprite's opacity (they overlap, so the deck is denser than one sprite). */
  opacity: number;
  /** 0: the sunlit top of the deck; 1: its underside, blended into the haze. */
  shade: number;
};

/** drei's growth: how much a sprite swells and shrinks, in metres. */
export const CLOUD_GROWTH = 3;

/** How far a sprite's corner can reach from its centre. */
export function spriteReach({ volume }: Pick<CloudSpec, "volume">): number {
  return ((volume + CLOUD_GROWTH) * Math.SQRT2) / 2;
}

/** The highest any part of a cloud can reach. */
export function cloudTopY(spec: CloudSpec): number {
  return spec.position[1] + spec.bounds[1] + spriteReach(spec);
}

/** The lowest any part of a cloud can reach. */
export function cloudBottomY(spec: CloudSpec): number {
  return spec.position[1] - spec.bounds[1] - spriteReach(spec);
}

/** Sprites in a cloud for this screen: half on a small screen, never fewer than 3. */
export function cloudSegments(spec: CloudSpec, small: boolean): number {
  return small ? Math.max(3, Math.round(spec.segments / 2)) : spec.segments;
}

/**
 * How much a cloud faces the sun, 0..1, from where it sits around the scene's centre (x, z) and
 * the sun's direction: 1 on the sun's side (warm), 0 opposite (cool grey).
 */
export function sunSide(position: Vec3, sun: Vec3): number {
  const length = Math.hypot(position[0], position[2]);
  const sunLength = Math.hypot(sun[0], sun[2]);
  if (length === 0 || sunLength === 0) return 0.5;
  const facing = (position[0] * sun[0] + position[2] * sun[2]) / (length * sunLength);
  return Math.min(1, Math.max(0, facing * 0.5 + 0.5));
}

/**
 * The explorer's cloud deck: far below the plane (its lowest point, the wheels, is at y -1) and
 * all around it. Every camera of the explorer is above the plane and looks down at it, so the
 * deck shows behind and below the plane, never in front of it (tested on screen).
 */
export const EXPLORER_CLOUDS: readonly CloudSpec[] = [
  { seed: 11, position: [-80, -74, 60], bounds: [90, 4, 70], volume: 70, segments: 8, opacity: 0.5, shade: 0 },
  { seed: 23, position: [95, -78, -40], bounds: [100, 4, 80], volume: 75, segments: 8, opacity: 0.5, shade: 0 },
  { seed: 37, position: [0, -82, -175], bounds: [140, 5, 60], volume: 80, segments: 8, opacity: 0.45, shade: 0 },
  { seed: 41, position: [-190, -78, -90], bounds: [90, 4, 100], volume: 75, segments: 7, opacity: 0.45, shade: 0 },
  { seed: 53, position: [155, -80, 150], bounds: [90, 4, 90], volume: 75, segments: 7, opacity: 0.45, shade: 0 },
  { seed: 67, position: [-60, -84, 205], bounds: [140, 5, 70], volume: 80, segments: 8, opacity: 0.45, shade: 0 },
  // The base: wide, faint, in the haze's colour.
  { seed: 79, position: [0, -104, 0], bounds: [230, 4, 230], volume: 95, segments: 10, opacity: 0.3, shade: 1 },
];
