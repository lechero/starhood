import {
  Box3,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Texture,
  Vector3,
  type BufferAttribute,
  type BufferGeometry,
} from 'three';
import { describe, expect, it } from 'vitest';
import { canonFleet } from '../canon-fleet';
import { HullBuilder } from '../aurora/mesh';
import { makeCapital } from '../capital-model';
import { craft } from '../capital-table';
import { craftGeometry } from './hulls';
import { pale } from './hulls/cobra';
import { reaperPod, podLatches, podSeat } from './hulls/reaper';
import { craftPlans } from './plans';
import type { WeaponBay } from './types';

// The four craft of docs/craft/others.md, and the promises their designs make.
// A drawing stands behind the Corinari alone: corinari-sheet.test.ts compares her.
const ids = ['corinari', 'takaran', 'reaper', 'cobra'] as const;
const skin = new MeshBasicMaterial({ side: DoubleSide });

/** How far in from the door a ray goes before it meets the hull, at spots over the opening. */
function depths(hull: BufferGeometry, bay: WeaponBay) {
  const mesh = new Mesh(hull, skin),
    out = new Vector3(...bay.out),
    ray = new Raycaster();
  return [-0.4, -0.2, 0, 0.2, 0.4].flatMap((along) =>
    [-0.35, 0, 0.35].map((across) => {
      const from = new Vector3(...bay.at)
        .add(new Vector3(along * bay.length, across * bay.width, 0))
        .addScaledVector(out, 1);
      ray.set(from, out.clone().negate());
      return (ray.intersectObject(mesh)[0]?.distance ?? Infinity) - 1;
    }),
  );
}

describe.each(ids)('%s', (id) => {
  const plan = craftPlans[id];
  const shut = craftGeometry(id),
    open = craftGeometry(id, { openBays: true });

  it('has a room behind every door, and a skin over it when shut', () => {
    for (const bay of plan.bays) {
      for (const depth of depths(shut, bay)) expect(Math.abs(depth), bay.id + ' shut').toBeLessThan(0.15);
      for (const depth of depths(open, bay)) expect(depth, bay.id + ' open').toBeGreaterThan(bay.depth * 0.9);
    }
  });

  it('is as broad to port as to starboard, doors on or off', () => {
    for (const hull of [shut, open]) {
      hull.computeBoundingBox();
      const { min, max } = hull.boundingBox!;
      expect(max.y + min.y).toBeCloseTo(0, 1);
    }
  });

  it('goes by her name in the books and says whose shape and size she has', () => {
    expect(plan.name.toLowerCase()).toBe(id);
    // No source gives the size of any of them.
    expect(plan.basis).toBe('ours');
    if (id === 'corinari') {
      expect(plan.role).toContain('measured from the author’s drawing');
      expect(plan.role).toContain('her length is ours');
      expect(plan.sources.map((s) => s.url).join()).toContain('Corinari-Fighter');
    } else expect(plan.role).toContain('this shape is our own');
  });
});

it('tells the four apart by their plan view alone', () => {
  // The broadest reach of each outline in twenty slices from bow to stern.
  const shape = (id: (typeof ids)[number]) => {
    const { outline } = craftPlans[id];
    const at = (x: number) => {
      let reach = 0;
      for (let i = 2; i < outline.length; i += 2) {
        const [x0, y0, x1, y1] = outline.slice(i - 2, i + 2);
        if (x0 !== x1 && (x - x0) * (x - x1) <= 0) reach = Math.max(reach, y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
      }
      return reach;
    };
    return Array.from({ length: 20 }, (_, i) => at(47.5 - i * 5));
  };
  const shapes = ids.map(shape);
  shapes.forEach((a, i) =>
    shapes.slice(i + 1).forEach((b, j) => {
      const apart = a.reduce((sum, y, k) => sum + Math.abs(y - b[k]), 0) / a.length;
      expect(apart, `${ids[i]} and ${ids[i + 1 + j]}`).toBeGreaterThan(3);
    }),
  );
});

it('keeps the pod of the Reaper a piece of its own, clear of both hulls', () => {
  const b = new HullBuilder();
  reaperPod(b);
  const pod = b.geometry();
  pod.computeBoundingBox();
  const { min, max } = pod.boundingBox!;
  expect(pod.index!.count).toBeGreaterThan(0);
  expect(min.x).toBeGreaterThan(podSeat.aft - 0.3);
  expect(max.x).toBeLessThan(podSeat.fore + 0.05);
  // The latches reach across the gap. The pod itself stops short of the hulls.
  const inner = Math.min(...podLatches.map(([, y]) => Math.abs(y)));
  expect(max.y).toBeLessThan(inner);
  expect(min.y).toBeGreaterThan(-inner);
});

it('keeps the Cobra between the fighters and the scout', () => {
  const { cobra, ...rest } = Object.fromEntries(ids.map((id) => [id, craftPlans[id].metres]));
  expect(cobra).toBeGreaterThan(Math.max(...Object.values(rest)) * 2);
  // The author puts a gunship under a scout.
  expect(cobra).toBeLessThan(canonFleet.scout.metres * 0.8);
});

it('leaves every stroke of the number on the Cobra in the open', () => {
  const hull = craftGeometry('cobra'),
    mesh = new Mesh(hull, skin),
    { position, color } = hull.attributes,
    ray = new Raycaster(),
    down = new Vector3(0, 0, -1),
    paint = (i: number) => new Color().fromBufferAttribute(color as BufferAttribute, i).getHex();
  let seen = 0;
  for (let i = 0; i < hull.index!.count; i += 3) {
    const corners = [0, 1, 2].map((k) => hull.index!.getX(i + k));
    const middle = corners
      .reduce((sum, c) => sum.add(new Vector3().fromBufferAttribute(position as BufferAttribute, c)), new Vector3())
      .divideScalar(3);
    if (paint(corners[0]) !== pale || Math.abs(middle.x - 13) > 1.6 || Math.abs(middle.y) < 3 || middle.z < 0) continue;
    ray.set(new Vector3(middle.x, middle.y, 20), down);
    expect(
      paint(ray.intersectObject(mesh)[0].face!.a),
      middle
        .toArray()
        .map((v) => v.toFixed(2))
        .join(),
    ).toBe(pale);
    seen++;
  }
  expect(seen).toBeGreaterThan(100);
});

it('stands far enough back to show the whole lineup on a phone', () => {
  const model = makeCapital(
    craft.find(({ hull }) => hull === 'cobra')!,
    new Texture(),
  );
  model.compare(true);
  const row = new Box3().setFromObject(model.root.children[1], true);
  // station-view.ts: a lens of 38 degrees, and never less than 1.24 times as wide as high.
  const seen = 2 * Math.tan((19 * Math.PI) / 180) * 1.24 * model.pose('Scale', false)[5];
  expect(row.max.x - row.min.x).toBeLessThan(seen * 0.96);
  expect(row.max.x + row.min.x).toBeCloseTo(0, 3);
  model.dispose();
});
