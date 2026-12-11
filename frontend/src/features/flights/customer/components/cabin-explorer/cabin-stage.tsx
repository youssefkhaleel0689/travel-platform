"use client";

// The 3D scene of the cabin explorer (FLT-19): the plane, one see-through tube per cabin and a
// camera that moves between the overview and a cabin. A focused cabin opens as a cutaway: the
// plane's roof above it is clipped away and its seats (cabin-interior.tsx) show. The scene follows
// the site's theme: light, the plane flies in a sunset sky above a deck of clouds (cabin-sky.tsx);
// dark, it stands on a black stage with a soft ground shadow. Loaded only when the explorer opens
// (next/dynamic with ssr: false in cabin-explorer.tsx), so three.js stays out of the page's
// first JavaScript. The DOM cabin control in the dialog is the accessible path; everything
// here is extra. Unmounted with the dialog content, which stops the render loop.

import {
  Suspense,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useTheme } from "next-themes";
import { DoubleSide, FrontSide, Mesh, Plane as ClipPlane, Vector3, type Material } from "three";
import {
  CameraControls,
  CameraControlsImpl,
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  useCursor,
  useGLTF,
} from "@react-three/drei";
import { cn } from "@/lib/utils";
import type { CabinCategory } from "../../lib/types";
import { GALLEY_DEPTH } from "./cabin-fittings";
import { CabinInterior } from "./cabin-interior";
import {
  CloudBank,
  MOON_COLOR,
  MOON_DIRECTION,
  SUN_COLOR,
  SUN_DIRECTION,
  SunsetSky,
  type SkyMode,
} from "./cabin-sky";
import { EXPLORER_CLOUDS } from "./cloud-layout";
import {
  CAMERA_FOV,
  FUSELAGE_CENTER_Y,
  ZONE_TUBE_HALF_HEIGHT,
  ZONE_TUBE_HALF_WIDTH,
  ZONE_Z_BACK,
  ZONE_Z_FRONT,
  cameraPoseFor,
  type CabinZone,
} from "./cabin-zones";

/** The plane model (shared with the home page's film, sky-film-scene.tsx). */
export const MODEL_URL = "/models/cabin-plane.glb";
// No Draco (the model uses Meshopt, whose decoder ships with three-stdlib): nothing is fetched
// from a CDN. The module itself is lazy, so preloading here costs the page nothing.
useGLTF.preload(MODEL_URL, false, true);

/** Light fog: far past every explorer camera's distance to the plane (78 m and more). */
const FOG_NEAR = 500;
const FOG_FAR = 2800;
/** The dark stage: the model stands on y ≈ -1 (its lowest point), with a soft shadow there. */
const GROUND_Y = -1;
/** Past the sky dome's corners (cabin-sky.tsx) from any explorer camera. */
const CAMERA_FAR = 2000;
/** How far the pointer can move the overview camera, in metres. */
const PARALLAX = 0.6;
/** camera-controls' damping: about 1.3 s from one view to the next. */
const SMOOTH_TIME = 0.6;
const NONE = CameraControlsImpl.ACTION.NONE;

/** The cut height when nothing is cut: above the whole plane (its tail fin ends near y 24). */
const CUT_OFF_Y = 30;
/** A focused cabin's roof is cut from this height down to CUT_OPEN_Y, over CUT_SECONDS. */
const CUT_START_Y = 10.5;
const CUT_OPEN_Y = 6.9;
const CUT_SECONDS = 0.6;

/**
 * The cutaway planes of one Canvas. With clipIntersection, a fragment of the plane is removed
 * only when it is above the cut height AND behind the nose end of the cut AND in front of its
 * tail end. Every material of that Canvas' plane copy shares these three objects, which are
 * moved in place (three.js expects that; nothing is recreated). Each Canvas creates its own set
 * (useState in CabinStage and in the home page's film), so two scenes never share them.
 */
export class CutawayPlanes {
  readonly cut = new ClipPlane(new Vector3(0, -1, 0), CUT_OFF_Y);
  readonly front = new ClipPlane(new Vector3(0, 0, 1), -ZONE_Z_FRONT);
  readonly back = new ClipPlane(new Vector3(0, 0, -1), ZONE_Z_BACK);
  readonly all: ClipPlane[] = [this.cut, this.front, this.back];

  /** Cut everything above this height (inside the z range). */
  setCutHeight(y: number): void {
    this.cut.constant = y;
  }

  /** The z range of the cut: from the nose-side end (larger z) to the tail-side end. */
  setRange(zStart: number, zEnd: number): void {
    this.front.constant = -zStart;
    this.back.constant = zEnd;
  }
}

/** Zone labels float this far above the top of the zone tube. */
const LABEL_Y = FUSELAGE_CENTER_Y + ZONE_TUBE_HALF_HEIGHT + 2.5;
/** A cylinder stands along y; this turns it to lie along z, the length of the plane. */
const ALONG_Z: [number, number, number] = [Math.PI / 2, 0, 0];

// Scene colours (three.js materials, not CSS): white, the brand red of the dark theme, grey.
const ZONE_IDLE = { color: "#ffffff", opacity: 0.06 };
const ZONE_HOVER = { color: "#ffffff", opacity: 0.14 };
const ZONE_SELECTED = { color: "#f0444f", opacity: 0.28 };
const ZONE_DISABLED = { color: "#808080", opacity: 0.03 };

export type CabinZoneLabel = { name: string; price: string };

export type CabinStageProps = {
  zones: CabinZone[];
  /** The cabin chosen on the page (CabinPicker's `cabin`). */
  value: CabinCategory | null;
  /** The cabin the camera is in; null for the overview. */
  focused: CabinCategory | null;
  disabledCategories: readonly CabinCategory[];
  onSelect: (category: CabinCategory) => void;
  reducedMotion: boolean;
  /** Translated cabin names and formatted prices for the labels above the zones. */
  labels: Partial<Record<CabinCategory, CabinZoneLabel>>;
  /** Shown while the model loads. */
  loadingLabel: string;
};

export default function CabinStage({
  zones,
  value,
  focused,
  disabledCategories,
  onSelect,
  reducedMotion,
  labels,
  loadingLabel,
}: CabinStageProps) {
  const start = cameraPoseFor(null);
  /**
   * The zone labels' own layer over the canvas. Without it drei's Html first attaches to the
   * element fiber's events are connected to, which is the <canvas> at that moment (children of a
   * canvas are never shown), then moves when fiber reconnects to its wrapper div, unmounting its
   * React root during a render.
   */
  const labelLayerRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  // This Canvas' own cutaway planes, created once.
  const [planes] = useState(() => new CutawayPlanes());
  const focusedZone = zones.find((zone) => zone.category === focused) ?? null;
  // The site's theme (dark until next-themes knows; this module only runs in the browser).
  const { resolvedTheme } = useTheme();
  const light = resolvedTheme === "light";

  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 2]}
        shadows={false}
        gl={{ antialias: true }}
        camera={{ fov: CAMERA_FOV, near: 0.5, far: CAMERA_FAR, position: start.position }}
        // Fills the stage cell; Canvas' own wrapper is position: relative by default.
        style={{ position: "absolute", inset: 0 }}
        onCreated={({ gl }) => {
          // Per-material clipping planes (the cutaway) need local clipping.
          gl.localClippingEnabled = true;
        }}
      >
        {light ? (
          <>
            <SunsetSky fogNear={FOG_NEAR} fogFar={FOG_FAR} />
            {/* All below the plane: they never come in front of it (cloud tests). */}
            <CloudBank clouds={EXPLORER_CLOUDS} mode="sunset" />
          </>
        ) : (
          <color attach="background" args={["#000000"]} />
        )}
        <CabinLighting mode={light ? "sunset" : "plain"} />

        {/* No Html fallback here: it would mount and unmount a React root. The loading text is
            in the DOM layer below until the plane is in. */}
        <Suspense fallback={null}>
          <CabinPlaneModel planes={planes} onLoaded={() => setLoaded(true)} />
          {light ? null : (
            <ContactShadows
              position={[0, GROUND_Y, 0]}
              scale={140}
              far={30}
              blur={2.5}
              opacity={0.55}
              resolution={512}
              color="#000000"
            />
          )}
        </Suspense>

        {/* Not clipped: floors and seats stay whole inside the cut-away cabin. */}
        <CabinInterior zones={zones} value={value} focused={focused} />
        <Cutaway planes={planes} zones={zones} zone={focusedZone} reducedMotion={reducedMotion} />

        {zones.map((zone) => (
          <Zone
            key={zone.category}
            zone={zone}
            label={labels[zone.category]}
            labelLayer={labelLayerRef}
            // Inside a cabin its tint would cover the seats.
            inside={focused === zone.category}
            selected={value === zone.category}
            disabled={disabledCategories.includes(zone.category)}
            // While a cabin is in view, only its own label stays.
            showLabel={focused === null || focused === zone.category}
            overview={focused === null}
            onSelect={onSelect}
          />
        ))}

        <CameraRig zones={zones} focused={focused} reducedMotion={reducedMotion} />
      </Canvas>

      {/* Above the canvas, inside the stage cell only: the dialog's controls are other cells. */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 isolate overflow-hidden"
      />
      {loaded ? null : (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="text-sm text-muted-foreground">{loadingLabel}</p>
        </div>
      )}
    </div>
  );
}

/** Directional lights are placed this far along their direction (only the direction matters). */
const LIGHT_DISTANCE = 200;
const along = ([x, y, z]: readonly number[]): [number, number, number] => [
  x * LIGHT_DISTANCE,
  y * LIGHT_DISTANCE,
  z * LIGHT_DISTANCE,
];
// Scene colours (three.js, not CSS): a warm sky above, a cool blue below the cloud deck.
const SKY_LIGHT_COLOR = "#ffd9bb";
const GROUND_LIGHT_COLOR = "#6d7b99";

/**
 * Per look: the ambient light, the environment's strength, and the directional light. The
 * sunset is rendered at a lower exposure (cabin-sky.tsx), so its lights are raised to match.
 */
const LIGHTING = {
  plain: { ambient: 0.15, environment: 1 },
  sunset: { ambient: 0.25, environment: 1.6 },
  night: { ambient: 0.12, environment: 0.55 },
} as const;

/**
 * The scene's light, built in the scene: a faint ambient light and an environment of three
 * Lightformers (no Environment preset, no HDR file to download); "sunset" adds a warm light from
 * the low sun and a sky/ground hemisphere light (which also lights the clouds' shaded sides),
 * "night" a cool moon light; "plain" is the dark explorer's stage. No shadows. Shared with the
 * home page's film.
 */
export function CabinLighting({ mode }: { mode: "plain" | SkyMode }) {
  const look = LIGHTING[mode];
  return (
    <>
      <ambientLight intensity={look.ambient} />
      {mode === "sunset" ? (
        <>
          <directionalLight position={along(SUN_DIRECTION)} color={SUN_COLOR} intensity={3.4} />
          <hemisphereLight args={[SKY_LIGHT_COLOR, GROUND_LIGHT_COLOR, 0.7]} />
        </>
      ) : null}
      {mode === "night" ? (
        <directionalLight position={along(MOON_DIRECTION)} color={MOON_COLOR} intensity={0.8} />
      ) : null}
      <Environment resolution={256} environmentIntensity={look.environment}>
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[0, 60, 0]}
          rotation-x={Math.PI / 2}
          scale={[80, 80, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[-50, 12, 0]}
          rotation-y={Math.PI / 2}
          scale={[120, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[50, 12, 0]}
          rotation-y={-Math.PI / 2}
          scale={[120, 6, 1]}
        />
      </Environment>
    </>
  );
}

type CabinPlaneModelProps = {
  /** The cutaway planes of this Canvas. */
  planes: CutawayPlanes;
  /** Called once the model has loaded (the component suspends until then). */
  onLoaded?: () => void;
};

/**
 * The plane, as a copy of the cached glTF scene whose materials are copies too (the cache is
 * never changed): each one gets the cutaway planes, and both sides drawn so the inside walls
 * show where the roof is cut. The copies are disposed on unmount; textures stay shared.
 * Shared with the home page's film.
 */
export function CabinPlaneModel({ planes, onLoaded }: CabinPlaneModelProps) {
  const { scene } = useGLTF(MODEL_URL, false, true);
  const clipped = useMemo(() => {
    const copy = scene.clone(true);
    const materials: Material[] = [];
    const clipMaterial = (source: Material) => {
      const material = source.clone();
      material.clippingPlanes = planes.all;
      material.clipIntersection = true;
      material.side = DoubleSide;
      materials.push(material);
      return material;
    };
    copy.traverse((object) => {
      if (object instanceof Mesh) {
        const source: Material | Material[] = object.material;
        object.material = Array.isArray(source) ? source.map(clipMaterial) : clipMaterial(source);
      }
    });
    return { copy, materials };
  }, [scene, planes]);

  useEffect(
    () => () => {
      for (const material of clipped.materials) material.dispose();
    },
    [clipped],
  );

  const loaded = useEffectEvent(() => onLoaded?.());
  // Runs once the model has resolved (this component suspends until then).
  useEffect(() => {
    loaded();
  }, []);
  return <primitive object={clipped.copy} dispose={null} />;
}

type CutawayProps = {
  planes: CutawayPlanes;
  /** All zones, nose to tail: the first and last zones' cuts also open their galleys. */
  zones: CabinZone[];
  zone: CabinZone | null;
  reducedMotion: boolean;
};

/** Moves the cutaway planes in place: no cut in the overview, an opening roof in a cabin. */
function Cutaway({ planes, zones, zone, reducedMotion }: CutawayProps) {
  /** performance.now() when the roof started to open; null when nothing is moving. */
  const openingSince = useRef<number | null>(null);

  useEffect(() => {
    if (!zone) {
      planes.setCutHeight(CUT_OFF_Y);
      openingSince.current = null;
      return;
    }
    // The galleys are just past the ends of the cabins (cabin-fittings.ts).
    const first = zones[0]?.category === zone.category;
    const last = zones.at(-1)?.category === zone.category;
    planes.setRange(zone.zStart + (first ? GALLEY_DEPTH : 0), zone.zEnd - (last ? GALLEY_DEPTH : 0));
    if (reducedMotion) {
      planes.setCutHeight(CUT_OPEN_Y);
      openingSince.current = null;
    } else {
      planes.setCutHeight(CUT_START_Y);
      openingSince.current = performance.now();
    }
  }, [planes, zones, zone, reducedMotion]);

  useFrame(() => {
    const since = openingSince.current;
    if (since === null) return;
    const progress = Math.min(1, (performance.now() - since) / (CUT_SECONDS * 1000));
    const eased = 1 - (1 - progress) ** 3;
    planes.setCutHeight(CUT_START_Y + (CUT_OPEN_Y - CUT_START_Y) * eased);
    if (progress >= 1) openingSince.current = null;
  });

  return null;
}

type ZoneProps = {
  zone: CabinZone;
  label: CabinZoneLabel | undefined;
  labelLayer: RefObject<HTMLDivElement | null>;
  /** The camera is in this cabin: the tube is hidden, the label stays. */
  inside: boolean;
  /** No cabin is focused (the whole plane is in view). */
  overview: boolean;
  selected: boolean;
  disabled: boolean;
  showLabel: boolean;
  onSelect: (category: CabinCategory) => void;
};

function Zone({
  zone,
  label,
  labelLayer,
  inside,
  overview,
  selected,
  disabled,
  showLabel,
  onSelect,
}: ZoneProps) {
  const [hovered, setHovered] = useState(false);
  // On a narrow stage (a phone in portrait) the four overview labels would overlap; the cabin
  // control under the stage already shows every name and price.
  const narrow = useThree((state) => state.size.width < state.size.height);
  const labelShown = showLabel && !(overview && narrow);
  useCursor(hovered && !disabled);
  const look = disabled
    ? ZONE_DISABLED
    : selected
      ? ZONE_SELECTED
      : hovered
        ? ZONE_HOVER
        : ZONE_IDLE;

  // A disabled zone has no handlers, so it is not even hit-tested.
  const handlers = disabled
    ? {}
    : {
        onPointerOver: (event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          setHovered(true);
        },
        onPointerOut: () => setHovered(false),
        onClick: (event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onSelect(zone.category);
        },
      };

  return (
    <group>
      {/* An open elliptic tube just outside the fuselage skin, so nothing sticks out of it. */}
      <mesh
        position={[0, FUSELAGE_CENTER_Y, zone.centerZ]}
        rotation={ALONG_Z}
        // After the turn, the cylinder's x stays the width and its z becomes the height.
        scale={[ZONE_TUBE_HALF_WIDTH, 1, ZONE_TUBE_HALF_HEIGHT]}
        visible={!inside}
        {...handlers}
      >
        <cylinderGeometry args={[1, 1, zone.zStart - zone.zEnd, 48, 1, true]} />
        <meshBasicMaterial
          color={look.color}
          opacity={look.opacity}
          transparent
          depthWrite={false}
          side={FrontSide}
        />
      </mesh>
      {label ? (
        // Always mounted (hidden with styles), so drei never unmounts its React root mid-render.
        <Html
          position={[0, LABEL_Y, zone.centerZ]}
          center
          // drei types this as a never-null ref (from before React 19's nullable refs); it only
          // reads .current while rendering inside the Canvas, after the layer div is mounted.
          portal={labelLayer as RefObject<HTMLElement>}
          pointerEvents="none"
          zIndexRange={[5, 0]}
        >
          <div
            aria-hidden="true"
            className={cn(
              "flex flex-col items-center rounded-md px-2 py-1 text-xs whitespace-nowrap transition-[opacity,visibility] duration-200 motion-reduce:transition-none",
              selected
                ? "bg-brand text-brand-foreground"
                : "border border-border bg-background/80 text-foreground",
              labelShown ? (disabled ? "visible opacity-50" : "visible opacity-100") : "invisible opacity-0",
            )}
          >
            <span className="font-medium">{label.name}</span>
            <span dir="ltr" className="font-mono tabular-nums">
              {label.price}
            </span>
          </div>
        </Html>
      ) : null}
    </group>
  );
}

type CameraRigProps = {
  zones: CabinZone[];
  focused: CabinCategory | null;
  reducedMotion: boolean;
};

/** Moves the camera between the overview and a cabin; the user cannot rotate, pan or zoom. */
function CameraRig({ zones, focused, reducedMotion }: CameraRigProps) {
  const controlsRef = useRef<CameraControlsImpl>(null);
  const aspect = useThree((state) => state.size.width / Math.max(state.size.height, 1));
  const placedRef = useRef(false);
  const pointerRef = useRef<[number, number]>([0, 0]);
  /** Where the camera rests now; the parallax drifts around it. */
  const restRef = useRef(cameraPoseFor(null, aspect).position);

  const moveCamera = useEffectEvent(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const zone = zones.find((item) => item.category === focused) ?? null;
    const { position, target } = cameraPoseFor(zone, aspect);
    restRef.current = position;
    // The first placement jumps; later moves glide unless the user prefers reduced motion.
    const transition = placedRef.current && !reducedMotion;
    void controls.setLookAt(...position, ...target, transition);
    placedRef.current = true;
    pointerRef.current = [0, 0];
  });

  useEffect(() => {
    moveCamera();
  }, [focused, aspect]);

  // Pointer parallax, in the overview only: the camera drifts at most PARALLAX from its spot.
  useFrame((state) => {
    const controls = controlsRef.current;
    if (!controls || reducedMotion || focused !== null) return;
    const { x, y } = state.pointer;
    const [lastX, lastY] = pointerRef.current;
    if (Math.abs(x - lastX) < 0.01 && Math.abs(y - lastY) < 0.01) return;
    pointerRef.current = [x, y];
    const [px, py, pz] = restRef.current;
    void controls.setPosition(px - x * PARALLAX, py + y * PARALLAX, pz, true);
  });

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      smoothTime={SMOOTH_TIME}
      mouseButtons={{ left: NONE, middle: NONE, right: NONE, wheel: NONE }}
      touches={{ one: NONE, two: NONE, three: NONE }}
    />
  );
}
