import { TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';

/**
 * What the helm reads off a ship or a station before she is flown at it: how
 * the two orbits lie to each other, how far the other stands off her plane,
 * and how near the two come if nothing is done.
 */

/** How far the helm looks for ships and stations to fly to, in km. */
export const HELM_HORIZON_KM = 1_000_000;
/** Two planes closer than this are one plane to the helm, in degrees. */
export const PLANE_SAME = 0.05;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const unit = (a: Vec3) => {
  const n = size(a);
  return n > 1e-12 ? times(a, 1 / n) : undefined;
};

/** The plane an orbit lies in, as the direction it turns about. Nothing for
 * a ship that stands still or falls straight at the world. */
export const planeOf = (r: Vec3, v: Vec3) => unit(cross(r, v));

export interface PlaneGap {
  /** Degrees between the two planes: 0 is the same way round, 180 the other way. */
  inclination: number;
  /** Where the other orbit climbs through hers, as a direction from the
   * world. Nothing where the two planes are as good as one. */
  node?: Vec3;
}

/** How another orbit about the same world lies to hers. */
export function planeGap(own: Vec3, other: Vec3): PlaneGap {
  const inclination = (Math.acos(Math.max(-1, Math.min(1, dot(own, other)))) * 180) / Math.PI;
  const apart = inclination > PLANE_SAME && inclination < 180 - PLANE_SAME;
  return { inclination, node: apart ? unit(cross(own, other)) : undefined };
}

/** How far a place stands off a plane through the world, in km. Above is the
 * side the orbit turns about. */
export const heightAbove = (at: Vec3, plane: Vec3) => dot(at, plane);

/** The place in the plane straight under it. */
export function footOn(at: Vec3, plane: Vec3): Vec3 {
  const h = dot(at, plane);
  return [at[0] - plane[0] * h, at[1] - plane[1] * h, at[2] - plane[2] * h];
}

/** A place on a circle about a world: where it is, the same a quarter turn
 * on, and how long it takes round, in km and seconds. */
export interface Circle {
  offset: Vec3;
  tangent: Vec3;
  period: number;
}

/** Where it is on its circle that many seconds from now. */
export function circleAt(circle: Circle, seconds: number): Vec3 {
  const a = (TAU * seconds) / circle.period;
  const c = Math.cos(a),
    s = Math.sin(a);
  return circle.offset.map((x, i) => x * c + circle.tangent[i] * s) as Vec3;
}

/** The circle a ship keeps that goes round at this distance and speed. */
export function circleOf(r: Vec3, v: Vec3): Circle | undefined {
  const radius = size(r),
    speed = size(v);
  if (!(radius > 0) || !(speed > 1e-9)) return;
  return { offset: r, tangent: times(v, radius / speed), period: (TAU * radius) / speed };
}

/** The whole of it, closed, for a chart. */
export const circlePoints = (circle: Circle, steps = 72) =>
  Array.from({ length: steps + 1 }, (_, i) => circleAt(circle, (circle.period * i) / steps));

export interface Approach {
  /** When they are nearest, on the clock the way ahead was timed by. */
  elapsed: number;
  range: number;
  /** Where she is then, and where the other is. */
  at: Vec3;
  other: Vec3;
}

/**
 * The nearest she comes to something along the way ahead of her. `fixes` are
 * the times she is at each of `own`, rising; `other` says where the other is
 * at a time. Between two fixes she is taken to go straight.
 */
export function closestApproach(
  fixes: readonly number[],
  own: readonly Vec3[],
  other: (elapsed: number) => Vec3,
): Approach | undefined {
  const count = Math.min(fixes.length, own.length);
  if (!count) return;
  const along = (elapsed: number): Vec3 => {
    let i = 1;
    while (i < count - 1 && fixes[i] < elapsed) i++;
    if (count === 1) return own[0];
    const a = fixes[i - 1],
      b = fixes[i];
    const t = b > a ? Math.max(0, Math.min(1, (elapsed - a) / (b - a))) : 0;
    return own[i - 1].map((x, j) => x + (own[i][j] - x) * t) as Vec3;
  };
  const apart = (elapsed: number) => {
    const at = along(elapsed),
      there = other(elapsed);
    return { at, other: there, range: size([there[0] - at[0], there[1] - at[1], there[2] - at[2]]) };
  };
  let best = 0,
    least = Infinity;
  for (let i = 0; i < count; i++) {
    const { range } = apart(fixes[i]);
    if (range < least) {
      least = range;
      best = i;
    }
  }
  // Close in on it between the fixes either side.
  let low = fixes[Math.max(0, best - 1)],
    high = fixes[Math.min(count - 1, best + 1)];
  for (let i = 0; i < 40 && high - low > 1e-3; i++) {
    const a = low + (high - low) / 3,
      b = high - (high - low) / 3;
    if (apart(a).range < apart(b).range) high = b;
    else low = a;
  }
  const elapsed = (low + high) / 2;
  const found = apart(elapsed);
  return found.range <= least ? { elapsed, ...found } : { elapsed: fixes[best], ...apart(fixes[best]) };
}

/** How far above or below her plane something lies as she looks at it, in degrees. */
export function elevationOf(apart: Vec3, plane: Vec3) {
  const range = size(apart);
  return range > 0 ? (Math.asin(Math.max(-1, Math.min(1, dot(apart, plane) / range))) * 180) / Math.PI : 0;
}
