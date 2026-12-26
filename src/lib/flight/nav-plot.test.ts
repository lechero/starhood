import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import {
  HELM_HORIZON_KM,
  circleAt,
  circleOf,
  circlePoints,
  closestApproach,
  elevationOf,
  footOn,
  heightAbove,
  planeGap,
  planeOf,
} from './nav-plot';

const tilt = (degrees: number): Vec3 => {
  const a = (degrees * Math.PI) / 180;
  return [0, -Math.sin(a), Math.cos(a)];
};

describe('how two orbits lie to each other', () => {
  it('looks a million km round her', () => {
    expect(HELM_HORIZON_KM).toBe(1_000_000);
  });

  it('reads the plane of an orbit from where she is and how she moves', () => {
    expect(planeOf([7000, 0, 0], [0, 7.5, 0])![2]).toBeCloseTo(1, 12);
    expect(planeOf([7000, 0, 0], [0, -7.5, 0])![2]).toBeCloseTo(-1, 12);
    expect(planeOf([7000, 0, 0], [-3, 0, 0])).toBeUndefined();
  });

  it('measures the angle between two planes', () => {
    expect(planeGap([0, 0, 1], tilt(28.5)).inclination).toBeCloseTo(28.5, 9);
    expect(planeGap([0, 0, 1], [0, 0, -1]).inclination).toBeCloseTo(180, 9);
  });

  it('finds where the other orbit climbs through hers', () => {
    const { node } = planeGap([0, 0, 1], tilt(30));
    expect(node![0]).toBeCloseTo(1, 12);
    expect(node![1]).toBeCloseTo(0, 12);
    // A ship on the tilted orbit is at the node going up through her plane.
    const other = tilt(30);
    const going: Vec3 = [
      other[1] * node![2] - other[2] * node![1],
      other[2] * node![0] - other[0] * node![2],
      other[0] * node![1] - other[1] * node![0],
    ];
    expect(going[2]).toBeGreaterThan(0);
  });

  it('gives no node for two planes that are as good as one', () => {
    expect(planeGap([0, 0, 1], tilt(0.01)).node).toBeUndefined();
    expect(planeGap([0, 0, 1], tilt(179.99)).node).toBeUndefined();
    expect(planeGap([0, 0, 1], tilt(1)).node).toBeDefined();
  });

  it('says how far a place stands off her plane, and what lies under it', () => {
    expect(heightAbove([100, 200, 340], [0, 0, 1])).toBe(340);
    expect(heightAbove([100, 200, -90], [0, 0, 1])).toBe(-90);
    expect(footOn([100, 200, 340], [0, 0, 1])).toEqual([100, 200, 0]);
  });

  it('reads how high something lies as she looks at it', () => {
    expect(elevationOf([100, 0, 100], [0, 0, 1])).toBeCloseTo(45, 9);
    expect(elevationOf([100, 0, -100], [0, 0, 1])).toBeCloseTo(-45, 9);
    expect(elevationOf([0, 0, 0], [0, 0, 1])).toBe(0);
  });
});

describe('a circle about a world', () => {
  const circle = circleOf([10000, 0, 0], [0, 5, 0])!;

  it('takes once round as long as its size and speed say', () => {
    expect(circle.period).toBeCloseTo((2 * Math.PI * 10000) / 5, 9);
    expect(circleOf([10000, 0, 0], [0, 0, 0])).toBeUndefined();
  });

  it('is a quarter of the way round after a quarter of the time', () => {
    const [x, y, z] = circleAt(circle, circle.period / 4);
    expect(x).toBeCloseTo(0, 6);
    expect(y).toBeCloseTo(10000, 6);
    expect(z).toBeCloseTo(0, 6);
  });

  it('closes on itself for a chart', () => {
    const points = circlePoints(circle, 36);
    expect(points).toHaveLength(37);
    expect(points[36][0]).toBeCloseTo(points[0][0], 6);
    expect(points[36][1]).toBeCloseTo(points[0][1], 6);
    for (const p of points) expect(Math.hypot(...p)).toBeCloseTo(10000, 6);
  });
});

describe('the nearest she comes', () => {
  it('finds the pass between two fixes of a straight run', () => {
    // She runs along x at 1 km/s, and the other stands 30 km off the line at x = 455.
    const fixes = Array.from({ length: 11 }, (_, i) => i * 100);
    const own = fixes.map((t): Vec3 => [t, 0, 0]);
    const pass = closestApproach(fixes, own, () => [455, 30, 0])!;
    expect(pass.elapsed).toBeCloseTo(455, 1);
    expect(pass.range).toBeCloseTo(30, 3);
    expect(pass.at[0]).toBeCloseTo(455, 1);
    expect(pass.other).toEqual([455, 30, 0]);
  });

  it('follows the other round its circle', () => {
    // Both go round the same circle, the other a sixth of a turn ahead and slower.
    const mine = circleOf([10000, 0, 0], [0, 5, 0])!;
    const a = Math.PI / 3;
    const theirs = circleOf([10000 * Math.cos(a), 10000 * Math.sin(a), 0], [-4 * Math.sin(a), 4 * Math.cos(a), 0])!;
    const fixes = Array.from({ length: 200 }, (_, i) => (mine.period * i) / 199);
    const own = fixes.map((t) => circleAt(mine, t));
    const pass = closestApproach(fixes, own, (t) => circleAt(theirs, t))!;
    // She gains a fifth of her own rate on it, so a sixth of a turn takes five sixths of her round.
    expect(pass.elapsed / mine.period).toBeCloseTo(5 / 6, 2);
    expect(pass.range).toBeLessThan(40);
  });

  it('says now when they only draw apart', () => {
    const fixes = [0, 100, 200];
    const own = fixes.map((t): Vec3 => [t, 0, 0]);
    const pass = closestApproach(fixes, own, (t) => [-50 - t, 0, 0])!;
    expect(pass.elapsed).toBeCloseTo(0, 2);
    expect(pass.range).toBeCloseTo(50, 2);
  });

  it('has nothing to say without a way ahead', () => {
    expect(closestApproach([], [], () => [0, 0, 0])).toBeUndefined();
  });
});
