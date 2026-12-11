"use client";

// The 3D scene of the home page's film (PR 13, part 3): a 737 cockpit high above a cloud deck,
// then the explorer's A380 with all four cabins' fittings and seats. It follows the site's
// theme: a sunset in light mode, a starry night with dark clouds and a cool moon in dark mode. The scroll moves the
// camera along sky-film-path.ts and opens and closes the A380's roof; the switch from cockpit to
// cabin happens under the page's white "cloud" layer. Loaded with next/dynamic (ssr: false) by
// sky-film.tsx, so three.js stays out of the page's first JavaScript. Renders on demand only:
// sky-film.tsx calls the invalidate function this scene hands back whenever the eased progress
// moves.
//
// Nothing is fetched from a CDN: the models use Meshopt (decoder bundled, no Draco), the light
// is built in the scene, the sky is procedural and the cloud sprite is ours.

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTheme } from "next-themes";
import { useGLTF } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, InstancedMesh, Mesh, Vector3, type Object3D } from "three";
import {
  CabinLighting,
  CabinPlaneModel,
  CutawayPlanes,
} from "@/features/flights/customer/components/cabin-explorer/cabin-stage";
import { CabinInterior, type InteriorDetail } from "@/features/flights/customer/components/cabin-explorer/cabin-interior";
import {
  CloudBank,
  NightSky,
  SunsetSky,
} from "@/features/flights/customer/components/cabin-explorer/cabin-sky";
import { GALLEY_DEPTH } from "@/features/flights/customer/components/cabin-explorer/cabin-fittings";
import { EXPLORER_CLOUDS } from "@/features/flights/customer/components/cabin-explorer/cloud-layout";
import {
  CABIN_ORDER,
  ZONE_Z_BACK,
  ZONE_Z_FRONT,
  layoutCabinZones,
} from "@/features/flights/customer/components/cabin-explorer/cabin-zones";
import {
  COCKPIT_CLOUDS,
  COCKPIT_OFFSET,
  FILM_FOV,
  cabinLightsOn,
  ceilingShownAt,
  cutHeightAt,
  filmPoseAt,
} from "./sky-film-path";

/** A Boeing 737-800 cockpit (nose +z). CC BY 4.0, "Boeing 737-800 Cockpit" by hakai315. */
const COCKPIT_URL = "/models/cockpit.glb";
useGLTF.preload(COCKPIT_URL, false, true);

/** Light fog, far past the A380 in the widest view, so the sky's gradient shows. */
const FOG_NEAR = 500;
const FOG_FAR = 2800;
/** The night's fog hides the far edge of the cloud deck. */
const NIGHT_FOG_NEAR = 300;
const NIGHT_FOG_FAR = 1600;
/** The cockpit's nearest panels are about 30 cm from the eye; the far plane passes the sky dome. */
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 2000;

/** The A380's cloud deck and the cockpit's clouds, in one batch. */
const FILM_CLOUDS = [...EXPLORER_CLOUDS, ...COCKPIT_CLOUDS];

/**
 * Model seats for the cabins whose centre is within this distance of the camera. About 25 m (not
 * 30) keeps the cabin view under the triangle budget: from the Economy aisle, Business' centre is
 * about 27 m away, and its 15 seat pairs alone are about 680k triangles.
 */
const FILM_DETAIL: InteriorDetail = { mode: "near", radius: 25 };

export type SkyFilmSceneProps = {
  /** The eased scroll progress (0..1), written by sky-film.tsx in its animation frame. */
  progress: RefObject<number>;
  /** Called with the Canvas' invalidate function once it exists (and null on unmount). */
  onInvalidate: (invalidate: (() => void) | null) => void;
};

export default function SkyFilmScene({ progress, onInvalidate }: SkyFilmSceneProps) {
  const zones = useMemo(() => layoutCabinZones([...CABIN_ORDER]), []);
  // This Canvas' own cutaway planes, over the whole passenger section and its two galleys.
  const [planes] = useState(() => {
    const created = new CutawayPlanes();
    created.setRange(ZONE_Z_FRONT + GALLEY_DEPTH, ZONE_Z_BACK - GALLEY_DEPTH);
    return created;
  });
  const start = filmPoseAt(0);
  // The site's theme (dark until next-themes knows; this module only runs in the browser).
  const { resolvedTheme } = useTheme();
  const mode = resolvedTheme === "light" ? "sunset" : "night";

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ antialias: true }}
      camera={{ fov: FILM_FOV, near: CAMERA_NEAR, far: CAMERA_FAR, position: start.position }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={({ gl }) => {
        // Per-material clipping planes (the cut-away roof) need local clipping.
        gl.localClippingEnabled = true;
      }}
      // Decorative: the titles in the DOM carry the meaning.
      aria-hidden="true"
    >
      {/* Stars only at night: they do not belong in a sunset sky this bright. */}
      {mode === "sunset" ? (
        <SunsetSky fogNear={FOG_NEAR} fogFar={FOG_FAR} />
      ) : (
        <NightSky fogNear={NIGHT_FOG_NEAR} fogFar={NIGHT_FOG_FAR} />
      )}
      <CabinLighting mode={mode} />
      <CloudBank clouds={FILM_CLOUDS} mode={mode} />
      <Suspense fallback={null}>
        <CabinPlaneModel planes={planes} />
      </Suspense>
      <Suspense fallback={null}>
        <Cockpit />
      </Suspense>
      <FilmRig zones={zones} planes={planes} progress={progress} onInvalidate={onInvalidate} />
    </Canvas>
  );
}

/** Stray bits of the cockpit file lie far from it (one sliver up to x 32, one 8 m behind). */
const KEEP_HALF_WIDTH = 3;
const KEEP_Z: readonly [number, number] = [-3, 5];

/**
 * A copy of the cockpit without its stray bits. In this file they are not separate meshes: they
 * were merged into the main mesh, so a "far mesh" test would drop the whole cockpit. Instead,
 * every triangle with a corner more than 3 m to the side (or far behind or ahead) is dropped from
 * a new index over the same vertex buffers; a mesh with nothing left goes. GPU-instanced parts
 * (all near the cockpit) stay as they are. Returns the geometries it made, to dispose.
 */
function trimmedCockpit(scene: Object3D): { root: Object3D; made: BufferGeometry[] } {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const made: BufferGeometry[] = [];
  const empty: Object3D[] = [];
  const point = new Vector3();
  const box = new Box3();
  const keeps = (p: Vector3) => Math.abs(p.x) <= KEEP_HALF_WIDTH && p.z >= KEEP_Z[0] && p.z <= KEEP_Z[1];

  root.traverse((object) => {
    if (!(object instanceof Mesh) || object instanceof InstancedMesh) return;
    const source: BufferGeometry = object.geometry;
    if (!source.boundingBox) source.computeBoundingBox();
    box.copy(source.boundingBox ?? new Box3()).applyMatrix4(object.matrixWorld);
    if (keeps(box.min) && keeps(box.max)) return;
    const position = source.getAttribute("position");
    const index = source.getIndex();
    if (!position || !index) return;
    const inside = new Uint8Array(position.count);
    for (let vertex = 0; vertex < position.count; vertex++) {
      inside[vertex] = keeps(point.fromBufferAttribute(position, vertex).applyMatrix4(object.matrixWorld)) ? 1 : 0;
    }
    const kept = new Uint32Array(index.count);
    let count = 0;
    for (let corner = 0; corner < index.count; corner += 3) {
      const a = index.getX(corner);
      const b = index.getX(corner + 1);
      const c = index.getX(corner + 2);
      if (inside[a] && inside[b] && inside[c]) {
        kept[count++] = a;
        kept[count++] = b;
        kept[count++] = c;
      }
    }
    if (count === 0) {
      empty.push(object);
      return;
    }
    const trimmed = new BufferGeometry();
    for (const [name, attribute] of Object.entries(source.attributes)) trimmed.setAttribute(name, attribute);
    trimmed.setIndex(new BufferAttribute(kept.slice(0, count), 1));
    trimmed.computeBoundingBox();
    trimmed.computeBoundingSphere();
    object.geometry = trimmed;
    made.push(trimmed);
  });
  for (const object of empty) object.removeFromParent();
  return { root, made };
}

/** The cockpit, in its own group far above the A380. */
function Cockpit() {
  const { scene } = useGLTF(COCKPIT_URL, false, true);
  const cockpit = useMemo(() => trimmedCockpit(scene), [scene]);
  // Only the new index buffers are ours; the vertex buffers and materials stay the cache's.
  useEffect(() => () => cockpit.made.forEach((geometry) => geometry.dispose()), [cockpit]);
  return (
    <group position={COCKPIT_OFFSET}>
      <primitive object={cockpit.root} dispose={null} />
    </group>
  );
}

type FilmRigProps = SkyFilmSceneProps & {
  zones: ReturnType<typeof layoutCabinZones>;
  planes: CutawayPlanes;
};

/** Places the camera and the roof cut from the progress, every rendered frame. */
function FilmRig({ zones, planes, progress, onInvalidate }: FilmRigProps) {
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  /** Economy's lights: on from the switch to the cabin until the camera is well above it. */
  const [lit, setLit] = useState(false);
  const litRef = useRef(false);
  /** The bins and ceiling strips: only in the aisle shots (they would hide the seats from above). */
  const [ceiling, setCeiling] = useState(false);
  const ceilingRef = useRef(false);

  useEffect(() => {
    onInvalidate(invalidate);
    return () => onInvalidate(null);
  }, [invalidate, onInvalidate]);

  // A new size needs a new frame (demand mode).
  useLayoutEffect(() => {
    invalidate();
  }, [size, invalidate]);

  useFrame(({ camera }) => {
    const p = progress.current;
    const { position, target } = filmPoseAt(p);
    camera.position.set(...position);
    camera.lookAt(...target);
    planes.setCutHeight(cutHeightAt(p));
    const shouldLight = cabinLightsOn(p);
    if (shouldLight !== litRef.current) {
      litRef.current = shouldLight;
      setLit(shouldLight);
    }
    const shouldShowCeiling = ceilingShownAt(p);
    if (shouldShowCeiling !== ceilingRef.current) {
      ceilingRef.current = shouldShowCeiling;
      setCeiling(shouldShowCeiling);
    }
  });

  // Not clipped: floors and seats stay whole under the open roof.
  return (
    <CabinInterior
      zones={zones}
      value={null}
      focused={lit ? "ECONOMY" : null}
      detail={FILM_DETAIL}
      showCeiling={ceiling}
    />
  );
}
