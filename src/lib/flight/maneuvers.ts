import type { Vec3 } from '../astro/kepler';
import { G } from './controls';
import type { Course } from './navigation';
import { subtract, type Propagator, type State, type StepCache } from './propagator';
import { PORT_SECONDS, portAcceleration, type PortFrame } from './terminal';

export interface Maneuver {
  /** Centre of the burn as a fraction of the transfer's central interval. */
  at: number;
  seconds: number;
  g: number;
  /** Degrees from the transfer direction, positive towards ecliptic left. */
  angle: number;
}
export interface BurnPlan {
  /** Eighths of the initial orbit to wait. Omit for automatic alignment. */
  window?: number;
  assist?: boolean;
  /** Requested time from departure to arrival. Unset legs are solved at the drive limit. */
  duration?: number;
  /** Departure interval, including the port jets. Coast absorbs a moved cutoff. */
  burn?: number;
  /** Total braking time, including port jets. Omit for automatic capture. */
  brake?: number;
  /** Share of the flight with the engine on, from 0 to 1. At 1 she burns half
   * the way and brakes the other half. The flight time follows from it. */
  share?: number;
  nodes: Maneuver[];
}
export interface EngineArc {
  start: number;
  end: number;
  thrust: Vec3;
}
export interface Flyby {
  body: string;
  closest: number;
  altitude: number;
  turn: number;
  /** Unpowered fixes in the moving companion's frame, in km. */
  track: { elapsed: number; offset: Vec3 }[];
}
export const TURN = 60;
export const MAX_NODES = 3;
export const MIN_SHARE = 0.02;
export function burnLabel(course: Course, index: number) {
  return course.flyby && index === 0 ? 'Boost' : 'Burn ' + (index + 1 - Number(!!course.flyby));
}
const zero: Vec3 = [0, 0, 0];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (v: Vec3) => Math.hypot(...v);
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const unit = (v: Vec3) => scale(v, 1 / length(v));
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function companion(origin: string, target: string) {
  const other = origin === 'earth' ? 'moon' : origin === 'moon' ? 'earth' : undefined;
  return other !== target ? other : undefined;
}

// A burn across the belt at 0.05 G can take several days.
export const maxBurn = (drive: number) => 86400 / Math.min(1, drive);

export function validPlan(plan: BurnPlan, drive: number) {
  const w = plan.window;
  return (w === undefined || (Number.isInteger(w) && w >= 0 && w < 8)) &&
    (plan.duration === undefined || (plan.duration >= 600 && plan.duration <= 3650 * 86400)) &&
    (plan.burn === undefined || (plan.burn > 0 && plan.burn <= maxBurn(drive))) &&
    (plan.brake === undefined || (plan.brake > PORT_SECONDS && plan.brake <= maxBurn(drive))) &&
    (plan.share === undefined || (plan.share >= MIN_SHARE && plan.share <= 1 && !plan.assist && !plan.nodes.length &&
      plan.duration === undefined && plan.burn === undefined && plan.brake === undefined)) &&
    plan.nodes.length <= MAX_NODES && plan.nodes.every(n =>
      n.at >= 0.01 && n.at <= 0.99 && n.seconds >= 10 && n.seconds <= 1200 &&
      n.g >= 0.05 && n.g <= drive && Math.abs(n.angle) <= 180);
}

/** Fixed inertial directions throughout the solve, even if a burn straddles the join. */
export function maneuverArcs(nodes: Maneuver[], direction: Vec3, from: number, until: number) {
  const along = unit(direction);
  const left = unit(cross(Math.abs(along[2]) < 0.999 ? [0, 0, 1] : [1, 0, 0], along));
  return nodes.map(({ at, seconds, g, angle }) => {
    const mid = from + (until - from) * at;
    const a = angle * Math.PI / 180;
    const thrust = scale(add(scale(along, Math.cos(a)), scale(left, Math.sin(a))), g * G);
    return { start: mid - seconds / 2, end: mid + seconds / 2, thrust };
  }).sort((a, b) => a.start - b.start);
}

export function clearTurns(arcs: EngineArc[], cutoff: number, brake: number, drive: number) {
  return arcs.every((arc, i) => arc.start >= (i ? arcs[i - 1].end : cutoff) + TURN &&
    arc.end > arc.start && arc.end + 2 * TURN <= brake && length(arc.thrust) <= drive * G + 1e-10);
}

export function arcImpulse(arcs: EngineArc[] | undefined, t = Infinity) {
  return arcs?.reduce((sum, a) => sum + length(a.thrust) * Math.max(0, Math.min(t, a.end) - a.start), 0) ?? 0;
}

// An Earth–Moon flyby is a finite injection and an unpowered encounter.
// Solve to a transverse offset from the moving companion, then follow its
// gravity through closest approach. No impulse is granted at the encounter.
// Give a weaker drive time to finish injecting before the unpowered
// approach. Reuse this clock for ranking exits and replaying saved burns.
export const flybyApproach = (drive: number) => 8 * 3600 * Math.max(1, Math.sqrt(.2 / drive));
const exit = 2 * 3600;
const copy = (s: State): State => ({ ...s, position: [...s.position], velocity: [...s.velocity] });
interface Injection {
  cutoff: number;
  outbound: Vec3;
}

function propagate(gravity: Propagator, start: State, release: PortFrame, burn: Injection,
  cache: StepCache, approach: number, samples?: State[]) {
  const state = copy(start);
  gravity.seek(state.elapsed);
  const advance = (end: number, thrust: Vec3, step: number) => {
    while (end - state.elapsed > 1e-7) {
      gravity.step(state, Math.min(step, end - state.elapsed), ...thrust, cache);
      if (state.impact) return false;
      samples?.push(copy(state));
    }
    return true;
  };
  const encounter = start.elapsed + approach;
  if (!advance(start.elapsed + PORT_SECONDS, portAcceleration(release.outward), 8) ||
      !advance(burn.cutoff, burn.outbound, 30) ||
      !advance(encounter - 1800, zero, 120) || !advance(encounter, zero, 20) ||
      (samples && !advance(encounter + exit, zero, 30))) return null;
  return state;
}

export function flybyPath(gravity: Propagator, start: State, release: PortFrame, body: string,
  drive: number, saved?: Injection) {
  const approach = flybyApproach(drive);
  const index = gravity.layout.indexOf(body);
  const radius = gravity.layout.nodes[index].body.radiusKm;
  const cache: StepCache = new Map();
  const encounter = start.elapsed + approach;
  const velocity = gravity.velocity(index * 3, encounter);
  const centre = gravity.position(index * 3);
  const mean = scale(subtract(centre, start.position), 1 / approach);
  const relative = subtract(mean, velocity);
  let transverse = unit(cross([0, 0, 1], relative));
  // Pass behind the companion in its orbit around the Sun.
  if (dot(transverse, velocity) > 0) transverse = scale(transverse, -1);
  const target = add(centre, scale(transverse, radius * 2.5));
  const shot = (dv: Vec3) => ({
    cutoff: start.elapsed + PORT_SECONDS + length(dv) / (drive * G),
    outbound: scale(unit(dv), drive * G),
  });
  const aim = (burn: Injection) => {
    if (!(burn.cutoff > start.elapsed + PORT_SECONDS && burn.cutoff < encounter - 1800)) return null;
    return propagate(gravity, start, release, burn, cache, approach)?.position;
  };
  let injection = saved;
  if (!injection) {
    // Solve the three injection components, including gravity losses and
    // motion of the release orbit during the burn. Never brake at the waypoint.
    let dv = scale(subtract(mean, start.velocity), 1.05);
    for (let it = 0; it < 10; it++) {
      const burn = shot(dv);
      const point = aim(burn);
      if (!point) return null;
      const miss = subtract(target, point);
      if (length(miss) < 0.1) {
        injection = burn;
        break;
      }
      const cols: Vec3[] = [];
      const h = 0.0001;
      for (let j = 0; j < 3; j++) {
        const perturbed: Vec3 = [...dv];
        perturbed[j] += h;
        const p = aim(shot(perturbed));
        if (!p) return null;
        cols.push(scale(subtract(p, point), 1 / h));
      }
      const [x, y, z] = cols;
      const det = dot(x, cross(y, z));
      if (Math.abs(det) < 1e-9) return null;
      dv = add(dv, scale([dot(miss, cross(y, z)), dot(miss, cross(z, x)), dot(miss, cross(x, y))], 1 / det));
    }
  }
  if (!injection || injection.cutoff >= encounter - 1800) return null;
  const samples: State[] = [];
  const end = propagate(gravity, start, release, injection, cache, approach, samples);
  if (!end) return null;
  let altitude = Infinity, closest = 0;
  const track: Flyby['track'] = [];
  for (const point of samples) {
    if (point.elapsed < encounter - exit) continue;
    gravity.seek(point.elapsed);
    const offset = subtract(point.position, gravity.position(index * 3));
    track.push({ elapsed: point.elapsed, offset });
    const height = length(offset) - radius;
    if (height < altitude) {
      closest = point.elapsed;
      altitude = height;
    }
  }
  if (Math.abs(closest - encounter) > 900 || altitude < 100 || altitude > 2 * radius) return null;
  const entry = samples.find(p => p.elapsed >= encounter - exit)!;
  const relativeAt = (p: State) => unit(subtract(p.velocity, gravity.velocity(index * 3, p.elapsed)));
  const turn = Math.acos(Math.max(-1, Math.min(1, dot(relativeAt(entry), relativeAt(end))))) * 180 / Math.PI;
  return { ...injection, samples, end, flyby: { body, closest, altitude, turn, track } };
}
