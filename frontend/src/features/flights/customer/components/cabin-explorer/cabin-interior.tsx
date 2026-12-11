"use client";

// The inside of the cabins for the cutaway view (FLT-19), shared by the explorer and the home
// page's film: carpet with lighter aisle runners, seat rows, overhead bins, warm ceiling strips,
// bulkheads between the cabins and galleys at both ends, and soft warm light in the focused
// cabin. The bins and strips show only while the camera is inside the cabin (showCeiling): from
// above, through the cut-away roof, they would hide the seats. Hidden by the fuselage until the roof is cut away. The seats are decorative (see
// cabin-seats.ts): none of them is a real seat.
//
// Seats have two levels of detail, chosen per zone (only that zone's seats change):
// - near (the focused zone in the explorer; zones close to the camera in the film): the real
//   seat models, one InstancedMesh per model per zone, from the cached glTF's geometry and a
//   copy of its material, scaled from the model's measured box to stand on the deck facing the
//   nose (+z; both models were checked to face +z already, so they are not turned);
// - far: simple box seats, one InstancedMesh per seat part.
// Box-shaped parts share one unit box, scaled per instance; matrices are set once per layout.

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  Box3,
  BoxGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
  type Material,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { CabinCategory } from "../../lib/types";
import {
  CEILING_STRIP_XS,
  CEILING_STRIP_Y,
  aisleRunners,
  bulkheadAt,
  bulkheadOpenings,
  galleyAt,
  overheadBins,
  type BinRow,
  type FittingBox,
  type Vec3,
} from "./cabin-fittings";
import {
  CABIN_INNER_HALF_WIDTH,
  interiorLightZs,
  rowAisles,
  seatPositionsFor,
  type SeatKind,
  type SeatPosition,
} from "./cabin-seats";
import { CABIN_FLOOR_Y, type CabinZone } from "./cabin-zones";

/** One realistic economy seat (millimetres, y up, facing +z). CC BY 4.0, "Seat" by shah_max. */
export const SEAT_ECONOMY_URL = "/models/seat-economy.glb";
/**
 * A pair of premium recliners with a centre console (y up, facing +z). CC BY-SA 4.0, "Airplane
 * chair" by Yulia_19033, modified (decimated, compressed).
 */
export const SEAT_PREMIUM_URL = "/models/seat-premium.glb";
// Meshopt, no Draco: nothing from a CDN. Only the lazy 3D modules import this file.
useGLTF.preload(SEAT_ECONOMY_URL, false, true);
useGLTF.preload(SEAT_PREMIUM_URL, false, true);

/** Real sizes the models are scaled to, in metres. */
const SEAT_HEIGHT = 1.15;
const ECONOMY_SEAT_WIDTH = 0.46;
/** Premium Economy uses the economy seat, 15 % wider. */
const PREMIUM_WIDTH_FACTOR = 1.15;
/** The premium pair is about 1.5 m wide and 1.15 m tall (its own proportions are kept). */
const PAIR_HEIGHT = 1.15;

/** First: a low privacy wall behind each pair, between the rows. */
const PRIVACY_WALL_HEIGHT = 1.2;
const PRIVACY_WALL_THICKNESS = 0.05;

/** In "near" mode a zone keeps its model seats until the camera is this much past the radius. */
const DETAIL_HYSTERESIS = 2;

// Scene colours (three.js materials, not CSS).
const CARPET_COLOR = "#23262e";
const RUNNER_COLOR = "#3b404c";
const CABIN_WALL_COLOR = "#d4cfc6";
const CURTAIN_COLOR = "#1c2130";
const GALLEY_COLOR = "#b4b1aa";
const GALLEY_PANEL_COLOR = "#ffd8a3";
const BIN_COLOR = "#e6e2da";
const CEILING_STRIP_COLOR = "#ffc98a";
const SEAT_COLOR = "#3a3f4d";
const HEADREST_COLOR = "#8e8e93";
/** The brand red of the dark theme: the chosen cabin's aisle line and headrests. */
const SELECTED_COLOR = "#f0444f";
const LIGHT_COLOR = "#ffd6a0";
/**
 * The focused cabin's lights: several weak ones high above the deck (the roof is cut at 6.9),
 * with a gentle linear falloff, so the light is even from end to end and draws no bright circle.
 */
const LIGHT_Y = 9.5;
const LIGHT_INTENSITY = 6;
const LIGHT_DECAY = 1;
const FLOOR_THICKNESS = 0.06;
const RUNNER_THICKNESS = 0.012;
const SELECTED_LINE: Vec3 = [0.05, 0.006, 0];
const CEILING_STRIP_SIZE: Vec3 = [0.08, 0.03, 0];
const BIN_RADIUS = 0.06;
/** Bins, strips and runners stop this short of each end of a zone. */
const END_INSET = 0.25;

type InteriorResources = {
  box: BoxGeometry;
  carpet: MeshStandardMaterial;
  runner: MeshStandardMaterial;
  cabinWall: MeshStandardMaterial;
  curtain: MeshStandardMaterial;
  galley: MeshStandardMaterial;
  galleyPanel: MeshBasicMaterial;
  bin: MeshStandardMaterial;
  ceilingStrip: MeshBasicMaterial;
  seat: MeshStandardMaterial;
  headrest: MeshStandardMaterial;
  selected: MeshBasicMaterial;
};

function createResources(): InteriorResources {
  return {
    box: new BoxGeometry(1, 1, 1),
    carpet: new MeshStandardMaterial({ color: CARPET_COLOR, roughness: 0.95 }),
    runner: new MeshStandardMaterial({ color: RUNNER_COLOR, roughness: 0.95 }),
    cabinWall: new MeshStandardMaterial({ color: CABIN_WALL_COLOR, roughness: 0.7 }),
    curtain: new MeshStandardMaterial({ color: CURTAIN_COLOR, roughness: 0.9 }),
    galley: new MeshStandardMaterial({ color: GALLEY_COLOR, roughness: 0.45, metalness: 0.3 }),
    galleyPanel: new MeshBasicMaterial({ color: GALLEY_PANEL_COLOR }),
    bin: new MeshStandardMaterial({ color: BIN_COLOR, roughness: 0.6 }),
    ceilingStrip: new MeshBasicMaterial({ color: CEILING_STRIP_COLOR }),
    seat: new MeshStandardMaterial({ color: SEAT_COLOR, roughness: 0.8 }),
    headrest: new MeshStandardMaterial({ color: HEADREST_COLOR, roughness: 0.8 }),
    // Unlit and not tone-mapped, so the line keeps its exact red.
    selected: new MeshBasicMaterial({ color: SELECTED_COLOR, toneMapped: false }),
  };
}

function disposeResources(resources: InteriorResources): void {
  const all: (BufferGeometry | Material)[] = Object.values(resources);
  for (const resource of all) resource.dispose();
}

/**
 * How each zone picks its seats' detail: "focused" (the explorer) gives the focused zone the
 * models; "near" (the film) gives them to every zone whose centre is within `radius` metres of
 * the camera.
 */
export type InteriorDetail = { mode: "focused" } | { mode: "near"; radius: number };

type CabinInteriorProps = {
  zones: CabinZone[];
  /** The cabin chosen on the page: a red line along its aisles, red headrests on box seats. */
  value: CabinCategory | null;
  /** The cabin the camera is in: it gets the warm light. */
  focused: CabinCategory | null;
  detail?: InteriorDetail;
  /**
   * The bins and ceiling strips: only while the camera is inside the cabin under a closed roof.
   * The explorer's cameras always look down through the cut, so it leaves this off.
   */
  showCeiling?: boolean;
};

const FOCUSED_DETAIL: InteriorDetail = { mode: "focused" };

export function CabinInterior({
  zones,
  value,
  focused,
  detail = FOCUSED_DETAIL,
  showCeiling = false,
}: CabinInteriorProps) {
  const resources = useMemo(() => createResources(), []);
  // Created here, so disposed here (dispose={null} on the meshes keeps fiber from doing it twice).
  useEffect(() => () => disposeResources(resources), [resources]);

  // Bulkheads in every gap between two zones, and a galley past each end of the cabins.
  const fittings = useMemo(() => {
    const panels: FittingBox[] = [];
    const curtains: FittingBox[] = [];
    zones.slice(1).forEach((zone, index) => {
      const front = zones[index];
      const openings = bulkheadOpenings([rowAisles(front.category), rowAisles(zone.category)]);
      const bulkhead = bulkheadAt((front.zEnd + zone.zStart) / 2, openings);
      panels.push(...bulkhead.panels);
      curtains.push(...bulkhead.curtains);
    });
    const blocks: FittingBox[] = [];
    const lit: FittingBox[] = [];
    const first = zones[0];
    const last = zones.at(-1);
    if (first && last) {
      for (const galley of [galleyAt(first.zStart, 1), galleyAt(last.zEnd, -1)]) {
        blocks.push(...galley.blocks);
        lit.push(...galley.panels);
      }
    }
    return { panels, curtains, blocks, lit };
  }, [zones]);

  return (
    <group>
      {zones.map((zone) => (
        <ZoneInterior
          key={zone.category}
          zone={zone}
          resources={resources}
          selected={value === zone.category}
          lit={focused === zone.category}
          detail={detail}
          showCeiling={showCeiling}
        />
      ))}
      <BoxInstances boxes={fittings.panels} geometry={resources.box} material={resources.cabinWall} />
      <BoxInstances boxes={fittings.curtains} geometry={resources.box} material={resources.curtain} />
      <BoxInstances boxes={fittings.blocks} geometry={resources.box} material={resources.galley} />
      <BoxInstances boxes={fittings.lit} geometry={resources.box} material={resources.galleyPanel} />
    </group>
  );
}

type ZoneInteriorProps = {
  zone: CabinZone;
  resources: InteriorResources;
  selected: boolean;
  lit: boolean;
  detail: InteriorDetail;
  showCeiling: boolean;
};

function ZoneInterior({ zone, resources, selected, lit, detail, showCeiling }: ZoneInteriorProps) {
  const layout = useMemo(() => seatPositionsFor(zone), [zone]);
  const lightZs = useMemo(() => interiorLightZs(zone), [zone]);
  const length = zone.zStart - zone.zEnd;
  const near = useNearCamera(zone, detail);
  const detailed = detail.mode === "focused" ? lit : near;

  const boxes = useMemo(() => {
    const aisles = rowAisles(zone.category);
    const inner = Math.max(length - 2 * END_INSET, 0);
    const along = (x: number, y: number, size: Vec3): FittingBox => ({
      center: [x, y, zone.centerZ],
      size: [size[0], size[1], inner],
    });
    const runners = aisleRunners(aisles).map((runner) =>
      along(runner.x, RUNNER_THICKNESS / 2, [runner.width, RUNNER_THICKNESS, 0]),
    );
    const lines = aisles.map((aisle) => along(aisle.x, RUNNER_THICKNESS + SELECTED_LINE[1] / 2, SELECTED_LINE));
    const strips = CEILING_STRIP_XS.map((x) => along(x, CEILING_STRIP_Y, CEILING_STRIP_SIZE));
    const walls: FittingBox[] =
      zone.category === "FIRST"
        ? layout.seats.map((seat) => ({
            center: [seat.x, PRIVACY_WALL_HEIGHT / 2, seat.z - layout.pitch / 2 + PRIVACY_WALL_THICKNESS],
            size: [layout.seatWidth * 0.94, PRIVACY_WALL_HEIGHT, PRIVACY_WALL_THICKNESS],
          }))
        : [];
    return { runners, lines, strips, walls, bins: overheadBins(aisles), inner };
  }, [zone, layout, length]);

  const boxSeats = (
    <BoxSeats kind={layout.kind} seats={layout.seats} seatWidth={layout.seatWidth} resources={resources} selected={selected} />
  );

  return (
    <group>
      {/* The carpet's top is the deck (y 5.3); the runners lie on it. */}
      <mesh
        geometry={resources.box}
        material={resources.carpet}
        position={[0, CABIN_FLOOR_Y - FLOOR_THICKNESS / 2, zone.centerZ]}
        scale={[CABIN_INNER_HALF_WIDTH * 2, FLOOR_THICKNESS, length]}
        dispose={null}
      />
      <BoxInstances boxes={boxes.runners} geometry={resources.box} material={resources.runner} />
      {selected ? <BoxInstances boxes={boxes.lines} geometry={resources.box} material={resources.selected} /> : null}

      {detailed ? (
        // Box seats until the model is in (it is preloaded, so usually at once).
        <Suspense fallback={boxSeats}>
          <ModelSeats category={zone.category} kind={layout.kind} seats={layout.seats} />
        </Suspense>
      ) : (
        boxSeats
      )}
      <BoxInstances boxes={boxes.walls} geometry={resources.box} material={resources.cabinWall} />

      {/* Hidden, not unmounted: they come and go as the camera enters and leaves the cabin. */}
      <group visible={showCeiling}>
        <BinRows rows={boxes.bins} length={boxes.inner} centerZ={zone.centerZ} material={resources.bin} />
        <BoxInstances boxes={boxes.strips} geometry={resources.box} material={resources.ceilingStrip} />
      </group>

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

/**
 * In "near" mode, whether the zone's centre (at deck height) is within the radius of the camera,
 * with a little hysteresis so a camera on the edge does not flip it every frame. Changes state
 * only when the answer changes, and asks for a frame then (the film renders on demand).
 */
function useNearCamera(zone: CabinZone, detail: InteriorDetail): boolean {
  const [near, setNear] = useState(false);
  const nearRef = useRef(false);
  const invalidate = useThree((state) => state.invalidate);
  useFrame(({ camera }) => {
    if (detail.mode !== "near") return;
    const { x, y, z } = camera.position;
    const distance = Math.hypot(x, y - CABIN_FLOOR_Y, z - zone.centerZ);
    const next = nearRef.current ? distance < detail.radius + DETAIL_HYSTERESIS : distance < detail.radius;
    if (next !== nearRef.current) {
      nearRef.current = next;
      setNear(next);
      invalidate();
    }
  });
  return near;
}

/** One box of a far-away seat, relative to the seat's (or pair's) centre on the deck. */
type SeatPart = { name: "base" | "back" | "head" | "console"; size: Vec3; offsets: Vec3[] };

/** The boxes of one seat, or of one pair. Seats face the nose (+z): the backrest is at -z. */
function seatParts(kind: SeatKind, w: number): SeatPart[] {
  if (kind === "pair") {
    // Two seats either side of a console, in a unit about 1.5 m wide.
    const x = 0.42;
    return [
      { name: "base", size: [0.6, 0.14, 0.75], offsets: [[-x, 0.45, 0.1], [x, 0.45, 0.1]] },
      { name: "back", size: [0.6, 0.66, 0.12], offsets: [[-x, 0.82, -0.32], [x, 0.82, -0.32]] },
      { name: "head", size: [0.42, 0.16, 0.12], offsets: [[-x, 1.22, -0.32], [x, 1.22, -0.32]] },
      { name: "console", size: [0.2, 0.7, 1.0], offsets: [[0, 0.35, 0]] },
    ];
  }
  return [
    { name: "base", size: [w * 0.9, 0.12, 0.46], offsets: [[0, 0.45, 0.04]] },
    { name: "back", size: [w * 0.9, 0.62, 0.09], offsets: [[0, 0.8, -0.2]] },
    { name: "head", size: [w * 0.6, 0.16, 0.11], offsets: [[0, 1.2, -0.2]] },
  ];
}

type BoxSeatsProps = {
  kind: SeatKind;
  seats: SeatPosition[];
  seatWidth: number;
  resources: InteriorResources;
  selected: boolean;
};

/** Far-away seats: one InstancedMesh per seat part. */
function BoxSeats({ kind, seats, seatWidth, resources, selected }: BoxSeatsProps) {
  const parts = useMemo(
    () =>
      seatParts(kind, seatWidth).map((part) => ({
        name: part.name,
        boxes: seats.flatMap((seat) =>
          part.offsets.map(([x, y, z]): FittingBox => ({ center: [seat.x + x, y, seat.z + z], size: part.size })),
        ),
      })),
    [kind, seats, seatWidth],
  );
  return (
    <>
      {parts.map((part) => (
        <BoxInstances
          key={part.name}
          boxes={part.boxes}
          geometry={resources.box}
          material={part.name === "head" ? (selected ? resources.selected : resources.headrest) : resources.seat}
        />
      ))}
    </>
  );
}

type BoxInstancesProps = {
  /** Centres are relative to the deck (y up from y 5.3). */
  boxes: FittingBox[];
  geometry: BoxGeometry;
  material: Material;
};

/**
 * Boxes of one material as one InstancedMesh of the shared unit box. Fiber disposes the
 * InstancedMesh on unmount, which frees only its instance buffers, never the shared geometry.
 */
function BoxInstances({ boxes, geometry, material }: BoxInstancesProps) {
  const ref = useRef<InstancedMesh>(null);

  // Once per layout: the zones (and so the boxes) change only with the flight's cabins.
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const position = new Vector3();
    const rotation = new Quaternion();
    const scale = new Vector3();
    boxes.forEach(({ center: [x, y, z], size }, index) => {
      position.set(x, CABIN_FLOOR_Y + y, z);
      scale.set(...size);
      mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
    // For frustum culling, which uses the instances' bounds.
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [boxes]);

  if (boxes.length === 0) return null;
  return (
    <instancedMesh
      key={boxes.length}
      ref={ref}
      args={[undefined, undefined, boxes.length]}
      geometry={geometry}
      material={material}
    />
  );
}

type BinRowsProps = { rows: BinRow[]; length: number; centerZ: number; material: Material };

/** The overhead bins of one zone: one rounded box per row, along the zone. */
function BinRows({ rows, length, centerZ, material }: BinRowsProps) {
  // One geometry per row size (the two side rows share one); created here, disposed here.
  const geometries = useMemo(() => {
    const bySize = new Map<string, RoundedBoxGeometry>();
    if (length <= 0) return bySize;
    for (const row of rows) {
      const key = `${row.width}x${row.height}`;
      if (!bySize.has(key)) bySize.set(key, new RoundedBoxGeometry(row.width, row.height, length, 2, BIN_RADIUS));
    }
    return bySize;
  }, [rows, length]);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);

  return (
    <>
      {rows.map((row) => {
        const geometry = geometries.get(`${row.width}x${row.height}`);
        return geometry ? (
          <mesh
            key={row.x}
            geometry={geometry}
            material={material}
            position={[row.x, CABIN_FLOOR_Y + row.y, centerZ]}
            dispose={null}
          />
        ) : null;
      })}
    </>
  );
}

/** The first mesh of a glTF scene, with its world matrix up to date. */
function firstMesh(scene: Object3D): Mesh | null {
  scene.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  scene.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes[0] ?? null;
}

/**
 * The matrix that takes the model's own vertices to a seat standing on the deck at the origin:
 * its world matrix, then centred across and along (x, z) with its lowest point on y 0, scaled.
 */
function standingMatrix(mesh: Mesh, scale: (size: Vector3) => Vector3): Matrix4 {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = new Box3().copy(geometry.boundingBox ?? new Box3()).applyMatrix4(mesh.matrixWorld);
  const center = box.getCenter(new Vector3());
  const factor = scale(box.getSize(new Vector3()));
  return new Matrix4()
    .makeScale(factor.x, factor.y, factor.z)
    .multiply(new Matrix4().makeTranslation(-center.x, -box.min.y, -center.z))
    .multiply(mesh.matrixWorld);
}

type SeatModel = {
  url: string;
  /** The scale from the model's measured size (its box after its own transform). */
  scale: (size: Vector3) => Vector3;
  /** Fixes to the copied material. */
  fix: (material: MeshStandardMaterial) => void;
};

/** Which model a zone's seats use, how it is scaled, and how its material is fixed. */
function seatModelFor(category: CabinCategory, kind: SeatKind): SeatModel {
  if (kind === "pair") {
    return {
      url: SEAT_PREMIUM_URL,
      // Uniform: about 1.5 m wide once 1.15 m tall.
      scale: (size) => new Vector3().setScalar(PAIR_HEIGHT / size.y),
      // The file asks for alpha blending, which would sort badly across many instances: drawn
      // opaque, any cut-out parts of the texture kept with an alpha test. Its emissive map only
      // lights a few small buttons, so it stays.
      fix: (material) => {
        material.transparent = false;
        material.depthWrite = true;
        material.alphaTest = 0.5;
      },
    };
  }
  const width = ECONOMY_SEAT_WIDTH * (category === "PREMIUM_ECONOMY" ? PREMIUM_WIDTH_FACTOR : 1);
  return {
    url: SEAT_ECONOMY_URL,
    // Millimetres to metres from its height; its width to the cabin's seat width.
    scale: (size) => new Vector3(width / size.x, SEAT_HEIGHT / size.y, SEAT_HEIGHT / size.y),
    // The file uses its colour texture as an emissive map at strength 2, which would make the
    // seats glow in the dark: emission off.
    fix: (material) => {
      material.emissive.setRGB(0, 0, 0);
      material.emissiveMap = null;
      material.emissiveIntensity = 0;
    },
  };
}

type ModelSeatsProps = { category: CabinCategory; kind: SeatKind; seats: SeatPosition[] };

/** Near seats: the real model, one InstancedMesh for the whole zone. Suspends while loading. */
function ModelSeats({ category, kind, seats }: ModelSeatsProps) {
  const { scene } = useGLTF(seatModelFor(category, kind).url, false, true);
  const source = useMemo(() => {
    const { scale, fix } = seatModelFor(category, kind);
    const mesh = firstMesh(scene);
    if (!mesh || !(mesh.material instanceof MeshStandardMaterial)) return null;
    // A copy: the cached glTF's own material is never changed.
    const material = mesh.material.clone();
    fix(material);
    return { geometry: mesh.geometry, material, standing: standingMatrix(mesh, scale) };
  }, [scene, category, kind]);
  useEffect(() => () => source?.material.dispose(), [source]);

  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh || !source) return;
    const place = new Matrix4();
    seats.forEach((seat, index) => {
      place.makeTranslation(seat.x, CABIN_FLOOR_Y, seat.z).multiply(source.standing);
      mesh.setMatrixAt(index, place);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [seats, source]);

  if (!source || seats.length === 0) return null;
  // The geometry is the cached glTF's: fiber's dispose of an InstancedMesh frees only its
  // instance buffers, never the geometry.
  return <instancedMesh key={seats.length} ref={ref} args={[source.geometry, source.material, seats.length]} />;
}
