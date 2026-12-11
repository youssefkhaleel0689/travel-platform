// Unit tests for the cloud deck (FLT-19 explorer, home page film). Run with `npm test`.
// The key promise: in every explorer view, no cloud sprite can come in front of the plane.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXPLORER_CLOUDS,
  cloudSegments,
  cloudTopY,
  sunSide,
} from "./cloud-layout.ts";
import { CABIN_ORDER, cameraPoseFor, layoutCabinZones } from "./cabin-zones.ts";

/** The plane's lowest point (the wheels), cabin-plane.glb. */
const PLANE_LOWEST_Y = -1;

/*
 * Why "below the plane" is enough: take any ray from a camera that is above the plane's lowest
 * point. Going down, its height falls with distance, so it meets any part of the plane (all at
 * y >= -1) before any sprite point (all below -1); going level or up, it never gets below the
 * camera, so it meets no sprite at all. So no sprite can be drawn in front of the plane. Sprites
 * turn to face the camera, so the test takes their full reach in every direction.
 */
test("no explorer cloud can come in front of the plane: every sprite is below it, every camera above", () => {
  for (const cloud of EXPLORER_CLOUDS) assert.ok(cloudTopY(cloud) < PLANE_LOWEST_Y, `${cloud.seed} reaches ${cloudTopY(cloud)}`);
  const zones = layoutCabinZones([...CABIN_ORDER]);
  for (const aspect of [16 / 9, 1, 0.5]) {
    for (const zone of [null, ...zones]) {
      const { position } = cameraPoseFor(zone, aspect);
      assert.ok(position[1] > PLANE_LOWEST_Y, `${zone?.category ?? "overview"} at ${aspect}`);
    }
  }
});

test("the deck is below the plane, broad and modest: few, large, faint sprites", () => {
  for (const cloud of EXPLORER_CLOUDS) {
    assert.ok(cloudTopY(cloud) < -1, `${cloud.seed} reaches ${cloudTopY(cloud)}`);
    assert.ok(cloud.volume >= 40, "tens of metres wide");
    assert.ok(cloud.opacity <= 0.6, "faint, so they overlap into a layer");
  }
  const sprites = EXPLORER_CLOUDS.reduce((sum, cloud) => sum + cloudSegments(cloud, false), 0);
  const small = EXPLORER_CLOUDS.reduce((sum, cloud) => sum + cloudSegments(cloud, true), 0);
  assert.ok(sprites <= 80, `${sprites} sprites`);
  assert.ok(small < sprites, "fewer on small screens");
  assert.ok(EXPLORER_CLOUDS.some((cloud) => cloud.shade === 1), "a faint base fades the underside");
});

test("sunSide: 1 towards the sun, 0 opposite, ½ across", () => {
  const sun = [-0.66, 0.07, 0.75];
  assert.ok(sunSide([-66, -80, 75], sun) > 0.99);
  assert.ok(sunSide([66, -80, -75], sun) < 0.01);
  assert.ok(Math.abs(sunSide([75, -80, 66], sun) - 0.5) < 0.01);
  assert.equal(sunSide([0, -80, 0], sun), 0.5);
});
