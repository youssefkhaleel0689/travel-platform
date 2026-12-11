// Seat rows for the cutaway view of a focused cabin (FLT-19). Pure: no React, no three.js, so
// `npm test` runs it with Node alone.
//
// The seats are decorative. The backend counts seats per cabin, not seat by seat, so no seat
// drawn here maps to a real seat or to its availability, and the explorer never sends one.
//
// Seats stand on the main deck (floor y = 5.3), inside the fuselage's inner half-width, and
// face the nose (+z). First and Business use a model of a PAIR of seats (kind "pair"): their
// layout counts pairs, and each position is the centre of a pair. Premium Economy and Economy
// count single seats (kind "single").

import type { CabinCategory } from "../../lib/types";
import type { CabinZone } from "./cabin-zones";

export type SeatKind = "pair" | "single";

type CabinLayout = {
  /**
   * Units per group across a row, start to end of x; aisles run between the groups. A unit is
   * one seat, or one pair of seats for kind "pair".
   */
  groups: readonly number[];
  /** One unit across the row (x), in metres: a seat, or a whole pair with its console. */
  seatWidth: number;
  /** From one row to the next (z), in metres. */
  pitch: number;
  kind: SeatKind;
  /** The widest aisle for this cabin; any width left over goes to the walls. */
  maxAisle: number;
};

export const CABIN_LAYOUTS: Readonly<Record<CabinCategory, CabinLayout>> = {
  // Pairs 2-2: one wide aisle, more room per pair (the model is 1.5 m wide).
  FIRST: { groups: [1, 1], seatWidth: 1.7, pitch: 2.6, kind: "pair", maxAisle: 1.6 },
  // Pairs 2-2-2: two aisles.
  BUSINESS: { groups: [1, 1, 1], seatWidth: 1.55, pitch: 2.0, kind: "pair", maxAisle: 1.0 },
  PREMIUM_ECONOMY: { groups: [2, 4, 2], seatWidth: 0.55, pitch: 1.0, kind: "single", maxAisle: 1.0 },
  ECONOMY: { groups: [3, 4, 3], seatWidth: 0.46, pitch: 0.82, kind: "single", maxAisle: 1.0 },
};

/** Seats in one unit of a layout: two for a pair, one otherwise. */
export function seatsPerUnit(kind: SeatKind): number {
  return kind === "pair" ? 2 : 1;
}

/** The cabin's inner half-width (the outer skin is at 3.5). */
export const CABIN_INNER_HALF_WIDTH = 3.2;
/** Space kept between the outer seats and the wall. */
const WALL_MARGIN = 0.1;

export type SeatPosition = { x: number; z: number };

export type SeatLayout = {
  kind: SeatKind;
  seatWidth: number;
  pitch: number;
  /** Seat centres on the floor, row by row from the nose end, start to end of x in a row. */
  seats: SeatPosition[];
};

/**
 * The x of every unit centre in one row: groups centred, equal aisles between them (at most the
 * layout's maxAisle; the rest goes to the walls, so the rows stay centred).
 */
export function rowSeatXs(layout: Pick<CabinLayout, "groups" | "seatWidth" | "maxAisle">): number[] {
  const { groups, seatWidth, maxAisle } = layout;
  const seatCount = groups.reduce((sum, count) => sum + count, 0);
  const seatsWidth = seatCount * seatWidth;
  const free = 2 * (CABIN_INNER_HALF_WIDTH - WALL_MARGIN) - seatsWidth;
  if (seatCount === 0 || free < 0) return [];
  const aisle = groups.length > 1 ? Math.min(maxAisle, free / (groups.length - 1)) : 0;
  const rowWidth = seatsWidth + aisle * (groups.length - 1);

  const xs: number[] = [];
  let edge = -rowWidth / 2;
  for (const count of groups) {
    for (let seat = 0; seat < count; seat++) xs.push(edge + seatWidth * (seat + 0.5));
    edge += count * seatWidth + aisle;
  }
  return xs;
}

/** Fewest and most lights along a focused cabin, and the longest gap one light covers. */
const MIN_LIGHTS = 3;
const MAX_LIGHTS = 5;
const LIGHT_SPACING = 9;

/**
 * Where the focused cabin's soft lights hang along z: 3 to 5 of them, evenly spread (each in the
 * middle of an equal share of the zone), so the seats are lit from end to end without a hotspot.
 */
export function interiorLightZs(zone: CabinZone): number[] {
  const length = zone.zStart - zone.zEnd;
  if (length <= 0) return [];
  const count = Math.min(MAX_LIGHTS, Math.max(MIN_LIGHTS, Math.ceil(length / LIGHT_SPACING)));
  const share = length / count;
  return Array.from({ length: count }, (_, index) => zone.zStart - share * (index + 0.5));
}

/** An aisle across a row: its centre and width (x), between two groups of seats. */
export type Aisle = { x: number; width: number };

/** The aisles of a cabin's rows, start to end of x. */
export function rowAisles(category: CabinCategory): Aisle[] {
  const layout = CABIN_LAYOUTS[category];
  const xs = rowSeatXs(layout);
  const aisles: Aisle[] = [];
  let index = 0;
  for (const count of layout.groups.slice(0, -1)) {
    index += count;
    const start = xs[index - 1] + layout.seatWidth / 2;
    const end = xs[index] - layout.seatWidth / 2;
    if (end > start) aisles.push({ x: (start + end) / 2, width: end - start });
  }
  return aisles;
}

/**
 * The seats of one cabin zone (one position per pair for kind "pair"). A row takes one pitch along z; as many rows as fit, centred in
 * the zone, so there is at least half a pitch from each end of the zone to the nearest seat
 * centre. A zone shorter than one pitch has no seats.
 */
export function seatPositionsFor(zone: CabinZone): SeatLayout {
  const layout = CABIN_LAYOUTS[zone.category];
  const { kind, seatWidth, pitch } = layout;
  const length = zone.zStart - zone.zEnd;
  const rows = length > 0 ? Math.floor(length / pitch) : 0;
  const xs = rows > 0 ? rowSeatXs(layout) : [];

  const seats: SeatPosition[] = [];
  const lead = (length - rows * pitch) / 2;
  for (let row = 0; row < rows; row++) {
    const z = zone.zStart - lead - pitch * (row + 0.5);
    for (const x of xs) seats.push({ x, z });
  }
  return { kind, seatWidth, pitch, seats };
}
