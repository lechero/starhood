import type { Vec3 } from '../astro/kepler';
import { airKm } from './ranges';

// The one test for whether a world stands in the way. Heat, radar, radio,
// slugs and missiles all go by it, for both sides and on every board. Units
// are whatever the caller uses, as long as all three arguments share them.

/** How far from a world's centre a line of sight has to pass, in km. */
export const sightRadius = (body: { id: string; radiusKm: number }) => body.radiusKm + (airKm[body.id] ?? 0);

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Closest the straight line from `a` to `b` comes to the centre. */
export function clearance(a: Vec3, b: Vec3) {
  const line: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = dot(line, line);
  const along = length > 0 ? Math.min(1, Math.max(0, -dot(a, line) / length)) : 0;
  return Math.hypot(a[0] + line[0] * along, a[1] + line[1] * along, a[2] + line[2] * along);
}

/** Whether a world of this radius stands between two points about its centre. */
export function shadowed(a: Vec3, b: Vec3, radius: number) {
  if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) return false;
  return clearance(a, b) < radius;
}

/** Degrees above the horizon at which a site on the surface sees a point. */
export function elevation(site: Vec3, point: Vec3) {
  const line: Vec3 = [point[0] - site[0], point[1] - site[1], point[2] - site[2]];
  const sine = dot(site, line) / Math.max(1e-12, Math.hypot(...site) * Math.hypot(...line));
  return (Math.asin(Math.min(1, Math.max(-1, sine))) * 180) / Math.PI;
}

export interface Window {
  from: number;
  to: number;
  clear: boolean;
}
/** Split a span of time into clear and masked stretches. `clear` is sampled
 * every `step` seconds and each change is then narrowed to a second. */
export function windows(clear: (time: number) => boolean, from: number, to: number, step: number): Window[] {
  const spans: Window[] = [];
  let open: Window = { from, to, clear: clear(from) };
  for (let t = from; t < to; ) {
    const next = Math.min(to, t + step);
    if (clear(next) !== open.clear) {
      let low = t,
        high = next;
      while (high - low > 1) {
        const mid = (low + high) / 2;
        if (clear(mid) === open.clear) low = mid;
        else high = mid;
      }
      spans.push({ ...open, to: high });
      open = { from: high, to, clear: !open.clear };
    }
    t = next;
  }
  return [...spans, open];
}
