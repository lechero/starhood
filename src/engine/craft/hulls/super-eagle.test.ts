import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { deckScale, laneHalf, lengthM, locks, parking } from '../../aurora/airframes';
import { eagleGeometry } from '../../aurora/eagles';
import { metresPerUnit } from '../../aurora/profile';
import { craftGeometry } from '../hulls';
import { eagle } from '../plans/eagle';
import { superEagle } from '../plans/super-eagle';
import type { WeaponBay } from '../types';
import { superEagleFolded } from './super-eagle';

// The Super Eagle has no drawing to be held to. What holds her is the one thing
// the author says, that she takes the floor space of an Eagle, and her bays.

const solid = new MeshBasicMaterial({ side: DoubleSide });
const boxOf = (g: BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};
/** Meters of one builder unit. She is drawn at the scale of the Eagle. */
const unit = superEagle.metres / superEagle.mesh;
/** The first surface along a ray, in builder units. */
const sees = (mesh: Mesh, from: Vector3, way: Vector3) =>
  new Raycaster(from, way).intersectObject(mesh)[0]?.distance ?? Infinity;

describe('on a deck', () => {
  const { min, max } = boxOf(superEagleFolded()),
    wide = (max.y - min.y) * unit,
    long = (max.x - min.x) * unit;

  it('folds into the stand of an Eagle', () => {
    // Stands of a wing of Eagles lie nose to tail. A meter must stay between two of them.
    expect(long).toBeLessThan(parking('eagle').pitch * metresPerUnit - 1);
    expect(long).toBeGreaterThan(lengthM.eagle);
  });

  it('folds narrower than the side locks and the launch lanes of Aurora', () => {
    expect(wide).toBeLessThan(Math.min(...locks.map((l) => l.w)) * metresPerUnit - 2);
    expect(wide / 2).toBeLessThan(laneHalf * metresPerUnit - 1);
  });

  it('draws her outer panels in, and nothing else', () => {
    const out = boxOf(craftGeometry('super-eagle'));
    expect(out.max.y - max.y).toBeGreaterThan(2);
    for (const axis of ['x', 'z'] as const) {
      expect(max[axis]).toBeCloseTo(out.max[axis], 5);
      expect(min[axis]).toBeCloseTo(out.min[axis], 5);
    }
  });

  it('is drawn at the scale of the Eagle', () => {
    expect(unit / (deckScale('eagle') * metresPerUnit)).toBeCloseTo(1, 2);
  });
});

it('is a craft of her own and not a larger Eagle', () => {
  const size = (g: BufferGeometry) => boxOf(g).getSize(new Vector3());
  const hers = size(craftGeometry('super-eagle')),
    his = size(eagleGeometry());
  // Scaled to one length, no other measure of the two agrees.
  const k = his.x / hers.x;
  expect(Math.abs((hers.y * k) / his.y - 1)).toBeGreaterThan(0.03);
  expect(Math.abs((hers.z * k) / his.z - 1)).toBeGreaterThan(0.05);
  expect(superEagle.guns.length).toBe(2 * eagle.guns.length);
  expect(superEagle.bays.length).toBe(4 * eagle.bays.length);
});

/** How deep the first surface lies below the skin, looked at straight through the doors. */
function depthAt(mesh: Mesh, { at, out, length, width }: WeaponBay, along: number, across: number) {
  const way = new Vector3(...out),
    side = new Vector3(1, 0, 0).cross(way);
  const from = new Vector3(...at)
    .add(new Vector3((along * length) / 2, 0, 0))
    .addScaledVector(side, (across * width) / 2)
    .addScaledVector(way, 0.3);
  return sees(mesh, from, way.clone().negate()) - 0.3;
}
describe.each([
  ['eagle', eagle],
  ['super-eagle', superEagle],
] as const)('the bays of the %s', (id, plan) => {
  const shut = new Mesh(craftGeometry(id), solid),
    open = new Mesh(craftGeometry(id, { openBays: true }), solid);
  const places = [-0.94, -0.6, -0.2, 0.2, 0.6, 0.94];

  it.each(plan.bays.map((bay) => [bay.id, bay] as const))('have a flush door and an empty room at %s', (_, bay) => {
    for (const x of places)
      for (const y of places) {
        expect(Math.abs(depthAt(shut, bay, x, y)), `door at ${x}, ${y}`).toBeLessThan(0.06);
        expect(depthAt(open, bay, x, y), `room at ${x}, ${y}`).toBeGreaterThan(bay.depth - 0.01);
      }
  });

  it('give each module a whole place of 4.5 by 1.2 by 1 m', () => {
    const scale = plan.metres / plan.mesh;
    for (const { length, width, depth, stations } of plan.bays)
      [length, width / stations, depth].forEach((v, k) => expect(v * scale).toBeGreaterThan([4.5, 1.2, 1][k] * 0.98));
  });

  it('do not run into each other', () => {
    const boxes = plan.bays.map(({ at, out, length, width, depth }) => {
      const half = out[2] ? [length, width, depth] : [length, depth, width];
      return at.map((v, k) => {
        const middle = v - (out[k] * depth) / 2;
        return [middle - half[k] / 2, middle + half[k] / 2];
      });
    });
    boxes.forEach((a, i) =>
      boxes
        .slice(i + 1)
        .forEach((c) => expect(a.some(([low, high], k) => high <= c[k][0] || low >= c[k][1])).toBe(true)),
    );
  });

  it('leave the guns a clear shot past her own nose', () => {
    for (const gun of plan.guns)
      expect(sees(shut, new Vector3(...gun).add(new Vector3(2.4, 0, 0)), new Vector3(1, 0, 0))).toBe(Infinity);
  });
});
