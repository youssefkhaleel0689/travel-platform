"use client";

// The 3D scene of the home page's film (PR 13, part 3): the explorer's plane model with all
// four cabins' seats under a night sky. The scroll moves the camera along sky-film-path.ts and
// opens and closes the roof. Loaded with next/dynamic (ssr: false) by sky-film.tsx, so
// three.js stays out of the page's first JavaScript. Renders on demand only: sky-film.tsx calls
// the invalidate function this scene hands back whenever the eased progress moves.
//
// Nothing is fetched from a CDN: the model uses Meshopt (decoder bundled, no Draco), the light
// is built in the scene, and the stars are procedural.

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import {
  CabinLighting,
  CabinPlaneModel,
  CutawayPlanes,
} from "@/features/flights/customer/components/cabin-explorer/cabin-stage";
import { CabinInterior } from "@/features/flights/customer/components/cabin-explorer/cabin-interior";
import {
  CABIN_ORDER,
  ZONE_Z_BACK,
  ZONE_Z_FRONT,
  layoutCabinZones,
} from "@/features/flights/customer/components/cabin-explorer/cabin-zones";
import { CABIN_LIGHTS_UNTIL, FILM_FOV, NIGHT_SKY, cutHeightAt, filmPoseAt } from "./sky-film-path";

/** The fog starts past the plane's length and hides the far stars' edge. */
const FOG_NEAR = 140;
const FOG_FAR = 700;

export type SkyFilmSceneProps = {
  /** The eased scroll progress (0..1), written by sky-film.tsx in its animation frame. */
  progress: RefObject<number>;
  /** Called with the Canvas' invalidate function once it exists (and null on unmount). */
  onInvalidate: (invalidate: (() => void) | null) => void;
};

export default function SkyFilmScene({ progress, onInvalidate }: SkyFilmSceneProps) {
  const zones = useMemo(() => layoutCabinZones([...CABIN_ORDER]), []);
  // This Canvas' own cutaway planes, over the whole passenger section.
  const [planes] = useState(() => {
    const created = new CutawayPlanes();
    created.setRange(ZONE_Z_FRONT, ZONE_Z_BACK);
    return created;
  });
  const start = filmPoseAt(0);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ antialias: true }}
      camera={{ fov: FILM_FOV, near: 0.1, far: 1500, position: start.position }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={({ gl }) => {
        // Per-material clipping planes (the cut-away roof) need local clipping.
        gl.localClippingEnabled = true;
      }}
      // Decorative: the titles in the DOM carry the meaning.
      aria-hidden="true"
    >
      <color attach="background" args={[NIGHT_SKY]} />
      <fog attach="fog" args={[NIGHT_SKY, FOG_NEAR, FOG_FAR]} />
      {/* Procedural stars in a shell well outside the camera's whole path. */}
      <Stars radius={420} depth={120} count={3000} factor={8} saturation={0} fade speed={0.3} />
      <CabinLighting />
      <Suspense fallback={null}>
        <CabinPlaneModel planes={planes} />
      </Suspense>
      <FilmRig zones={zones} planes={planes} progress={progress} onInvalidate={onInvalidate} />
    </Canvas>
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
  /** The cabin lights are on while the camera is in or just above the cabin. */
  const [lit, setLit] = useState(true);
  const litRef = useRef(true);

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
    const shouldLight = p < CABIN_LIGHTS_UNTIL;
    if (shouldLight !== litRef.current) {
      litRef.current = shouldLight;
      setLit(shouldLight);
    }
  });

  // Not clipped: floors and seats stay whole under the open roof. Economy's lights while inside.
  return <CabinInterior zones={zones} value={null} focused={lit ? "ECONOMY" : null} />;
}
