// Where the clouds float around the plane (FLT-19 explorer, home page film). Pure: no React, no
// three.js, so `npm test` runs it with Node alone. cabin-sky.tsx draws them with drei's
// <Clouds>/<Cloud>, which scatters each cloud's sprites within `bounds` of its position on every
// axis; a sprite is at most `volume + CLOUD_GROWTH` metres across (it breathes by up to the
// growth), and turns to face the camera, so its corners reach half that times √2.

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
};

/** drei's growth: how much a sprite swells and shrinks, in metres. */
export const CLOUD_GROWTH = 3;

/** The highest any part of a cloud can reach. */
export function cloudTopY({ position, bounds, volume }: CloudSpec): number {
  return position[1] + bounds[1] + ((volume + CLOUD_GROWTH) * Math.SQRT2) / 2;
}

/** The lowest any part of a cloud can reach. */
export function cloudBottomY({ position, bounds, volume }: CloudSpec): number {
  return position[1] - bounds[1] - ((volume + CLOUD_GROWTH) * Math.SQRT2) / 2;
}

/** Sprites in a cloud for this screen: half on a small screen, never fewer than 4. */
export function cloudSegments(spec: CloudSpec, small: boolean): number {
  return small ? Math.max(4, Math.round(spec.segments / 2)) : spec.segments;
}

/**
 * The explorer's cloud deck: well below the plane (its lowest point, the wheels, is at y -1) and
 * all around it. Every camera of the explorer is above the plane, so a cloud lower than the
 * plane can never come between the camera and the plane.
 */
export const EXPLORER_CLOUDS: readonly CloudSpec[] = [
  { seed: 11, position: [-70, -38, 50], bounds: [40, 3, 30], volume: 22, segments: 20 },
  { seed: 23, position: [75, -42, -25], bounds: [45, 3, 35], volume: 24, segments: 20 },
  { seed: 37, position: [5, -46, -120], bounds: [60, 4, 30], volume: 26, segments: 18 },
  { seed: 41, position: [-135, -40, -70], bounds: [40, 3, 40], volume: 24, segments: 16 },
  { seed: 53, position: [125, -44, 115], bounds: [40, 3, 40], volume: 24, segments: 16 },
  { seed: 67, position: [-25, -48, 170], bounds: [70, 4, 30], volume: 28, segments: 18 },
];
