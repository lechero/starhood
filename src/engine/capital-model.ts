import { AdditiveBlending, Group, Mesh, Sprite, SpriteMaterial, type Texture } from 'three';
import { TAU } from '../lib/astro/constants';
import { auroraMaterial } from './aurora/mesh';
import { explorerGeometry } from './aurora/fittings';
import { metresPerUnit } from './aurora/shell';
import { armCount, avendahlGeometry, platformArm, platformCore } from './capital-hulls';
import type { Capital, Hull, Detail } from './capitals';

// The two hulls each span about 400 modeling units. The display scales
// the whole group to fit, preserving the scale of the reference ship.
export function makeCapital(ship: Capital, dot: Texture) {
  const root = new Group();
  root.name = ship.name;
  const platform = ship.hull === 'ton-emora';
  const skin = auroraMaterial();
  const geometry = platform ? platformCore() : avendahlGeometry();
  const body = new Mesh(geometry, skin);
  body.name = platform ? 'Command core' : 'Takaran capital hull';
  root.add(body);
  const glow = new SpriteMaterial({
    map: dot,
    color: platform ? 0xff5420 : 0x5bddff,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  function light(parent: Mesh, x: number, y: number, z: number, r: number) {
    const sprite = new Sprite(glow);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(r);
    parent.add(sprite);
  }
  const arm = platform ? platformArm() : undefined;
  if (arm) {
    for (let i = 0; i < armCount; i++) {
      const sector = new Mesh(arm, skin);
      sector.name = 'Battery arm ' + (i + 1);
      sector.rotation.z = (TAU * i) / armCount;
      root.add(sector);
      for (const side of [-1, 1]) light(sector, 201, side * 11, 0, 18);
    }
    for (const side of [-1, 1]) light(body, 0, 0, side * 54, 42);
  } else {
    for (const y of [-62, -22, 22, 62]) light(body, -201, y, 0, Math.abs(y) > 50 ? 47 : 63);
  }
  let reference: Mesh | undefined;
  // Scale from the actual mesh bounds, excluding the drive halos.
  const extent = arm ?? geometry;
  extent.computeBoundingBox();
  const bounds = extent.boundingBox!;
  const metresPerModelUnit = ship.span / (arm ? 2 * bounds.max.x : bounds.max.x - bounds.min.x);
  return {
    root,
    metresPerModelUnit,
    compare(enabled: boolean) {
      if (enabled && !reference) {
        reference = new Mesh(explorerGeometry(), skin);
        reference.name = 'UES Aurora';
        reference.scale.setScalar(metresPerUnit / metresPerModelUnit);
        reference.position.set(0, platform ? -245 : -151, 0);
        root.add(reference);
      }
      if (reference) reference.visible = enabled;
    },
    dispose() {
      root.removeFromParent();
      geometry.dispose();
      arm?.dispose();
      reference?.geometry.dispose();
      skin.dispose();
      glow.dispose();
    },
  };
}

type Pose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
const views: Record<Hull, Record<Detail, Pose>> = {
  avendahl: {
    Hull: [0, 0, 0, 0.79, 0.91, 528],
    Battery: [-66, -74, 18, -0.56, 0.95, 197],
    Bays: [-88, -55, 19, -0.36, 0.42, 182],
    Scale: [0, -35, 0, 0, 0.08, 632],
  },
  'ton-emora': {
    Hull: [0, 0, 0, 0.42, 0.81, 665],
    Battery: [122, -3, 15, 0.88, 1.0, 198],
    Bays: [146, -42, 1, 0.84, 1.3, 126],
    Scale: [0, -29, 0, 0, 0.07, 784],
  },
};
export const inspectionPose = (hull: Hull, detail: Detail) => views[hull][detail];
