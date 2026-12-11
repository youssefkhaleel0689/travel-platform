"use client";

// The skies of the 3D scenes (FLT-19 explorer, home page film), following the site's theme:
// - light: drei's procedural <Sky> at sunset (the sun 4° above the horizon at the plane's front
//   right), light fog in the horizon's colour and a lower tone-mapping exposure, which keeps the
//   sky's gradient (an orange horizon, a deep blue above) from washing out to grey;
// - dark (the film only; the explorer's dark look has no sky): a night-blue sky with drei's
//   procedural <Stars>.
// Plus a deck of soft clouds (drei <Clouds> with our own sprite, /landing/cloud.png: nothing
// from a CDN). Only the lazy 3D modules import this file.

import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Cloud, Clouds, Sky, Stars } from "@react-three/drei";
import { Color, MeshLambertMaterial, type Group } from "three";
import { CLOUD_GROWTH, cloudSegments, sunSide, type CloudSpec, type Vec3 } from "./cloud-layout";

/** The scene's look: the sunset (light theme) or the night (dark theme). */
export type SkyMode = "sunset" | "night";

/**
 * Towards the sun: the plane's front right (the nose is +z, its right is -x), 4° above the
 * horizon. A unit vector.
 */
export const SUN_DIRECTION: Vec3 = normalize([-0.66, 0.07, 0.75]);
/** Towards the moon: high on the plane's back left. A unit vector. */
export const MOON_DIRECTION: Vec3 = normalize([0.5, 0.75, -0.45]);

// Scene colours (three.js, not CSS).
/** The warm haze at the horizon: the fog, and the background behind the sky dome. */
export const HORIZON_COLOR = "#d9a184";
/** A warm, low sun. */
export const SUN_COLOR = "#ffb47c";
/** A cool moon. */
export const MOON_COLOR = "#9fb4ff";
/** The night sky and its fog. */
export const NIGHT_COLOR = "#060a18";
/** Clouds: warm white on the sun's side, cool grey opposite; dark blue-grey at night. */
const CLOUD_WARM = "#ffd9bf";
const CLOUD_COOL = "#aeb4c2";
const CLOUD_NIGHT_LIT = "#3a4462";
const CLOUD_NIGHT_SHADE = "#151b2c";

/**
 * The sky dome's size (a box this wide around the origin; the shader only uses directions).
 * Every camera stays well inside it, and the cameras' far planes reach past its corners.
 */
const SKY_DISTANCE = 1600;
/** The sunset's exposure (three's own sky example uses 0.5); the lights are raised to match. */
export const SUNSET_EXPOSURE = 0.6;

/** The clouds sway this far from their places, very slowly (bounded, so they never wander off). */
const DRIFT_METRES = 14;
const DRIFT_RATE = 0.015;
/** Below this width (px), half the sprites per cloud. */
const SMALL_SCREEN = 768;
/** Night clouds are fainter. */
const NIGHT_OPACITY = 0.6;

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/** Sets the renderer's tone-mapping exposure while mounted (1, three's default, after). */
function Exposure({ value }: { value: number }) {
  // The renderer is read from fiber's store when the effect runs (it is three's object to set).
  const get = useThree((state) => state.get);
  useLayoutEffect(() => {
    const { gl, invalidate } = get();
    gl.toneMappingExposure = value;
    invalidate();
    return () => {
      gl.toneMappingExposure = 1;
    };
  }, [get, value]);
  return null;
}

type SkyProps = {
  /** Where the fog starts and where it is full, in metres from the camera. */
  fogNear: number;
  fogFar: number;
};

/** The sunset: the sky dome, light fog in its horizon's colour, and the matching exposure. */
export function SunsetSky({ fogNear, fogFar }: SkyProps) {
  return (
    <>
      <Exposure value={SUNSET_EXPOSURE} />
      <color attach="background" args={[HORIZON_COLOR]} />
      <fog attach="fog" args={[HORIZON_COLOR, fogNear, fogFar]} />
      <Sky
        distance={SKY_DISTANCE}
        sunPosition={SUN_DIRECTION}
        turbidity={4.5}
        rayleigh={3}
        mieCoefficient={0.004}
        mieDirectionalG={0.85}
      />
    </>
  );
}

/** The night: a dark blue sky with procedural stars well outside every camera path. */
export function NightSky({ fogNear, fogFar }: SkyProps) {
  return (
    <>
      <color attach="background" args={[NIGHT_COLOR]} />
      <fog attach="fog" args={[NIGHT_COLOR, fogNear, fogFar]} />
      <Stars radius={520} depth={150} count={3000} factor={7} saturation={0} fade speed={0.3} />
    </>
  );
}

type CloudBankProps = {
  clouds: readonly CloudSpec[];
  mode: SkyMode;
};

/** A cloud's colour: by its side of the sun, faded towards the haze for the deck's underside. */
function cloudColor(spec: CloudSpec, mode: SkyMode): Color {
  const side = sunSide(spec.position, mode === "sunset" ? SUN_DIRECTION : MOON_DIRECTION);
  if (mode === "night") {
    return new Color(CLOUD_NIGHT_SHADE).lerp(new Color(CLOUD_NIGHT_LIT), side * (1 - spec.shade));
  }
  return new Color(CLOUD_COOL).lerp(new Color(CLOUD_WARM), side).lerp(new Color(HORIZON_COLOR), spec.shade * 0.7);
}

/**
 * A deck of clouds, one draw call for all of them (drei batches every <Cloud> of one <Clouds>
 * into one instanced mesh), drawn with normal blending (not additive) and lit by the scene's
 * lights (Lambert, no emission). Fewer sprites on small screens.
 */
export function CloudBank({ clouds, mode }: CloudBankProps) {
  const small = useThree((state) => state.size.width < SMALL_SCREEN);
  const limit = clouds.reduce((sum, spec) => sum + cloudSegments(spec, small), 0);
  const colors = useMemo(() => clouds.map((spec) => cloudColor(spec, mode)), [clouds, mode]);
  const groupRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (group) group.position.x = Math.sin(clock.elapsedTime * DRIFT_RATE) * DRIFT_METRES;
  });

  return (
    <group ref={groupRef}>
      {/* The sprite texture loads on its own; nothing else waits for it. */}
      <Suspense fallback={null}>
        {/* Not frustum-culled: drei does not compute the instances' bounds. */}
        <Clouds key={limit} material={MeshLambertMaterial} texture="/landing/cloud.png" limit={limit} frustumCulled={false}>
          {clouds.map((spec, index) => (
            <Cloud
              key={spec.seed}
              seed={spec.seed}
              position={spec.position}
              bounds={spec.bounds}
              volume={spec.volume}
              segments={cloudSegments(spec, small)}
              growth={CLOUD_GROWTH}
              speed={0.05}
              fade={60}
              opacity={mode === "night" ? spec.opacity * NIGHT_OPACITY : spec.opacity}
              color={colors[index]}
              concentrate="inside"
            />
          ))}
        </Clouds>
      </Suspense>
    </group>
  );
}
