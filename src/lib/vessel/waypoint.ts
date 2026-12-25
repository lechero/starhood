import type { Vec3 } from '../astro/kepler';
import { subtract, type Propagator, type State } from '../flight/propagator';
import { hullDrives } from '../flight/ranges';

// What Vigil holds with full tanks, in m/s. A save writes it beside what she
// has left. One from before battles at true distances does not, and counts
// against the smaller tanks she had then: she keeps the same share of them.
export const ESCORT_TANK = 1000 * hullDrives.vigil.deltaV;
const FORMER_TANK = 1750;
export function escortReserve(deltaV: number, tank = deltaV > FORMER_TANK ? ESCORT_TANK : FORMER_TANK) {
  return tank === ESCORT_TANK ? deltaV : Math.min(1, deltaV / tank) * ESCORT_TANK;
}

// A station-keeping assignment in the host's non-rotating axes, in km.
// The normal fleet orbit keeps running while the ship is away. Recall
// meets it at the future fix, without changing its phase or inclination.
export type Waypoint = {
  hull: string;
  host: string;
  start: number;
  end: number;
  from: Vec3;
  to: Vec3;
  arc: boolean;
  ramp: number;
  burn: number;
  reserve: number;
  returning: boolean;
  // What Vigil has left for a fight, in m/s, and the full tanks it is out of.
  escortDeltaV?: number;
  escortTank?: number;
};

const norm = (v: Vec3) => Math.hypot(...v);
const scale = (v: Vec3, n: number) => v.map((x) => x * n) as Vec3;
const dot = (a: Vec3, b: Vec3) => a.reduce((s, x, i) => s + x * b[i], 0);
const unit = (v: Vec3) => scale(v, 1 / norm(v));
function path(from: Vec3, to: Vec3, arc: boolean) {
  const d = subtract(to, from);
  if (!arc) return { length: norm(d), point: (t: number) => from.map((x, i) => x + t * d[i]) as Vec3 };
  // Where a chord would cross the primary, turn around it. Vary the
  // radius monotonically, so both endpoints bound the closest approach.
  const a = unit(from),
    b = unit(to);
  const c = Math.max(-1, Math.min(1, dot(a, b)));
  const angle = Math.acos(c);
  const across = subtract(b, scale(a, c));
  const axis: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const v = unit(norm(across) > 1e-10 ? across : subtract(axis, scale(a, dot(a, axis))));
  const r = norm(from),
    change = norm(to) - r;
  return {
    length: Math.hypot(change, angle * Math.max(r, norm(to))),
    point(t: number) {
      return a.map((x, i) => (r + t * change) * (x * Math.cos(t * angle) + v[i] * Math.sin(t * angle))) as Vec3;
    },
  };
}

export function waypointPlan(
  hull: string,
  host: string,
  now: number,
  from: Vec3,
  to: Vec3,
  radius: number,
  drive: { g: number; deltaV: number },
  previous?: Waypoint,
  returning = false,
): Waypoint | string {
  if (![...from, ...to, now, drive.g, drive.deltaV].every(Number.isFinite) || !(drive.g > 0)) return 'Invalid course';
  if (norm(to) <= radius || norm(from) <= radius) return 'Choose a destination above the surface';
  const d = subtract(to, from);
  if (norm(d) < 0.001) return 'Already at this position';
  const closest = Math.max(0, Math.min(1, -dot(from, d) / dot(d, d)));
  const arc = norm(from.map((v, i) => v + closest * d[i]) as Vec3) < radius * 1.02;
  const length = path(from, to, arc).length;
  // A pair of equal burns and a coast. Allow a return from station even
  // if no uncommitted propellant remains. The voyage clock times both legs.
  const g = drive.g * 0.00980665;
  const available = returning ? (previous?.reserve ?? 0) : drive.deltaV;
  const peak = Math.min(3, Math.sqrt(g * length), available / (previous ? 2 : 4));
  if (peak < 0.001) return 'Insufficient manoeuvring reserve';
  const ramp = peak / g;
  const end = now + length / peak + ramp;
  const reserve = previous?.reserve ?? 2 * peak;
  return {
    hull,
    host,
    start: now,
    end,
    from,
    to,
    arc,
    ramp,
    burn: returning ? 0 : 2 * peak + (previous ? 0 : reserve),
    reserve,
    returning,
  };
}

export function waypointAt(plan: Waypoint, now: number): Vec3 {
  if (now <= plan.start) return plan.from;
  if (now >= plan.end) return plan.to;
  const t = now - plan.start,
    left = plan.end - now,
    total = plan.end - plan.start - plan.ramp;
  const travel =
    t < plan.ramp
      ? (t * t) / (2 * plan.ramp)
      : left < plan.ramp
        ? total - (left * left) / (2 * plan.ramp)
        : t - plan.ramp / 2;
  return path(plan.from, plan.to, plan.arc).point(travel / total);
}

export function waypointVelocity(plan: Waypoint, now: number): Vec3 {
  if (now <= plan.start || now >= plan.end) return [0, 0, 0];
  return subtract(waypointAt(plan, now + 0.5), waypointAt(plan, now - 0.5));
}

// Keep the voyage and the tactical frame on the same host-relative track.
export function waypointState(plan: Waypoint, elapsed: number, gravity: Propagator): State {
  const index = gravity.layout.indexOf(plan.host) * 3;
  const velocity = gravity.velocity(index, elapsed);
  const position = gravity.position(index);
  const offset = waypointAt(plan, elapsed);
  const drift = waypointVelocity(plan, elapsed);
  for (let i = 0; i < 3; i++) {
    position[i] += offset[i];
    velocity[i] += drift[i];
  }
  return { position, velocity, elapsed, impact: null };
}
