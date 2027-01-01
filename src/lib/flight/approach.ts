import { equatorBasis } from '../astro/frames';
import type { Vec3 } from '../astro/kepler';
import type { Body } from '../astro/types';
import { subtract, type Propagator, type State } from './propagator';

export type Approach = { kind: 'match' } | OrbitApproach;
export const TRAIL_KM = 10;
export const FLYBY_ENTRY = -Math.PI / 3;

export const approachNames = { match: 'Match orbit', orbit: 'Orbit', sling: 'Flyby entry' };

/** Speed is a multiple of the circular speed at periapsis. This keeps
 * the requested low point fixed when changing altitude or destination. */
export interface OrbitApproach {
  kind: 'orbit' | 'sling';
  altitude: number;
  speed: number;
  retrograde: boolean;
}

export function approachLimits(body: Body, kind: OrbitApproach['kind']) {
  const r = body.radiusKm;
  // Round a balance point there is no ground to keep off, only the stations.
  const wide = body.haloKm;
  return {
    low: wide ? wide / 2 : Math.ceil(Math.max(0.06 * r, (body.rings?.outerKm ?? 0) * 1.1 - r, 10)),
    high: wide ? wide * 3 : Math.ceil(3 * r),
    min: kind === 'orbit' ? 1 : 1.45,
    max: kind === 'orbit' ? 1.25 : 2.5,
  };
}

export function encounter(body: Body, mu: number, a: OrbitApproach) {
  const { low, high, min, max } = approachLimits(body, a.kind);
  if (!(mu > 0 && a.altitude >= low && a.altitude <= high && a.speed >= min && a.speed <= max) ||
      !['orbit', 'sling'].includes(a.kind) || typeof a.retrograde !== 'boolean')
    throw new Error('Check the approach altitude and speed.');
  const radius = body.radiusKm + a.altitude;
  const circular = Math.sqrt(mu / radius);
  const eccentricity = a.speed ** 2 - 1;
  return {
    radius, circular, eccentricity, speed: a.speed * circular,
    apoapsis: eccentricity < 1 ? radius * (1 + eccentricity) / (1 - eccentricity) - body.radiusKm : Infinity,
    turn: eccentricity > 1 ? 2 * Math.asin(1 / eccentricity) * 180 / Math.PI : 0,
  };
}

/** The powered transfer ends at periapsis for capture, or 60° before it
 * on the inbound hyperbola. After that the live n-body integrator takes
 * over. Resolve the requested conic in the same equator as the stations. */
export function approachAt(g: Propagator, target: string, a: OrbitApproach, start: State, elapsed: number, local: boolean) {
  const i = g.layout.indexOf(target);
  const { body, axis } = g.layout.nodes[i];
  const { radius, speed, eccentricity: e } = encounter(body, g.mu[i], a);
  const [x, y] = equatorBasis(axis);
  const dot = (v: Vec3, w: Vec3) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2];
  const dt = elapsed - start.elapsed;
  const sign = a.retrograde ? -1 : 1;
  const f = a.kind === 'sling' ? FLYBY_ENTRY : 0;
  const velocity = g.velocity(i * 3, elapsed);
  const centre = g.position(i * 3);
  if (local) g.seek(start.elapsed);
  const from = local ? subtract(start.position, g.position(i * 3))
    : subtract(start.position, centre).map((v, j) => v + dt * velocity[j]) as Vec3;
  // Aim for the facing hemisphere. A local change leads the ship along
  // its orbit to avoid spending fuel stopping and reversing over the pole.
  const lead = local ? Math.min(1.75, dt * Math.sqrt(g.mu[i] / ((Math.hypot(...from) + radius) / 2) ** 3)) : 0;
  const angle = Math.atan2(dot(from, y), dot(from, x)) + sign * (lead - f);
  const c = Math.cos(angle), s = Math.sin(angle);
  const r = radius * (1 + e) / (1 + e * Math.cos(f));
  const position: Vec3 = [...centre], v: Vec3 = [...velocity];
  for (let j = 0; j < 3; j++) {
    const p = c * x[j] + s * y[j], q = sign * (-s * x[j] + c * y[j]);
    position[j] += r * (Math.cos(f) * p + Math.sin(f) * q);
    v[j] += speed / (1 + e) * (-Math.sin(f) * p + (e + Math.cos(f)) * q);
  }
  return {
    state: { elapsed, impact: null, position, velocity: v },
    altitude: r - body.radiusKm,
    orbitSpeed: Math.hypot(...subtract(v, velocity)),
    longitude: ((angle + sign * f) * 180 / Math.PI + 720) % 360,
  };
}
