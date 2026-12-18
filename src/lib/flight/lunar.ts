import { DEG, SECONDS_PER_DAY, TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import type { StarSystem } from '../astro/types';
import { Propagator, type State, subtract } from './propagator';

export interface TransferRequest {
  epoch: number;
  state: State;
  days: number;
}

export interface LunarPlan {
  departure: number;
  encounter: number;
  deltaV: Vec3;
  altitude: number;
  path: Vec3[];
  moonPath: Vec3[];
}

export type TransferResult = { plan: LunarPlan } | { error: string };
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3) => Math.hypot(...a);
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const unit = (a: Vec3) => scale(a, 1 / norm(a));
const copy = (s: State): State => ({ ...s, position: [...s.position], velocity: [...s.velocity] });
const noSolution = 'No safe pass found. Try a different duration or restart in Earth orbit.';

/** Short-way, zero-revolution Lambert solution. This is only a starting
 * velocity for the numerical solver. Both endpoints are Earth-relative. */
function departureVelocity(start: Vec3, end: Vec3, time: number, mu: number): Vec3 {
  const r = norm(start);
  const R = norm(end);
  const A = Math.sqrt(r * R + dot(start, end));
  let lo = 0;
  let hi = TAU * TAU;
  let y = 0;
  for (let i = 0; i < 48; i++) {
    const z = (lo + hi) / 2;
    const u = Math.sqrt(z);
    const c = (1 - Math.cos(u)) / z;
    const s = (u - Math.sin(u)) / (z * u);
    y = r + R + (A * (z * s - 1)) / Math.sqrt(c);
    const t = (Math.pow(y / c, 1.5) * s + A * Math.sqrt(y)) / Math.sqrt(mu);
    if (t < time) lo = z;
    else hi = z;
  }
  const f = 1 - y / r;
  const g = A * Math.sqrt(y / mu);
  return scale(subtract(end, scale(start, f)), 1 / g);
}

/** Plan in an independent ephemeris cursor. All event times are simulated
 * seconds since launch, including the coast to the departure window. */
export function planLunarFlyby(system: StarSystem, request: TransferRequest): LunarPlan {
  const { epoch, state, days } = request;
  if (![2, 3, 4].includes(days)) throw new Error('Choose a two, three or four day transfer.');
  const dynamics = new Propagator(system, epoch);
  const earth = dynamics.layout.indexOf('earth');
  const moon = dynamics.layout.indexOf('moon');
  const radius = dynamics.layout.nodes[moon].body.radiusKm;
  const mu = dynamics.mu[earth];
  const flightTime = days * SECONDS_PER_DAY;
  const earthRelative = (s: State) => subtract(s.position, dynamics.position(earth * 3));
  const lunarPosition = () => subtract(dynamics.position(moon * 3), dynamics.position(earth * 3));
  dynamics.seek(state.elapsed);
  const initialMoon = lunarPosition();
  const r = earthRelative(state);
  const v = subtract(state.velocity, dynamics.velocity(earth * 3, state.elapsed));
  const axis = unit(cross(r, v));
  const a = 1 / (2 / norm(r) - dot(v, v) / mu);
  if (state.impact || !(a > 0 && a < 60000) || !Number.isFinite(axis[0])) {
    throw new Error('Start from a bound Earth orbit below 60,000 km semi-major axis.');
  }

  // Search one parking orbit for a departure with a broad transfer angle.
  // This avoids nearly collinear endpoints and keeps the burn mostly prograde.
  const cursor = copy(state);
  const period = TAU * Math.sqrt(a ** 3 / mu);
  let best = Infinity;
  let origin = copy(state);
  const samples = Math.ceil(period / 10);
  for (let i = 0; i < samples; ++i) {
    const local = earthRelative(cursor);
    dynamics.seek(cursor.elapsed + flightTime);
    const future = lunarPosition();
    dynamics.seek(cursor.elapsed);
    const angle = Math.atan2(dot(axis, cross(local, future)), dot(local, future));
    const error = Math.abs(angle - 144 * DEG);
    if (error < best) {
      best = error;
      origin = copy(cursor);
      if (error < 0.15 * DEG) break;
    }
    dynamics.step(cursor, 10);
    if (cursor.impact) break;
  }
  if (best > 12 * DEG) throw new Error(noSolution);
  const departure = origin.elapsed;
  dynamics.seek(departure);
  const start = earthRelative(origin);
  const earthVelocity = dynamics.velocity(earth * 3, departure);
  dynamics.seek(departure + flightTime);
  const destination = lunarPosition();
  // Aim off the lunar centre, perpendicular to the transfer plane, for a flyby.
  const aim = add(destination, scale(unit(cross(start, destination)), 10500));
  let deltaV = subtract(add(earthVelocity, departureVelocity(start, aim, flightTime, mu)), origin.velocity);

  // Correct all three components for solar, lunar and planetary perturbations.
  // Coarser steps in the middle keep the worker inexpensive. The final flight
  // below uses the same ten-second maximum as the live ship.
  function miss(impulse: Vec3): Vec3 {
    const probe = copy(origin);
    probe.velocity = add(probe.velocity, impulse);
    dynamics.seek(departure);
    const finish = departure + flightTime;
    while (probe.elapsed < finish) {
      const dt = probe.elapsed - departure < 14400 ? 10 : finish - probe.elapsed < 18000 ? 30 : 120;
      dynamics.step(probe, Math.min(dt, finish - probe.elapsed));
      if (probe.impact) throw new Error(noSolution);
    }
    return subtract(aim, earthRelative(probe));
  }
  for (let i = 0; i < 5; i++) {
    const error = miss(deltaV);
    if (norm(error) < 10) break;
    const epsilon = 0.00001;
    const [x, y, z] = [0, 1, 2].map((k) => {
      const perturbed: Vec3 = [...deltaV];
      perturbed[k] += epsilon;
      return scale(subtract(error, miss(perturbed)), 1 / epsilon);
    });
    const determinant = dot(x, cross(y, z));
    const adjustment = scale(
      [dot(error, cross(y, z)), dot(error, cross(z, x)), dot(error, cross(x, y))],
      1 / determinant,
    );
    if (!(norm(adjustment) < 1)) throw new Error(noSolution);
    deltaV = add(deltaV, adjustment);
  }

  // Sample the matching times on both arcs and find the actual closest pass.
  const ship = copy(origin);
  ship.velocity = add(ship.velocity, deltaV);
  dynamics.seek(departure);
  const path = [start];
  const moonPath = [initialMoon, lunarPosition()];
  let closest = Infinity;
  let encounter = departure;
  let last = departure;
  let end: Vec3 = start;
  let moonEnd: Vec3 = destination;
  let count = 0;
  for (let i = 0; i < (flightTime + 43200) / 10; ++i) {
    dynamics.step(ship, 10);
    if (ship.impact) throw new Error(noSolution);
    const distance = norm(subtract(ship.position, dynamics.position(moon * 3)));
    if (distance < closest) {
      closest = distance;
      encounter = ship.elapsed;
      count = path.length;
      end = earthRelative(ship);
      moonEnd = lunarPosition();
    }
    if (ship.elapsed - last >= Math.min(900, (ship.elapsed - departure) * 0.08 + 40)) {
      last = ship.elapsed;
      path.push(earthRelative(ship));
      moonPath.push(lunarPosition());
    }
    if (closest < 30000 && ship.elapsed - encounter > 120) break;
  }
  if (!(closest > radius + 500 && closest < 30000)) throw new Error(noSolution);
  path.length = count;
  moonPath.length = count + 1;
  path.push(end);
  moonPath.push(moonEnd);
  return { departure, encounter, deltaV, altitude: closest - radius, path, moonPath };
}
