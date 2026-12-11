// The fittings of the cutaway cabins (FLT-19): bulkheads between the cabins, galleys at both
// ends, overhead bins, ceiling light strips and aisle runners. Pure: no React, no three.js, so
// `npm test` runs it with Node alone. Every height is measured up from the main deck (the
// renderer adds the floor's y, 5.3); x runs across the cabin, z along it (the nose is +z).
//
// Everything stays inside the fuselage's outer skin, an ellipse 3.5 wide and 4.1 high on each
// side around y 5.9 (0.6 above the deck), so nothing pokes out when the roof is closed.

import type { Aisle } from "./cabin-seats";

export type Vec3 = [number, number, number];

/** A box: its centre (x across, y up from the deck, z along the plane) and its size. */
export type FittingBox = { center: Vec3; size: Vec3 };

/** A bulkhead spans the cabin up to here (2.7 above the deck, y 8.0). */
export const BULKHEAD_HALF_WIDTH = 2.8;
export const BULKHEAD_HEIGHT = 2.7;
/** The openings over the aisles are this tall; a header closes the bulkhead above them. */
export const DOOR_HEIGHT = 2.0;
const BULKHEAD_THICKNESS = 0.08;
/** Room on each side of an aisle in its opening. */
const OPENING_MARGIN = 0.05;
/** The dark curtain gathered at one side of each opening. */
const CURTAIN_WIDTH = 0.18;
const CURTAIN_THICKNESS = 0.03;

/** An opening across a bulkhead, from start to end of x. */
export type Opening = { start: number; end: number };

/**
 * The openings of the bulkhead between two cabins: one over every aisle of either cabin (their
 * aisles need not line up), merged where they overlap, inside the bulkhead's width.
 */
export function bulkheadOpenings(aisleSets: readonly (readonly Aisle[])[]): Opening[] {
  const spans = aisleSets
    .flat()
    .map((aisle) => ({
      start: Math.max(-BULKHEAD_HALF_WIDTH, aisle.x - aisle.width / 2 - OPENING_MARGIN),
      end: Math.min(BULKHEAD_HALF_WIDTH, aisle.x + aisle.width / 2 + OPENING_MARGIN),
    }))
    .filter((span) => span.end > span.start)
    .sort((a, b) => a.start - b.start);
  const merged: Opening[] = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end);
    else merged.push({ ...span });
  }
  return merged;
}

/**
 * A bulkhead across the cabin at z: full-height panels between the openings, a header above
 * each opening, and a dark curtain strip at the start side of each opening (on the tail side).
 */
export function bulkheadAt(z: number, openings: readonly Opening[]): { panels: FittingBox[]; curtains: FittingBox[] } {
  const panels: FittingBox[] = [];
  const curtains: FittingBox[] = [];
  const fullPanel = (start: number, end: number) => {
    if (end - start > 1e-6) {
      panels.push({
        center: [(start + end) / 2, BULKHEAD_HEIGHT / 2, z],
        size: [end - start, BULKHEAD_HEIGHT, BULKHEAD_THICKNESS],
      });
    }
  };
  let edge = -BULKHEAD_HALF_WIDTH;
  for (const opening of openings) {
    fullPanel(edge, opening.start);
    const width = opening.end - opening.start;
    panels.push({
      center: [(opening.start + opening.end) / 2, (DOOR_HEIGHT + BULKHEAD_HEIGHT) / 2, z],
      size: [width, BULKHEAD_HEIGHT - DOOR_HEIGHT, BULKHEAD_THICKNESS],
    });
    curtains.push({
      center: [opening.start + CURTAIN_WIDTH / 2, DOOR_HEIGHT / 2, z - (BULKHEAD_THICKNESS + CURTAIN_THICKNESS) / 2],
      size: [CURTAIN_WIDTH, DOOR_HEIGHT, CURTAIN_THICKNESS],
    });
    edge = opening.end;
  }
  fullPanel(edge, BULKHEAD_HALF_WIDTH);
  return { panels, curtains };
}

/** How far a galley reaches past the end of the passenger section. */
export const GALLEY_DEPTH = 1.0;
const GALLEY_HALF_WIDTH = 2.2;
const COUNTER_HEIGHT = 1.05;
const COUNTER_DEPTH = 0.75;
/** Upper cabinets, from this height to the top of the galley. */
const CABINET_BOTTOM = 1.55;
const CABINET_TOP = 2.35;
const CABINET_DEPTH = 0.45;
/** A gap between the end of the cabin and the galley's counters. */
const GALLEY_SETBACK = 0.15;
const GALLEY_WALL = 0.06;
/** Lit panels (ovens, displays) on the galley's back wall, between counter and cabinets. */
const PANEL_XS = [-1.65, -0.55, 0.55, 1.65];
const PANEL_SIZE: Vec3 = [0.8, 0.22, 0.02];
const PANEL_Y = 1.3;

/**
 * A galley just past one end of the passenger section. `face` is that end's z; `direction` is
 * +1 for the front galley (it reaches towards the nose) and -1 for the back one. Blocks are the
 * counter, the upper cabinets and the back wall; panels are the small lit panels, on the back
 * wall's cabin side.
 */
export function galleyAt(face: number, direction: 1 | -1): { blocks: FittingBox[]; panels: FittingBox[] } {
  const along = (distance: number) => face + direction * distance;
  const wallZ = along(GALLEY_SETBACK + COUNTER_DEPTH + GALLEY_WALL / 2);
  const width = GALLEY_HALF_WIDTH * 2;
  const blocks: FittingBox[] = [
    { center: [0, COUNTER_HEIGHT / 2, along(GALLEY_SETBACK + COUNTER_DEPTH / 2)], size: [width, COUNTER_HEIGHT, COUNTER_DEPTH] },
    {
      center: [0, (CABINET_BOTTOM + CABINET_TOP) / 2, along(GALLEY_SETBACK + COUNTER_DEPTH - CABINET_DEPTH / 2)],
      size: [width, CABINET_TOP - CABINET_BOTTOM, CABINET_DEPTH],
    },
    { center: [0, CABINET_TOP / 2, wallZ], size: [width, CABINET_TOP, GALLEY_WALL] },
  ];
  const panelZ = wallZ - direction * (GALLEY_WALL / 2 + PANEL_SIZE[2] / 2);
  const panels = PANEL_XS.map((x): FittingBox => ({ center: [x, PANEL_Y, panelZ], size: [...PANEL_SIZE] }));
  return { blocks, panels };
}

/** One row of overhead bins along the cabin: its centre and size across (x) and up (y). */
export type BinRow = { x: number; width: number; y: number; height: number };

/** The bins along both sidewalls, above the outer seats. */
const SIDE_BIN_X = 2.35;
const SIDE_BIN = { width: 0.8, y: 2.2, height: 0.5 };
/** The centre row of a twin-aisle cabin, over the middle seats. */
const CENTER_BIN = { width: 1.3, y: 2.42, height: 0.45 };

/** The overhead bin rows of a cabin with these aisles: both sides, and a centre row with two aisles. */
export function overheadBins(aisles: readonly Aisle[]): BinRow[] {
  const rows: BinRow[] = [
    { x: -SIDE_BIN_X, ...SIDE_BIN },
    { x: SIDE_BIN_X, ...SIDE_BIN },
  ];
  if (aisles.length >= 2) rows.push({ x: 0, ...CENTER_BIN });
  return rows;
}

/** The warm light strips along the ceiling line, inside the side bins. */
export const CEILING_STRIP_XS: readonly number[] = [-1.85, 1.85];
export const CEILING_STRIP_Y = 2.62;

/** The carpet's lighter runner along each aisle: a little narrower than the aisle. */
export function aisleRunners(aisles: readonly Aisle[]): { x: number; width: number }[] {
  return aisles.map((aisle) => ({ x: aisle.x, width: aisle.width * 0.8 }));
}
