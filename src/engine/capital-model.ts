import { AdditiveBlending, Group, Mesh, Sprite, SpriteMaterial, type Texture } from 'three';
import { TAU } from '../lib/astro/constants';
import { auroraMaterial } from './aurora/mesh';
import { explorerGeometry } from './aurora/fittings';
import { metresPerUnit } from './aurora/shell';
import { armCount, avendahlGeometry, platformArm, platformCore } from './capital-hulls';
import {
  modelMetres,
  isFighter,
  fighters,
  type Capital,
  type Hull,
  type Detail,
  type FieldTest,
  type Fighter,
} from './capitals';
import { eagleGeometry } from './aurora/eagles';
import { interceptorGeometry } from './aurora/interceptors';
import { karuzara } from './karuzara';
import { frigateGeometry } from './frigates';

function aircraft(hull: Fighter) {
  const geometry = hull === 'eagle' ? eagleGeometry() : interceptorGeometry(hull);
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const scale = 400 / (bounds.max.x - bounds.min.x);
  return geometry.scale(scale, scale, scale);
}

function hullGeometry(hull: Hull) {
  if (isFighter(hull)) return aircraft(hull);
  switch (hull) {
    case 'karuzara':
      return undefined; // the rock is already a composite model
    case 'ton-emora':
      return platformCore();
    case 'avendahl':
      return avendahlGeometry();
    case 'vigil':
    case 'wayfarer':
      return frigateGeometry(hull);
  }
}

// Hulls span about 400 modeling units. The display scales
// the whole group to fit, preserving the scale of the reference ship.
export function makeCapital(ship: Capital, dot: Texture) {
  const base = ship.hull === 'karuzara' ? karuzara() : undefined;
  const root = base?.root ?? new Group();
  root.name = ship.name;
  const platform = ship.hull === 'ton-emora';
  const skin = auroraMaterial();
  const frigate = ship.hull === 'vigil' || ship.hull === 'wayfarer';
  const geometry = hullGeometry(ship.hull);
  const body = geometry ? new Mesh(geometry, skin) : undefined;
  if (body) {
    body.name = ship.kind;
    root.add(body);
  }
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
  if (arm && body) {
    for (let i = 0; i < armCount; i++) {
      const sector = new Mesh(arm, skin);
      sector.name = 'Battery arm ' + (i + 1);
      sector.rotation.z = (TAU * i) / armCount;
      root.add(sector);
      for (const side of [-1, 1]) light(sector, 201, side * 11, 0, 18);
    }
    for (const side of [-1, 1]) light(body, 0, 0, side * 54, 42);
  } else if (body && ship.hull === 'avendahl') {
    for (const y of [-62, -22, 22, 62]) light(body, -201, y, 0, Math.abs(y) > 50 ? 47 : 63);
  } else if (body && frigate) {
    for (const s of [-1, 1]) {
      light(body, -201, s * 19, 0, 42);
      light(body, -201, s * (ship.hull === 'vigil' ? 54 : 48), -5, 28);
    }
  }
  let reference: Mesh | undefined;
  // Scale from the actual mesh bounds, excluding the drive halos.
  const extent = arm ?? geometry;
  extent?.computeBoundingBox();
  const bounds = extent?.boundingBox;
  const metresPerModelUnit = ship.span / (!bounds ? 400 : arm ? 2 * bounds.max.x : bounds.max.x - bounds.min.x);
  let lineup: Group | undefined;
  return {
    root,
    metresPerModelUnit,
    duty: base?.duty,
    update(detail: Detail, dt: number, reduced: boolean, test: FieldTest = 'idle') {
      return base?.update(detail, dt, reduced, test) ?? false;
    },
    compare(enabled: boolean) {
      if (body && isFighter(ship.hull)) {
        body.visible = !enabled;
        if (enabled && !lineup) {
          lineup = new Group();
          for (const [i, c] of fighters.entries()) {
            if (!isFighter(c.hull)) continue;
            const m = new Mesh(aircraft(c.hull), skin);
            m.position.x = [-365, -172, 14, 319][i];
            m.scale.setScalar(c.span / modelMetres.falcon);
            m.rotation.z = Math.PI / 2;
            m.name = c.name;
            lineup.add(m);
          }
          root.add(lineup);
        }
        if (lineup) lineup.visible = enabled;
        return;
      }
      if (enabled && !reference) {
        reference = new Mesh(explorerGeometry(), skin);
        reference.name = 'UES Aurora';
        reference.scale.setScalar(metresPerUnit / metresPerModelUnit);
        reference.position.set(0, base ? -211 : platform ? -245 : frigate ? -317 : -151, 0);
        root.add(reference);
      }
      if (reference) reference.visible = enabled;
    },
    dispose() {
      base?.dispose();
      root.removeFromParent();
      const meshes = new Set<Mesh>();
      root.traverse((node) => {
        if (node instanceof Mesh) meshes.add(node);
      });
      for (const g of new Set([...meshes].map((m) => m.geometry))) g.dispose();
      for (const m of new Set([...meshes].flatMap((m) => m.material))) if (m !== skin) m.dispose();
      skin.dispose();
      glow.dispose();
    },
  };
}

type Pose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
type Views = Record<Exclude<Detail, 'Section'>, Pose> & { Section?: Pose };
const fighterViews = (wide = false): Views => ({
  Hull: [0, 0, 8, 0.64, 0.85, wide ? 667 : 580],
  Battery: [55, 0, 24, 0.44, 1.02, 246],
  Bays: [-86, 0, 2, -1.02, 1.13, 392],
  Scale: [33, 0, 0, 0, 0.03, 1185],
});
const views: Record<Hull, Views> = {
  karuzara: {
    Hull: [-15, -16, 0, 0.49, 1.18, 685],
    Section: [-8, -10, -20, 0.21, 0.5, 662],
    Battery: [0, 0, -2, -0.29, 0.61, 49],
    Bays: [21.6, -7.65, -1.16, 0.33, 0.79, 10.6],
    Scale: [-16, -28, 0, 0, 0.035, 749],
  },
  vigil: {
    Hull: [-12, 0, 4, 0.63, 0.94, 540],
    Battery: [-54, 0, 37, 0.79, 1.17, 211],
    Bays: [-54, -76, 0, 0.33, 1.28, 123],
    Scale: [0, -185, 0, 0, 0.06, 1100],
  },
  wayfarer: {
    Hull: [-10, 0, 3, -0.56, 0.81, 560],
    Battery: [-8, 0, 13, 0.44, 1.02, 331],
    Bays: [133, -65, -1, -0.28, 1.27, 126],
    Scale: [0, -187, 0, 0, 0.06, 1210],
  },
  eagle: fighterViews(true),
  corinari: fighterViews(),
  takaran: fighterViews(),
  falcon: fighterViews(true),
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
export const inspectionPose = (hull: Hull, detail: Detail) => views[hull][detail] ?? views[hull].Hull;
