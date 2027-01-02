import type { Vec3 } from '../../lib/astro/kepler';

/** The same point on both sides of a middle line. */
export const pair = (x: number, y: number, z: number, spacing: number): Vec3[] =>
  [-1, 1].map((side) => [x, y + side * spacing, z]);
