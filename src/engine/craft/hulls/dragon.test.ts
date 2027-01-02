import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { craftGeometry } from '../hulls';
import { dragon } from '../plans/dragon';
import { superDragon } from '../plans/super-dragon';
import type { WeaponBay } from '../types';

// What the two Dragons promise the weapons bays, and what sets them apart. The
// length, the guns and the count of triangles are checked in craft.test.ts.

const solid = new MeshBasicMaterial({ side: DoubleSide });
const towards = (from: Vector3, to: Vector3) => {
  const ray = new Raycaster(from, to);
  return (mesh: Mesh) => ray.intersectObject(mesh)[0]?.distance ?? Infinity;
};
/** Places across a bay, as shares of half its length and half its width. */
const grid = [-0.94, -0.6, -0.2, 0.2, 0.6, 0.94];

/** How deep the first surface lies below the skin, looked at straight through the doors. */
function depthAt(mesh: Mesh, { at, out, length, width }: WeaponBay, along: number, across: number) {
  const way = new Vector3(...out),
    side = new Vector3(1, 0, 0).cross(way);
  const from = new Vector3(...at)
    .add(new Vector3((along * length) / 2, 0, 0))
    .addScaledVector(side, (across * width) / 2)
    .addScaledVector(way, 0.4);
  return towards(from, way.clone().negate())(mesh) - 0.4;
}

describe.each([
  ['strike-dragon', dragon],
  ['super-dragon', superDragon],
] as const)('%s', (id, plan) => {
  const shut = new Mesh(craftGeometry(id), solid),
    open = new Mesh(craftGeometry(id, { openBays: true }), solid);

  it.each(plan.bays.map((bay) => [bay.id, bay] as const))('has a flush door and a clear room at %s', (_, bay) => {
    for (const x of grid)
      for (const y of grid) {
        expect(Math.abs(depthAt(shut, bay, x, y)), `door at ${x}, ${y}`).toBeLessThan(0.06);
        expect(depthAt(open, bay, x, y), `room at ${x}, ${y}`).toBeGreaterThan(bay.depth - 0.01);
      }
  });

  it.each(plan.bays.map((bay) => [bay.id, bay] as const))('lays %s in a flat part of the skin', (_, bay) => {
    const rim = 1 + 0.16 / bay.width,
      end = 1 + 0.16 / bay.length;
    for (const k of grid)
      for (const s of [-1, 1]) {
        expect(Math.abs(depthAt(open, bay, k, s * rim)), `beside it at ${k}`).toBeLessThan(0.06);
        expect(Math.abs(depthAt(open, bay, s * end, k)), `ahead or astern at ${k}`).toBeLessThan(0.06);
      }
  });

  it('keeps every room clear of the others', () => {
    const boxes = plan.bays.map(({ at, out, length, width, depth }) => {
      const flat = Math.abs(out[2]) > 0.5,
        half = flat ? [length / 2, width / 2, depth / 2] : [length / 2, depth / 2, width / 2],
        middle = at.map((v, k) => v - (out[k] * depth) / 2);
      return middle.map((v, k) => [v - half[k], v + half[k]]);
    });
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((c) => {
        expect(a.some(([low, high], k) => high <= c[k][0] || low >= c[k][1])).toBe(true);
      }),
    );
  });

  it('gives each module a whole place of its size', () => {
    // A bay of size S is 8 by 2.4 by 1.6 m for each module, and one of XS 4.5 by 1.2 by 1 m.
    const made = { XS: [4.5, 1.2, 1], S: [8, 2.4, 1.6] },
      unit = plan.metres / plan.mesh;
    for (const { size, length, width, depth, stations } of plan.bays)
      [length, width / stations, depth].forEach((v, k) => expect(v * unit).toBeGreaterThan(made[size][k] * 0.98));
  });

  it('fits the lift of a carrier', () => {
    // It takes craft up to 120 by 64 by 30 m: docs/craft/dragon.md.
    shut.geometry.computeBoundingBox();
    const size = shut.geometry.boundingBox!.getSize(new Vector3()).multiplyScalar(plan.metres / plan.mesh);
    size.toArray().forEach((v, k) => expect(v).toBeLessThan([120, 64, 30][k]));
  });

  it('fires past her own hull', () => {
    for (const gun of plan.guns) {
      const muzzle = new Vector3(...gun).add(new Vector3(2.4, 0, 0));
      expect(towards(muzzle, new Vector3(1, 0, 0))(shut)).toBe(Infinity);
    }
  });
});

/** Half of the widest place in each of ten slices from the stern to the bow, in hundredths of the length. */
function planView(geometry: BufferGeometry) {
  const at = geometry.getAttribute('position');
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!,
    long = max.x - min.x,
    wide = Array<number>(10).fill(0);
  for (let i = 0; i < at.count; i++) {
    const k = Math.min(9, Math.floor(((at.getX(i) - min.x) / long) * 10));
    wide[k] = Math.max(wide[k], (100 * Math.abs(at.getY(i))) / long);
  }
  return wide;
}

it('draws the sister with an outline of her own, and not the same one larger', () => {
  const small = planView(craftGeometry('strike-dragon')),
    large = planView(craftGeometry('super-dragon'));
  const apart = small.map((v, i) => Math.abs(v - large[i]));
  expect(Math.max(...apart)).toBeGreaterThan(8);
  expect(apart.filter((v) => v > 3).length).toBeGreaterThan(3);
  expect(superDragon.bays.length).toBeGreaterThan(dragon.bays.length);
});
