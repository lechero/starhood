import type { Vec3 } from '../astro/kepler';
import type { Fix, Trail } from './history';
import { subtract, type Propagator } from './propagator';

export const FORECAST_LIMIT = 5400;
export const SEPARATIONS = [1000, 3000, 6000] as const;

export interface Prediction {
  time: number;
  span: number;
  position: Vec3;
  angular: number;
  radial: number;
  vertical: number;
  speed: number;
}

// Measure drift and turn in the observer's chart frame. Only uninterrupted,
// timestamped reports can establish motion. Ignore nearly coincident frames.
export function estimate(trail: Trail | undefined, live: boolean, local: (fix: Fix) => Vec3): Prediction | null {
  if (!live || !trail) return null;
  const { latest, samples } = trail;
  let previous: Fix | undefined;
  for (let i = samples.length - 1; i >= 0; i--) {
    const point = samples[i],
      age = latest.time - point.time;
    if (point.section !== latest.section || age > 180) break;
    if (age >= 5) previous = point;
    if (age >= 45) break;
  }
  if (!previous) return null;
  const position = local(latest),
    [x, y, z] = position;
  const [a, b, c] = local(previous);
  const span = latest.time - previous.time,
    r = Math.hypot(x, y);
  const angle = Math.atan2(a * y - b * x, a * x + b * y);
  if (r < 1 || Math.hypot(a, b) < 1 || Math.abs(angle) > Math.PI * 0.8) return null;
  const angular = angle / span,
    radial = (r - Math.hypot(a, b)) / span,
    vertical = (z - c) / span;
  const speed = Math.hypot(angular * r, radial, vertical);
  if (!Number.isFinite(speed)) return null;
  return { time: latest.time, span, position, angular, radial, vertical, speed };
}

export function orbitalEstimate(trail: Trail, live: boolean, g: Propagator, body: number) {
  return estimate(trail, live, (fix) => {
    if (g.layout.nodes[body].body.id === 'earth') return subtract(fix.position, fix.earthAtFix);
    g.seek(fix.time);
    return subtract(fix.position, g.position(body * 3));
  });
}

export function predict(track: Prediction, seconds: number): Vec3 {
  const [x, y, z] = track.position;
  const r = Math.hypot(x, y) + seconds * track.radial;
  const angle = Math.atan2(y, x) + seconds * track.angular;
  return [r * Math.cos(angle), r * Math.sin(angle), z + seconds * track.vertical];
}

// Offset along the target's orbit by the requested chord distance. Positive
// offsets lead the contact. Negative offsets place a group behind it.
export function meetingPoint(track: Prediction, seconds: number, separation: number): Vec3 | null {
  const p = predict(track, seconds);
  const radius = Math.hypot(track.position[0], track.position[1]) + seconds * track.radial;
  if (radius < 1 || Math.abs(separation) > 2 * radius) return null;
  const theta = 2 * Math.asin(separation / (2 * Math.hypot(p[0], p[1]))) * (Math.sign(track.angular) || 1);
  return [p[0] * Math.cos(theta) - p[1] * Math.sin(theta), p[0] * Math.sin(theta) + p[1] * Math.cos(theta), p[2]];
}

export function forecastPath(track: Prediction, seconds: number, count = 36) {
  return Array.from({ length: count + 1 }, (_, i) => predict(track, (seconds * i) / count));
}
