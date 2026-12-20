import { expect, it } from 'vitest';
import { flyby } from './flyby';

it('conserves excess speed while mirrored flybys exchange energy with the moving host', () => {
  const trial = (distance: number, speed = 30) => flyby(398600, 6371, distance, [5, 0, 0], [0, speed, 0], [0, 0, 1]);
  const near = trial(8000)!;
  expect(near.turn).toBeGreaterThan(trial(20000)!.turn);
  expect(near.passes[0].change).toBeGreaterThan(0);
  expect(near.passes[1].change).toBeLessThan(0);
  for (const p of near.passes) expect(Math.hypot(...p.outbound)).toBeCloseTo(5, 10);
  for (const p of trial(8000, 0)!.passes) expect(p.change).toBeCloseTo(0, 10);
  expect(trial(6371)).toBeNull();
  expect(flyby(398600, 6371, 8000, [0, 0, 0], [0, 30, 0], [0, 0, 1])).toBeNull();
});
