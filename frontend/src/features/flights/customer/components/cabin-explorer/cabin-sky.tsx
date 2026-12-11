"use client";

// The sunset sky of the 3D scenes (FLT-19 explorer, home page film): drei's procedural <Sky>
// with the sun low on the horizon at the plane's front right, fog in the horizon's colour, and
// a bank of soft clouds (drei <Clouds> with our own sprite, /landing/cloud.png: nothing from a
// CDN). Only the lazy 3D modules import this file.

import { Suspense, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Cloud, Clouds, Sky } from "@react-three/drei";
import { MeshLambertMaterial, type Group } from "three";
import { CLOUD_GROWTH, cloudSegments, type CloudSpec, type Vec3 } from "./cloud-layout";

/**
 * Towards the sun: the plane's front right (the nose is +z, its right is -x), 3.5° above the
 * horizon. A unit vector.
 */
export const SUN_DIRECTION: Vec3 = normalize([-0.66, 0.061, 0.75]);

// Scene colours (three.js, not CSS).
/** The hazy warm horizon: the fog, and the background behind the sky dome. */
export const HORIZON_COLOR = "#c99c86";
/** A warm, low sun. */
export const SUN_COLOR = "#ffb47c";
/** Sunlit cloud sprites: a warm white; their shaded sides take the sky's light. */
const CLOUD_COLOR = "#fff1e4";

/**
 * The sky dome's size (a box this wide around the origin; the shader only uses directions).
 * Every camera stays well inside it, and the cameras' far planes reach past its corners.
 */
const SKY_DISTANCE = 1600;

/** The clouds sway this far from their places, very slowly (bounded, so they never wander off). */
const DRIFT_METRES = 14;
const DRIFT_RATE = 0.015;
/** Below this width (px), half the sprites per cloud. */
const SMALL_SCREEN = 768;

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

type SunsetSkyProps = {
  /** Where the fog starts and where it is full, in metres from the camera. */
  fogNear: number;
  fogFar: number;
};

/** The sky dome and the fog that blends the distance into its horizon. */
export function SunsetSky({ fogNear, fogFar }: SunsetSkyProps) {
  return (
    <>
      <color attach="background" args={[HORIZON_COLOR]} />
      <fog attach="fog" args={[HORIZON_COLOR, fogNear, fogFar]} />
      <Sky
        distance={SKY_DISTANCE}
        sunPosition={SUN_DIRECTION}
        turbidity={8}
        rayleigh={2.2}
        mieCoefficient={0.006}
        mieDirectionalG={0.86}
      />
    </>
  );
}

type CloudBankProps = {
  clouds: readonly CloudSpec[];
};

/**
 * A bank of clouds, one draw call for all of them (drei batches every <Cloud> of one <Clouds>
 * into one instanced mesh). Lit by the scene's lights (Lambert): warm on the sun side. Fewer
 * sprites on small screens.
 */
export function CloudBank({ clouds }: CloudBankProps) {
  const small = useThree((state) => state.size.width < SMALL_SCREEN);
  const limit = clouds.reduce((sum, spec) => sum + cloudSegments(spec, small), 0);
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
          {clouds.map((spec) => (
            <Cloud
              key={spec.seed}
              seed={spec.seed}
              position={spec.position}
              bounds={spec.bounds}
              volume={spec.volume}
              segments={cloudSegments(spec, small)}
              growth={CLOUD_GROWTH}
              speed={0.08}
              fade={40}
              opacity={0.92}
              color={CLOUD_COLOR}
              concentrate="inside"
            />
          ))}
        </Clouds>
      </Suspense>
    </group>
  );
}
