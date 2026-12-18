import { J2000, SECONDS_PER_DAY, TAU } from '../astro/constants';
import { equatorBasis } from '../astro/frames';
import type { Vec3 } from '../astro/kepler';
import type { Body, StarSystem } from '../astro/types';
import { G, MAX_THRUST, launchable } from './controls';
import { Propagator, type State, subtract } from './propagator';

export interface Order {
  epoch: number;
  state: State;
  origin: string;
  target: string;
  drive: number;
  /** A delay is safe only while still in the starting orbit. */
  parkingPeriod?: number;
  /** Fixed longitude of the ship when already matched to a rotating station. */
  stationLongitude?: number;
}

export type Waypoint = Pick<State, 'elapsed' | 'position' | 'velocity'>;

export interface Course {
  origin: string;
  target: string;
  drive: number;
  departure: number;
  flip: number;
  brake: number;
  arrival: number;
  outbound: Vec3;
  inbound: Vec3;
  samples: Waypoint[];
  /** Body paths at each sample, in the same inertial coordinates as the ship. */
  targetPath: Vec3[];
  earthPath: Vec3[];
  altitude: number;
  spinSpeed: number;
  longitude: number;
  peakSpeed: number;
}

export type Result = { course: Course } | { error: string };
export const FLIP_SECONDS = 60;
export const norm = (v: Vec3) => Math.hypot(...v);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const copy = (s: State): State => ({ ...s, position: [...s.position], velocity: [...s.velocity] });
export const stationRadius = (body: Body) => Math.max(2.15 * body.radiusKm, (body.rings?.outerKm ?? 0) * 1.2);

/** Choose the nearest of eight co-rotating high stations. The pole already
 * includes the sign of retrograde spin. The prime meridian is illustrative. */
export function stationAt(gravity: Propagator, id: string, elapsed: number, from: Vec3, fixedLongitude?: number) {
  const index = gravity.layout.indexOf(id);
  const { body, axis } = gravity.layout.nodes[index];
  const [x, y] = equatorBasis(axis);
  const speed = body.rotationHours ? TAU / (3600 * Math.abs(body.rotationHours)) : 0;
  const radius = stationRadius(body);
  const phase = ((gravity.epoch - J2000) * SECONDS_PER_DAY + elapsed) * speed;
  gravity.seek(elapsed);
  const centre = gravity.position(3 * index);
  const approach = subtract(from, centre);
  const step = TAU / 8;
  const longitude =
    fixedLongitude === undefined
      ? Math.round((Math.atan2(dot(approach, y), dot(approach, x)) - phase) / step) * step
      : (fixedLongitude / 45) * step;
  const angle = phase + longitude;
  const c = radius * Math.cos(angle);
  const s = radius * Math.sin(angle);
  const position = add(centre, add(scale(x, c), scale(y, s)));
  const velocity = add(gravity.velocity(3 * index, elapsed), add(scale(x, -s * speed), scale(y, c * speed)));
  return {
    state: { elapsed, position, velocity, impact: null } satisfies State,
    altitude: radius - body.radiusKm,
    spinSpeed: radius * speed,
    longitude: (((Math.round(longitude / step) % 8) + 8) % 8) * 45,
  };
}

/** Integrate from either end to the middle of the unpowered turn. Short steps
 * near the endpoints resolve steep gravity gradients. The same schedule on
 * each iteration makes the shooting residual smooth. */
function halfArc(gravity: Propagator, start: State, middle: number, thrust: Vec3, samples?: State[]) {
  const state = copy(start);
  gravity.seek(start.elapsed);
  const direction = Math.sign(middle - start.elapsed);
  const cutoff = middle - (direction * FLIP_SECONDS) / 2;
  const maxStep = Math.abs(cutoff - start.elapsed) / 160;
  let step = 6;
  while ((cutoff - state.elapsed) * direction > 1e-7) {
    const dt = Math.min(step, maxStep, Math.abs(cutoff - state.elapsed));
    gravity.step(state, direction * dt, ...thrust);
    if (state.impact) return null;
    samples?.push(copy(state));
    step *= 1.07;
  }
  gravity.step(state, middle - state.elapsed);
  if (state.impact) return null;
  samples?.push(copy(state));
  return state;
}

/** Solve for two sustained engine vectors. In free space these corrections
 * close the position and velocity gaps in one iteration. Shooting from both
 * ends keeps the target's gravity well on the correct side of the solution. */
function solve(gravity: Propagator, start: State, end: State, split: number) {
  const powered = end.elapsed - start.elapsed - FLIP_SECONDS;
  const first = powered * split;
  const last = powered - first;
  const middle = start.elapsed + first + FLIP_SECONDS / 2;
  const leftArm = (first + FLIP_SECONDS) / 2;
  const rightArm = (last + FLIP_SECONDS) / 2;
  let outbound: Vec3 = [0, 0, 0];
  let inbound: Vec3 = [0, 0, 0];
  let left: Waypoint = { ...start, position: add(start.position, scale(start.velocity, middle - start.elapsed)) };
  let right: Waypoint = { ...end, position: add(end.position, scale(end.velocity, middle - end.elapsed)) };
  for (let i = 0; i < 16; i++) {
    const dv = subtract(right.velocity, left.velocity);
    const dp = subtract(right.position, left.position);
    // Each burn changes velocity by a*t. Its contribution to midpoint
    // displacement is that change times the arm from burn centre to flip.
    outbound = add(outbound, scale(add(dp, scale(dv, rightArm)), 1 / (first * (leftArm + rightArm))));
    inbound = add(inbound, scale(subtract(scale(dv, leftArm), dp), 1 / (last * (leftArm + rightArm))));
    const a = halfArc(gravity, start, middle, outbound);
    const b = halfArc(gravity, end, middle, inbound);
    if (!a || !b) return null;
    if (norm(subtract(a.position, b.position)) < 0.001 && norm(subtract(a.velocity, b.velocity)) < 1e-8)
      return { outbound, inbound, middle };
    left = a;
    right = b;
  }
  return null;
}

function attempt(gravity: Propagator, order: Order, start: State, coast: State[]): Course | null {
  const { origin, target, drive } = order;
  const limit = drive * G;
  const offset = gravity.layout.indexOf(target) * 3;
  gravity.seek(start.elapsed);
  const delta = subtract(gravity.position(offset), start.position);
  const relative = subtract(start.velocity, gravity.velocity(offset, start.elapsed));
  const range = norm(delta);
  let split = 0.5;
  let duration = 2 * Math.sqrt(range / limit) + norm(relative) / limit + FLIP_SECONDS;
  if (!order.parkingPeriod && order.stationLongitude === undefined) {
    // When replanning in transit, the ship may already have most of the
    // speed it needs. Estimate unequal burn times along the line of sight.
    const closing = dot(relative, delta) / range;
    const turn = (limit * FLIP_SECONDS) / 2;
    const peak = Math.sqrt(range * limit + closing ** 2 / 2 + turn ** 2) - turn;
    if (peak <= closing) return null;
    duration = (2 * peak - closing) / limit + FLIP_SECONDS;
    split = (peak - closing) / (2 * peak - closing);
  }
  for (let pass = 0; pass < 6; pass++) {
    const arrival = start.elapsed + duration;
    const { state: end, altitude, spinSpeed, longitude } = stationAt(gravity, target, arrival, start.position);
    const solution = solve(gravity, start, end, split);
    if (!solution) return null;
    const { outbound, inbound, middle } = solution;
    const ratio = Math.max(norm(outbound), norm(inbound)) / limit;
    if (ratio > 1 || (pass === 0 && ratio < 0.94)) {
      duration *= Math.sqrt(ratio / 0.985);
      continue;
    }
    // A turn must switch to an opposing burn. Do not silently substitute
    // two braking burns or fly through the destination and double back.
    if (dot(outbound, inbound) >= 0 || dot(inbound, delta) >= 0) return null;
    const samples = [...coast];
    const reverse = [end];
    if (!halfArc(gravity, start, middle, outbound, samples) || !halfArc(gravity, end, middle, inbound, reverse))
      return null;
    reverse.pop(); // both arcs share the same midpoint
    samples.push(...reverse.reverse());
    const targetPath: Vec3[] = [];
    const earthPath: Vec3[] = [];
    const earth = gravity.layout.indexOf('earth') * 3;
    let peakSpeed = 0;
    for (const point of samples) {
      gravity.seek(point.elapsed);
      targetPath.push(gravity.position(offset));
      earthPath.push(gravity.position(earth));
      peakSpeed = Math.max(peakSpeed, norm(point.velocity));
    }
    return {
      origin,
      target,
      drive,
      departure: start.elapsed,
      flip: middle - FLIP_SECONDS / 2,
      brake: middle + FLIP_SECONDS / 2,
      arrival,
      outbound,
      inbound,
      samples,
      targetPath,
      earthPath,
      altitude,
      spinSpeed,
      longitude,
      peakSpeed,
    };
  }
  return null;
}

export function planCourse(system: StarSystem, order: Order): Course {
  const { epoch, state, target, drive, origin, parkingPeriod } = order;
  const destination = system.bodies.find((body) => body.id === target);
  if (!destination || !launchable(destination) || origin === target || state.impact)
    throw new Error('Choose a different planet or the Moon.');
  if (!(drive >= 1 && drive * G <= MAX_THRUST)) throw new Error('Choose a drive setting from 1 to 3 G.');
  const gravity = new Propagator(system, epoch);
  const start = copy(state);
  const coast = [copy(start)];
  // A planet can block the departure. Sample other windows along the initial orbit.
  for (let window = 0; window < 8; window++) {
    const course = attempt(gravity, order, start, coast);
    if (course) return course;
    if (order.stationLongitude !== undefined) {
      // Hold the previous station until the planet rotates clear of the course.
      const body = gravity.layout.nodes[gravity.layout.indexOf(origin)].body;
      if (!body.rotationHours) break;
      for (let i = 0; i < 32; i++) {
        const t = start.elapsed + (Math.abs(body.rotationHours) * 3600) / 256;
        const next = stationAt(gravity, origin, t, start.position, order.stationLongitude);
        Object.assign(start, next.state);
        coast.push(copy(start));
      }
      continue;
    }
    if (!parkingPeriod) break;
    gravity.seek(start.elapsed);
    const until = start.elapsed + parkingPeriod / 8;
    while (start.elapsed < until) {
      gravity.step(start, Math.min(20, until - start.elapsed));
      if (start.impact) break;
      if (start.elapsed === until || start.elapsed - coast.at(-1)!.elapsed >= parkingPeriod / 180)
        coast.push(copy(start));
    }
    if (start.impact) break;
  }
  throw new Error('No clear course at this thrust. Try another setting or destination.');
}

/** Interpolate position and its derivative between integrated states. Playback
 * and the chart use the same path, independent of frame rate and time warp. */
export function sampleCourse(course: Course, elapsed: number): State {
  const { samples } = course;
  let lo = 0;
  let hi = samples.length - 1;
  while (hi > lo + 1) {
    const m = (lo + hi) >> 1;
    if (samples[m].elapsed <= elapsed) lo = m;
    else hi = m;
  }
  if (elapsed <= samples[0].elapsed) return { ...samples[0], impact: null };
  if (elapsed >= course.arrival) return { ...samples.at(-1)!, impact: null };
  const a = samples[lo];
  const b = samples[hi];
  const dt = b.elapsed - a.elapsed;
  const t = Math.max(0, Math.min(1, (elapsed - a.elapsed) / dt));
  const position: Vec3 = [0, 0, 0];
  const velocity: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const v = a.velocity[i];
    const w = b.velocity[i];
    const mean = (b.position[i] - a.position[i]) / dt;
    const c = 3 * mean - 2 * v - w;
    const d = v + w - 2 * mean;
    position[i] = a.position[i] + dt * t * (v + t * (c + t * d));
    velocity[i] = v + t * (2 * c + 3 * t * d);
  }
  return { elapsed, position, velocity, impact: null };
}
