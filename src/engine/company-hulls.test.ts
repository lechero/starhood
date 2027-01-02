import { Box3 } from 'three';
import { expect, test } from 'vitest';
import { hullClasses, hullIds, type HullId } from '../lib/uncharted/old-hulls';
import { slotIds, type Fit, type Level } from '../lib/uncharted/refits';
import { hullShapes, oldHullGeometry, type HullLook } from './old-hulls';

const size = (hull: HullId, look: HullLook) => {
  const geometry = oldHullGeometry(hull, look), at = geometry.attributes.position, box = new Box3().setFromBufferAttribute(at as never);
  let finite = true;
  for (let i = 0; i < at.count; i++) finite &&= Number.isFinite(at.getX(i)) && Number.isFinite(at.getY(i)) && Number.isFinite(at.getZ(i));
  const triangles = geometry.index!.count / 3;
  geometry.dispose();
  return { finite, triangles, long: box.max.y - box.min.y, wide: box.max.x - box.min.x, high: box.max.z - box.min.z };
};
const flies = hullIds.filter((id) => hullClasses[id].trim), useOf = (hull: HullId) => hullClasses[hull].uses.find((use) => ['freighter', 'tanker', 'liner'].includes(use))!;

test('every hull has a model as she was found and for every use, as long as she is said to be', () => {
  for (const hull of hullIds) {
    expect(hullShapes[hull], hull).toBeDefined();
    for (const use of [undefined, ...hullClasses[hull].uses]) {
      const { finite, triangles, long } = size(hull, { use, seed: 2 });
      expect(finite, hull + ' ' + use).toBe(true);
      expect(triangles, hull + ' ' + use).toBeLessThan(20_000);
      expect(Math.abs(long / hullClasses[hull].metres - 1), hull + ' ' + use + ' ' + long).toBeLessThan(0.25);
    }
  }
});
test('every step of a refit can be seen on every hull that flies a line, and keeps to her size', () => {
  for (const hull of flies) {
    const use = useOf(hull), bare = size(hull, { use, seed: 2 });
    for (const slot of slotIds) {
      const seen = new Set([bare.triangles]);
      for (const level of [1, 2, 3] as Level[]) {
        const fit: Fit = { [slot]: level }, now = size(hull, { use, fit, seed: 2 }), name = [hull, slot, level].join(' ');
        expect(now.finite, name).toBe(true);
        expect(now.triangles, name).toBeGreaterThan(bare.triangles);
        seen.add(now.triangles);
        // Two rows of racks make a Mule twice as wide. More than that is a part that lost its way.
        expect(Math.max(now.long / bare.long, now.wide / bare.wide, now.high / bare.high), name).toBeLessThan(2.5);
      }
      expect(seen.size, hull + ' ' + slot).toBe(4);
    }
  }
});
test('a ship with nothing fitted looks as she did before there were refits', () => {
  for (const hull of flies) expect(size(hull, { use: useOf(hull), seed: 2, fit: {} })).toEqual(size(hull, { use: useOf(hull), seed: 2 }));
});
