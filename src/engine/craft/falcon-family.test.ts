import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { falconGeometry, falconSkin } from '../aurora/falcon';
import { superFalconGeometry, superFalconSkin } from './hulls/super-falcon';
import { falcon } from './plans/falcon';
import { superFalcon } from './plans/super-falcon';

// Both sides of a face count, so that a ray also finds one that looks inward.
const solid = new MeshBasicMaterial({ side: DoubleSide });
const size = (mesh: Mesh) => {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.getSize(new Vector3());
};
const first = (mesh: Mesh, from: Vec3, way: Vec3) =>
  new Raycaster(new Vector3(...from), new Vector3(...way)).intersectObject(mesh)[0];

const family = [
  {
    craft: falcon,
    skin: falconSkin,
    shut: new Mesh(falconGeometry(), solid),
    open: new Mesh(falconGeometry(1, { openBays: true }), solid),
    parked: new Mesh(falconGeometry(0.4, { gear: true }), solid),
  },
  {
    craft: superFalcon,
    skin: superFalconSkin,
    shut: new Mesh(superFalconGeometry(), solid),
    open: new Mesh(superFalconGeometry({ openBays: true }), solid),
    parked: new Mesh(superFalconGeometry({ detail: 0.4, gear: true }), solid),
  },
];

describe.each(family)('$craft.name', ({ craft, skin, shut, open, parked }) => {
  it('opens a real room in her skin for each bay, and shuts it flush', () => {
    for (const { at, depth } of craft.bays) {
      const from: Vec3 = [at[0], at[1] + 0.12, -6];
      const door = first(shut, from, [0, 0, 1]);
      expect(Math.abs(door.point.z - skin.belly.at(from[0], from[1]))).toBeLessThan(0.12);
      const inside = first(open, from, [0, 0, 1]);
      expect(inside.point.z).toBeGreaterThan(at[2] + depth * 0.6);
    }
  });

  it('turns every outer face outward, as the charts light a hull by that', () => {
    for (const way of [1, -1]) {
      let seen = 0,
        fair = 0;
      for (let x = -10.5; x <= 10; x += 1.37)
        for (let y = -9.3; y <= 9.3; y += 1.13) {
          const hit = first(shut, [x, y, -9 * way], [0, 0, way]);
          if (!hit) continue;
          seen++;
          if (hit.face!.normal.z * way < 0) fair++;
        }
      expect(seen).toBeGreaterThan(80);
      expect(fair / seen).toBeGreaterThan(0.96);
    }
  });

  it('stands on her wheels three meters under her axis', () => {
    size(parked);
    expect(parked.geometry.boundingBox!.min.z).toBeCloseTo(-3, 1);
  });
});

it('keeps the Super Falcon to the floor space of a Falcon, as the author has it', () => {
  const [old, next] = family.map(({ shut }) => size(shut));
  expect(next.x).toBeGreaterThan(old.x);
  expect(Math.abs((next.x * next.y) / (old.x * old.y) - 1)).toBeLessThan(0.1);
  expect(superFalcon.guns.length).toBeGreaterThan(falcon.guns.length);
  expect(superFalcon.bays.length).toBeGreaterThan(falcon.bays.length);
});
