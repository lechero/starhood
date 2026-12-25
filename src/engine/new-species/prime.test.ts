import { describe, expect, it } from 'vitest';
import { geometry } from './prime';
import { ground, spec, tip } from './prime.data';

// She wakes by one morph target: influence 1 is the sleeping world, 0 the warship.
describe('the Prime, asleep and awake', () => {
  const mesh = geometry(),
    awake = mesh.attributes.position,
    [asleep] = mesh.morphAttributes.position!;
  const radius = (points: typeof asleep, n: number) => Math.hypot(points.getX(n), points.getY(n), points.getZ(n));
  const vertices = Array.from({ length: awake.count }, (_, n) => n);

  it('has a twin for every vertex', () => {
    expect(mesh.morphTargetsRelative).toBe(false);
    for (const twin of [asleep, mesh.morphAttributes.normal![0]]) {
      expect(twin.count).toBe(awake.count);
      expect(twin.array.every(Number.isFinite)).toBe(true);
    }
  });

  it('sleeps as a round world', () => {
    const farthest = vertices.reduce((most, n) => Math.max(most, radius(asleep, n)), 0);
    expect(farthest).toBeLessThan(203);
  });

  it('clears every gun awake and buries it asleep', () => {
    // Only the drives reach farther out than the guns, so nothing stands in front of a barrel.
    expect(vertices.filter((n) => awake.getX(n) > -180 && radius(awake, n) > tip + 0.01)).toEqual([]);
    const high = vertices.filter((n) => Math.abs(radius(awake, n) - tip) < 0.01);
    for (const { id, at } of spec.mounts) {
      const [x, y, z] = at as [number, number, number];
      const mouth = high.filter((n) => Math.hypot(awake.getX(n) - x, awake.getY(n) - y, awake.getZ(n) - z) < 1.5);
      expect(mouth.length, id).toBeGreaterThan(0);
      // The deepest sea bed lies less than two units under the mean.
      for (const n of mouth) expect(radius(asleep, n), id).toBeLessThan(ground - 2);
    }
  });
});
