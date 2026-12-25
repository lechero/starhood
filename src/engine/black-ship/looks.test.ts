import { Vector3, type BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import type { BlackShipHull } from '../black-ship-fleet';
import { libraryHull } from '../library-hulls';
import { hulls } from './hulls';
import { looks, type Look } from './looks';
import { hurt } from './wounds';

const all = (Object.entries(looks) as [BlackShipHull, readonly Look[]][]).flatMap(([hull, list]) =>
  list.map((look) => ({ hull, look })),
);
const own = async (hull: BlackShipHull) => (await hulls[hull]!.load()).geometry();
function size(geometry: BufferGeometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.getSize(new Vector3());
}
const triangles = (geometry: BufferGeometry) => geometry.index!.count / 3;

it('gives every look a short name, a sentence and a shape without a hole in its numbers', async () => {
  for (const { hull, look } of all) {
    expect(look.label.length, look.label).toBeLessThan(24);
    expect(look.text, look.label).toMatch(/\.$/);
    expect(libraryHull(hull)!.looks, hull).toContain(look);
    const geometry = await look.load();
    for (const name of ['position', 'normal', 'color'])
      expect((geometry.attributes[name].array as Float32Array).every(Number.isFinite), `${look.label} ${name}`).toBe(
        true,
      );
    // Every shape but the gang fills the picture like a hull. The open bud is a little shorter.
    if (look.label !== 'A gang of ten') expect(size(geometry).x, look.label).toBeGreaterThan(300);
  }
});

it('makes each of them differ from the ship as she is', async () => {
  for (const { hull, look } of all.filter(({ look }) => !look.burns)) {
    const [mine, theirs] = [await own(hull), await look.load()].map((geometry) => [
      geometry.attributes.position.array.join(),
      geometry.attributes.color.array.join(),
    ]);
    expect(theirs, look.label).not.toEqual(mine);
  }
});

it('keeps the model on the shelf as small as a toy', async () => {
  const keno = looks['tbs-raptor']!.find(({ label }) => label === 'Keno Mk2')!;
  expect(triangles(await keno.load())).toBeLessThan(400);
});

it('builds ten different pirate fighters from ten seeds, and none touches the next', async () => {
  const { gang } = await import('./pirate-gang'),
    { geometry } = await import('./pirate-fighter');
  expect(gang).toHaveLength(10);
  expect(new Set(gang.map(([seed]) => geometry(seed).attributes.color.array.join())).size).toBe(10);
  for (const [i, [, a]] of gang.entries())
    for (const [, b] of gang.slice(i + 1)) expect(Math.hypot(...a.map((v, n) => v - b[n]))).toBeGreaterThan(18);
});

it('sets the Needle down on her feet, with the ground under everything else', async () => {
  const { geometry, FLOOR } = await import('./needle'),
    k = 400 / 22;
  const low = (shape: BufferGeometry) => {
    shape.computeBoundingBox();
    return shape.boundingBox!.min.z / k;
  };
  expect(low(geometry(true))).toBeCloseTo(-FLOOR, 0);
  expect(low(geometry(true))).toBeLessThan(low(geometry()) - 0.8);
});

it('bends the wings of the wreck and leaves her body alone', async () => {
  const [whole, bent] = await Promise.all([own('tbs-raptor'), hurt['tbs-raptor']!.shape!()]),
    [a, b] = [whole.attributes.position, bent.attributes.position];
  expect(b.count).toBe(a.count);
  let most = 0;
  for (let i = 0; i < a.count; i++) {
    const moved = Math.hypot(a.getX(i) - b.getX(i), a.getY(i) - b.getY(i), a.getZ(i) - b.getZ(i)) / 20;
    if (Math.abs(a.getY(i)) < 2.8 * 20) expect(moved).toBeLessThan(1e-4);
    most = Math.max(most, moved);
  }
  expect(most).toBeGreaterThan(2);
  expect(most).toBeLessThan(6);
});
