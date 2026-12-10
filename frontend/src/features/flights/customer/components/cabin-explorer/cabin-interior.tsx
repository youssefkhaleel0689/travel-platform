"use client";

// The inside of the cabins for the cutaway view (FLT-19): a dark floor and rows of stylised
// seats per cabin zone, and soft warm light along the focused cabin. Hidden by the fuselage until
// cabin-stage.tsx cuts the roof away. The seats are decorative (see cabin-seats.ts): none of
// them is a real seat. Every seat part is one InstancedMesh per cabin, built from a single unit
// box scaled per instance; the instance matrices are set once per zone layout.

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type InstancedMesh,
  type Material,
} from "three";
import type { CabinCategory } from "../../lib/types";
import {
  CABIN_INNER_HALF_WIDTH,
  interiorLightZs,
  seatPositionsFor,
  type SeatKind,
  type SeatPosition,
} from "./cabin-seats";
import { CABIN_FLOOR_Y, type CabinZone } from "./cabin-zones";

type Vec3 = [number, number, number];

/** One box of a seat: its size, and where it sits relative to the seat centre on the floor. */
type SeatPart = {
  name: "base" | "back" | "head" | "wall";
  size: Vec3;
  /** x across, y up from the floor, z towards the nose; several offsets = several boxes. */
  offsets: Vec3[];
};

/** The boxes of one seat. Seats face the nose (+z), so the backrest is at -z. */
function seatParts(kind: SeatKind, w: number, p: number): SeatPart[] {
  switch (kind) {
    case "suite": {
      // A big seat boxed in by two side walls, a little higher than the backrest (its top is
      // at 1.2), so the next suite across still shows over them.
      const back = -p * 0.28;
      const wallHeight = 1.2 + 0.15;
      return [
        { name: "base", size: [w * 0.55, 0.15, p * 0.55], offsets: [[0, 0.45, 0]] },
        { name: "back", size: [w * 0.55, 0.7, 0.14], offsets: [[0, 0.85, back]] },
        { name: "head", size: [w * 0.36, 0.18, 0.14], offsets: [[0, 1.28, back]] },
        {
          name: "wall",
          size: [0.06, wallHeight, p * 0.85],
          offsets: [
            [-(w / 2 - 0.03), wallHeight / 2, 0],
            [w / 2 - 0.03, wallHeight / 2, 0],
          ],
        },
      ];
    }
    case "flat": {
      // A long lie-flat seat with a console beside it.
      const x = -w * 0.12;
      const back = -p * 0.36 + 0.06;
      return [
        { name: "base", size: [w * 0.62, 0.14, p * 0.72], offsets: [[x, 0.45, 0]] },
        { name: "back", size: [w * 0.62, 0.6, 0.12], offsets: [[x, 0.8, back]] },
        { name: "head", size: [w * 0.4, 0.16, 0.12], offsets: [[x, 1.18, back]] },
        { name: "wall", size: [w * 0.26, 0.7, p * 0.72], offsets: [[w * 0.33, 0.35, 0]] },
      ];
    }
    case "recliner":
      return [
        { name: "base", size: [w * 0.9, 0.14, 0.55], offsets: [[0, 0.46, 0.05]] },
        { name: "back", size: [w * 0.9, 0.68, 0.1], offsets: [[0, 0.85, -0.25]] },
        { name: "head", size: [w * 0.6, 0.17, 0.12], offsets: [[0, 1.28, -0.25]] },
      ];
    case "standard":
      return [
        { name: "base", size: [w * 0.9, 0.12, 0.46], offsets: [[0, 0.45, 0.04]] },
        { name: "back", size: [w * 0.9, 0.62, 0.09], offsets: [[0, 0.8, -0.2]] },
        { name: "head", size: [w * 0.6, 0.16, 0.11], offsets: [[0, 1.2, -0.2]] },
      ];
  }
}

// Scene colours (three.js materials, not CSS).
const FLOOR_COLOR = "#1a1a1c";
const SEAT_COLOR = "#3a3a3c";
const WALL_COLOR = "#2c2c2e";
const HEADREST_COLOR = "#8e8e93";
/** The brand red of the dark theme, on the chosen cabin's headrests. */
const HEADREST_SELECTED_COLOR = "#f0444f";
const LIGHT_COLOR = "#ffd6a0";
/**
 * The focused cabin's lights: several weak ones high above the deck (the roof is cut at 6.9),
 * with a gentle linear falloff, so the light is even from end to end and draws no bright circle.
 */
const LIGHT_Y = 9.5;
const LIGHT_INTENSITY = 6;
const LIGHT_DECAY = 1;
const FLOOR_THICKNESS = 0.06;

type InteriorResources = {
  box: BoxGeometry;
  floor: MeshStandardMaterial;
  seat: MeshStandardMaterial;
  wall: MeshStandardMaterial;
  headrest: MeshStandardMaterial;
  headrestSelected: MeshStandardMaterial;
};

function createResources(): InteriorResources {
  return {
    box: new BoxGeometry(1, 1, 1),
    floor: new MeshStandardMaterial({ color: FLOOR_COLOR, roughness: 0.9 }),
    seat: new MeshStandardMaterial({ color: SEAT_COLOR, roughness: 0.8 }),
    wall: new MeshStandardMaterial({ color: WALL_COLOR, roughness: 0.8 }),
    headrest: new MeshStandardMaterial({ color: HEADREST_COLOR, roughness: 0.8 }),
    headrestSelected: new MeshStandardMaterial({ color: HEADREST_SELECTED_COLOR, roughness: 0.7 }),
  };
}

type CabinInteriorProps = {
  zones: CabinZone[];
  /** The cabin chosen on the page: its headrests are red. */
  value: CabinCategory | null;
  /** The cabin the camera is in: it gets the warm light. */
  focused: CabinCategory | null;
};

export function CabinInterior({ zones, value, focused }: CabinInteriorProps) {
  const resources = useMemo(() => createResources(), []);
  // Created here, so disposed here (dispose={null} below keeps fiber from doing it twice).
  useEffect(
    () => () => {
      resources.box.dispose();
      const materials: Material[] = [
        resources.floor,
        resources.seat,
        resources.wall,
        resources.headrest,
        resources.headrestSelected,
      ];
      for (const material of materials) material.dispose();
    },
    [resources],
  );

  return (
    <group>
      {zones.map((zone) => (
        <ZoneInterior
          key={zone.category}
          zone={zone}
          resources={resources}
          selected={value === zone.category}
          lit={focused === zone.category}
        />
      ))}
    </group>
  );
}

type ZoneInteriorProps = {
  zone: CabinZone;
  resources: InteriorResources;
  selected: boolean;
  lit: boolean;
};

function ZoneInterior({ zone, resources, selected, lit }: ZoneInteriorProps) {
  const layout = useMemo(() => seatPositionsFor(zone), [zone]);
  const lightZs = useMemo(() => interiorLightZs(zone), [zone]);
  const parts = useMemo(
    () => seatParts(layout.kind, layout.seatWidth, layout.pitch),
    [layout],
  );
  const length = zone.zStart - zone.zEnd;

  const materialFor = (part: SeatPart) =>
    part.name === "head"
      ? selected
        ? resources.headrestSelected
        : resources.headrest
      : part.name === "wall"
        ? resources.wall
        : resources.seat;

  return (
    <group>
      {/* The floor's top is the deck (y 5.3). */}
      <mesh
        geometry={resources.box}
        material={resources.floor}
        position={[0, CABIN_FLOOR_Y - FLOOR_THICKNESS / 2, zone.centerZ]}
        scale={[CABIN_INNER_HALF_WIDTH * 2, FLOOR_THICKNESS, length]}
        dispose={null}
      />
      {parts.map((part) => (
        <SeatPartMesh
          key={part.name}
          part={part}
          seats={layout.seats}
          geometry={resources.box}
          material={materialFor(part)}
        />
      ))}
      {/* Only in the cabin the camera is in; reaching a little past the cabin's length. */}
      {lit
        ? lightZs.map((z) => (
            <pointLight
              key={z}
              position={[0, LIGHT_Y, z]}
              color={LIGHT_COLOR}
              intensity={LIGHT_INTENSITY}
              decay={LIGHT_DECAY}
              distance={length + 10}
            />
          ))
        : null}
    </group>
  );
}

type SeatPartMeshProps = {
  part: SeatPart;
  seats: SeatPosition[];
  geometry: BoxGeometry;
  material: MeshStandardMaterial;
};

/** All boxes of one seat part in one cabin, as one InstancedMesh. */
function SeatPartMesh({ part, seats, geometry, material }: SeatPartMeshProps) {
  const ref = useRef<InstancedMesh>(null);
  const count = seats.length * part.offsets.length;

  // Once per layout: the zones (and so the seats) change only with the flight's cabins.
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const position = new Vector3();
    const rotation = new Quaternion();
    const scale = new Vector3(...part.size);
    let index = 0;
    for (const seat of seats) {
      for (const [x, y, z] of part.offsets) {
        position.set(seat.x + x, CABIN_FLOOR_Y + y, seat.z + z);
        mesh.setMatrixAt(index++, matrix.compose(position, rotation, scale));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    // For frustum culling, which uses the instances' bounds.
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [seats, part]);

  if (count === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, count]}
      geometry={geometry}
      material={material}
      dispose={null}
    />
  );
}
