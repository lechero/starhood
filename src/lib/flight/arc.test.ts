import { expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { arcBetween } from './arc';

const mu = 398_600.4418;
const size = (v: Vec3) => Math.hypot(...v);
// Two bodies and small steps: a check that shares nothing with the solver.
function coast(position: Vec3, velocity: Vec3, seconds: number) {
  const [p, v] = [[...position] as Vec3, [...velocity] as Vec3];
  let least = size(p);
  const steps = Math.ceil(seconds / 0.5);
  const dt = seconds / steps;
  const pull = () => {
    const r = size(p);
    return p.map((x) => (-mu * x) / r ** 3) as Vec3;
  };
  let a = pull();
  for (let n = 0; n < steps; n++) {
    for (let i = 0; i < 3; i++) p[i] += (v[i] += (a[i] * dt) / 2) * dt;
    a = pull();
    for (let i = 0; i < 3; i++) v[i] += (a[i] * dt) / 2;
    least = Math.min(least, size(p));
  }
  return { p, v, least };
}

it.each([
  ['a slow climb', [13_698, 0, 0], [-9000, 22_000, 3000], 9000, false],
  ['a fast crossing', [13_698, 0, 0], [30_000, 42_000, -8000], 3600, false],
  ['the long way round', [13_698, 0, 0], [4000, 17_000, 1500], 21_000, true],
  ['a pass low over the world', [20_000, 0, 0], [-16_000, 9000, 0], 4200, false],
] as [string, Vec3, Vec3, number, boolean][])('joins two places by %s', (_, a, b, seconds, long) => {
  const arc = arcBetween(a, b, seconds, mu, long)!;
  const end = coast(a, arc.leave, seconds);
  expect(size(end.p.map((x, i) => x - b[i]) as Vec3)).toBeLessThan(1);
  expect(size(end.v.map((x, i) => x - arc.arrive[i]) as Vec3)).toBeLessThan(1e-3);
  expect(end.least).toBeCloseTo(arc.lowest, -1);
});

it('has no answer straight through the middle', () => {
  expect(arcBetween([9000, 0, 0], [-12_000, 0, 0], 4000, mu)).toBeUndefined();
});
