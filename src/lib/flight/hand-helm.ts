import { TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { G } from './controls';
import { availableDeltaV, propellant, type MassProfile } from './fuel';
import { subtract, type Propagator, type State } from './propagator';
import { atOnce, type Steps } from './steps';

// The helm in the captain's own hand: she casts off, lights the drive along
// one of six directions of her orbit and lets go again. The burn is flown on
// the voyage clock under the gravity of the whole system, so what it does to
// the orbit is what the chart then draws. Distances are km, speeds km/s.

export const burnAxes = ['prograde', 'retrograde', 'radialOut', 'radialIn', 'normal', 'antinormal'] as const;
export type BurnAxis = (typeof burnAxes)[number];
export const burnNames: Record<BurnAxis, string> = {
  prograde: 'Prograde',
  retrograde: 'Retrograde',
  radialOut: 'Radial out',
  radialIn: 'Radial in',
  normal: 'Normal',
  antinormal: 'Anti-normal',
};
// What a burn along each does to the orbit, for the helm's own words.
export const burnNotes: Record<BurnAxis, string> = {
  prograde: 'Raises the far side of the orbit',
  retrograde: 'Lowers the far side of the orbit',
  radialOut: 'Turns the orbit in its plane, away from the world',
  radialIn: 'Turns the orbit in its plane, towards the world',
  normal: 'Tilts the orbit north',
  antinormal: 'Tilts the orbit south',
};

/** The drive settings of a hand burn, in g. */
export const helmThrottles = [
  { g: 0.02, name: 'Trim' },
  { g: 0.2, name: 'Cruise' },
  { g: 1, name: 'Full' },
] as const;

export interface HandBurn {
  axis: BurnAxis;
  g: number;
}

/** With the drive lit the clock runs no faster than this, so a burn can be let go of in time. */
export const HELM_BURN_RATE = 10;
/** Falling to a world, the clock leaves at least this many real seconds before she strikes. */
export const HELM_IMPACT_WARNING = 10;
// A burn is flown in steps no longer than this, since its direction turns with the orbit.
const BURN_STEP = 4;
// She comes about at this rate, in radians a second, and lights the drive once the bow is this near.
export const HELM_TURN_RATE = (12 * Math.PI) / 180;
export const ALIGNED = (4 * Math.PI) / 180;
const TURN_STEP = 0.5;
/** The push that carries her clear of a berth, along the bow. */
export const CAST_OFF_SPEED = 0.003;
/** She can be brought into a berth by hand from inside this range, at no more than this speed past it. */
export const DOCK_RANGE_KM = 40;
export const DOCK_SPEED = 0.08;

const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const unit = (v: Vec3): Vec3 | undefined => {
  const length = norm(v);
  return length > 1e-12 ? scale(v, 1 / length) : undefined;
};

/** The six directions of an orbit, from where she is and how she moves about the world. */
export function burnFrame(r: Vec3, v: Vec3) {
  const prograde = unit(v) ?? unit(cross([0, 0, 1], r)) ?? [1, 0, 0];
  // Falling straight in or out she has no plane of her own. The ecliptic stands in.
  const normal = unit(cross(r, v)) ?? unit(cross(prograde, cross([0, 0, 1], prograde))) ?? [0, 0, 1];
  const radialOut = unit(cross(prograde, normal))!;
  return { prograde, normal, radialOut };
}

export function burnDirection(axis: BurnAxis, r: Vec3, v: Vec3): Vec3 {
  const frame = burnFrame(r, v);
  if (axis === 'prograde') return frame.prograde;
  if (axis === 'retrograde') return scale(frame.prograde, -1);
  if (axis === 'radialOut') return frame.radialOut;
  if (axis === 'radialIn') return scale(frame.radialOut, -1);
  return axis === 'normal' ? frame.normal : scale(frame.normal, -1);
}

/** Bring a bow round towards a direction by no more than `angle`. Both are unit vectors. */
export function comeAbout(bow: Vec3, to: Vec3, angle: number): Vec3 {
  const c = Math.max(-1, Math.min(1, dot(bow, to)));
  const between = Math.acos(c);
  if (between <= angle) return to;
  // Dead astern there is no shortest way round. Any axis square to the bow serves.
  const axis =
    unit(cross(bow, to)) ?? unit(cross(bow, [0, 0, 1])) ?? unit(cross(bow, [0, 1, 0])) ?? ([0, 0, 1] as Vec3);
  const side = cross(axis, bow);
  return unit([
    bow[0] * Math.cos(angle) + side[0] * Math.sin(angle),
    bow[1] * Math.cos(angle) + side[1] * Math.sin(angle),
    bow[2] * Math.cos(angle) + side[2] * Math.sin(angle),
  ])!;
}

// The world a state is flown about: the one that holds it, or the Sun.
function about(g: Propagator, state: State, sites: readonly number[]) {
  g.seek(state.elapsed);
  const host = g.orbitalHost(state.position, sites) ?? 0;
  const r = subtract(state.position, g.position(3 * host));
  const v = subtract(state.velocity, g.velocity(3 * host, state.elapsed));
  return { host, r, v };
}

/** The longest step that still follows the pull of every world near her. */
export function stride(g: Propagator, state: State, longest: number) {
  let dt = longest;
  for (let i = 0; i < g.mu.length; i++) {
    if (!g.mu[i]) continue;
    const r = norm(subtract(g.position(3 * i), state.position));
    dt = Math.min(dt, Math.max(1, Math.sqrt(r ** 3 / g.mu[i]) * 0.06));
  }
  return dt;
}

/**
 * Fly a state on to `until` with the drive in hand. She first comes about
 * onto the burn, then burns along it for as long as the tank lasts, and the
 * direction follows the orbit as it changes. The state is moved in place.
 */
export function flyHand(...flight: Parameters<typeof flyHandSteps>) {
  return atOnce(flyHandSteps(...flight));
}

/** The same, a step at a time. The cursor may be moved between two steps. */
export function* flyHandSteps(
  g: Propagator,
  state: State,
  fuel: number,
  burn: HandBurn,
  until: number,
  sites: readonly number[],
  bow: Vec3,
  // Another ship than Aurora burns on her own mass. Hers is the default.
  mass?: MassProfile,
): Steps<{ fuel: number; acceleration: Vec3; bow: Vec3; turning: boolean; spent: number }> {
  let acceleration: Vec3 = [0, 0, 0];
  let turning = false;
  let spent = 0;
  const thrust = burn.g * G;
  while (!state.impact && state.elapsed < until) {
    if (!(fuel > 0) || !(thrust > 0)) {
      g.coast(state, until);
      acceleration = [0, 0, 0];
      turning = false;
      break;
    }
    yield;
    const { r, v } = about(g, state, sites);
    const direction = burnDirection(burn.axis, r, v);
    const left = until - state.elapsed;
    const off = Math.acos(Math.max(-1, Math.min(1, dot(bow, direction))));
    if (off > ALIGNED) {
      // Coming about. The drive stays dark until the bow is on.
      const dt = Math.min(left, TURN_STEP, (off - ALIGNED) / HELM_TURN_RATE + 1e-6);
      bow = comeAbout(bow, direction, HELM_TURN_RATE * dt);
      g.seek(state.elapsed);
      g.step(state, dt);
      acceleration = [0, 0, 0];
      turning = true;
      continue;
    }
    bow = direction;
    turning = false;
    let dt = Math.min(left, BURN_STEP, stride(g, state, BURN_STEP));
    // The last of the tank burns for as long as it lasts, and no longer.
    const reach = availableDeltaV(fuel, mass);
    if (thrust * dt >= reach) dt = reach / thrust;
    const used = Math.min(fuel, propellant(fuel, thrust * dt, mass));
    acceleration = scale(direction, thrust);
    g.seek(state.elapsed);
    g.step(state, dt, acceleration[0], acceleration[1], acceleration[2]);
    spent += thrust * dt;
    fuel = thrust * dt >= reach ? 0 : fuel - used;
  }
  return { fuel, acceleration, bow, turning, spent };
}

export type OrbitKind = 'orbit' | 'impact' | 'escape';

/**
 * The orbit a state is on about a world, were nothing else to pull: where it
 * comes nearest and goes farthest, how long once round, and whether it holds,
 * falls into the world or leaves. `r` and `v` are about that world.
 */
export function orbitOf(r: Vec3, v: Vec3, mu: number, radiusKm: number) {
  const distance = norm(r);
  const speed = norm(v);
  const h = cross(r, v);
  const p = dot(h, h) / mu;
  const e = norm(subtract(scale(cross(v, h), 1 / mu), scale(r, 1 / distance)));
  const peri = p / (1 + e);
  const bound = e < 1 - 1e-9;
  const apo = bound ? p / (1 - e) : Infinity;
  const axis = bound ? (peri + apo) / 2 : Infinity;
  // Leaving on an open path she has already passed the low point.
  const falls = peri <= radiusKm && (bound || dot(r, v) < 0);
  return {
    kind: (falls ? 'impact' : bound ? 'orbit' : 'escape') as OrbitKind,
    altitude: distance - radiusKm,
    speed,
    eccentricity: e,
    periapsis: peri - radiusKm,
    apoapsis: apo - radiusKm,
    period: bound ? TAU * Math.sqrt(axis ** 3 / mu) : Infinity,
    // What she would need for a round orbit here, and to leave from here.
    circular: Math.sqrt(mu / distance),
    escape: Math.sqrt((2 * mu) / distance),
  };
}
export type HelmOrbit = ReturnType<typeof orbitOf>;

export interface PathMark {
  kind: 'periapsis' | 'apoapsis' | 'impact' | 'escape';
  /** About the world, in km. */
  at: Vec3;
  elapsed: number;
  /** Above the surface, in km. */
  altitude: number;
  /** Leaving, the world whose hold she passes into, by its place in the layout. The Sun's is 0. */
  into?: number;
}
/** Where she is and how she moves about a world, in km and km/s. */
export interface Fix {
  r: Vec3;
  v: Vec3;
}
export interface Prediction {
  /** The world the path is drawn about, by its place in the layout. */
  host: number;
  /** When it was taken. */
  from: number;
  /** The way ahead about that world, and when she is at each point. */
  points: Vec3[];
  times: number[];
  marks: PathMark[];
  end: 'orbit' | 'impact' | 'escape' | 'horizon';
  /** Where that world is from the one it goes round at each of those times, in
   * km. A point and its carry together are the path as that other world sees
   * it. Nothing for the Sun. */
  carry?: Vec3[];
  /** How she moves about that world where the path begins and where it ends. */
  start: Fix;
  stop: Fix;
}

/** How far a leg of the way ahead is followed. */
export interface LegOptions {
  /** No farther ahead than this, in seconds. */
  horizon?: number;
  steps?: number;
  /** The longest step, in seconds, where no world is near enough to shorten it. */
  longest?: number;
}

// Where the range turns between three fixes of a path, the middle one the
// nearest or the farthest of them. The range squared runs very nearly as a
// parabola there, so its vertex is the moment, and the path is read at that.
// A step near a world is some degrees round it: without this a low point
// would be read ten km and more too high.
function turningPoint([a, b, c]: Vec3[], [ta, tb, tc]: number[]) {
  const slope = (dot(b, b) - dot(a, a)) / (tb - ta);
  const bend = ((dot(c, c) - dot(b, b)) / (tc - tb) - slope) / (tc - ta);
  const vertex = (ta + tb) / 2 - slope / (2 * bend);
  const elapsed = Number.isFinite(vertex) ? Math.max(ta, Math.min(tc, vertex)) : tb;
  const wa = ((elapsed - tb) * (elapsed - tc)) / ((ta - tb) * (ta - tc));
  const wb = ((elapsed - ta) * (elapsed - tc)) / ((tb - ta) * (tb - tc));
  const wc = ((elapsed - ta) * (elapsed - tb)) / ((tc - ta) * (tc - tb));
  return { at: a.map((x, i) => x * wa + b[i] * wb + c[i] * wc) as Vec3, elapsed };
}

/**
 * One leg of the way ahead: `state` is flown on with the drive dark, under
 * the pull of everything, and its path is kept about the world that holds
 * her. It ends once round if it closes, on the surface, where she passes
 * into the hold of another world, or as far as the look ahead goes. The state
 * is moved in place and left where the leg ends, so the next leg can be flown
 * from it. `sites` are the worlds that can hold her. It is flown a step at a
 * time, and the cursor may be moved between two steps.
 */
export function* coastLegSteps(
  g: Propagator,
  state: State,
  host: number,
  sites: readonly number[],
  options: LegOptions = {},
): Steps<Prediction> {
  // About the Sun a year and more goes by between two worlds, and a step may
  // be days long. About a world a step is hours long only far out, where her
  // path bends slowly. A world near by shortens either.
  const {
    horizon = host === 0 ? 3 * 365.25 * 86400 : 60 * 86400,
    steps = 420,
    longest = host === 0 ? 5 * 86400 : 4 * 3600,
  } = options;
  const from = state.elapsed;
  const { body, parent } = g.layout.nodes[host];
  const radius = body.radiusKm;
  const place = () => subtract(state.position, g.position(3 * host));
  const carried = () => subtract(g.position(3 * host), g.position(3 * parent));
  const fix = (): Fix => ({ r: place(), v: subtract(state.velocity, g.velocity(3 * host, state.elapsed)) });
  g.seek(state.elapsed);
  const start = fix();
  const points: Vec3[] = [start.r];
  const times = [state.elapsed];
  const carry = parent >= 0 ? [carried()] : undefined;
  const marks: PathMark[] = [];
  let end: Prediction['end'] = 'horizon';
  let swept = 0;
  if (state.impact) {
    // She is down already. There is no way ahead of her.
    marks.push({ kind: 'impact', at: start.r, elapsed: state.elapsed, altitude: 0 });
    end = 'impact';
  }
  for (let n = 0; n < steps; n++) {
    if (state.impact) break;
    yield;
    g.seek(state.elapsed);
    const dt = Math.min(stride(g, state, longest), from + horizon - state.elapsed);
    if (dt <= 0) break;
    g.step(state, dt);
    const at = place();
    const before = points.at(-1)!;
    points.push(at);
    times.push(state.elapsed);
    carry?.push(carried());
    const last = points.length - 1;
    if (last >= 2) {
      // A turning point of the range.
      const a = norm(points[last - 2]),
        b = norm(before),
        c = norm(at);
      const kind = b < a && b <= c ? 'periapsis' : b > a && b >= c ? 'apoapsis' : undefined;
      if (kind) {
        const turn = turningPoint(points.slice(-3), times.slice(-3));
        marks.push({ kind, ...turn, altitude: norm(turn.at) - radius });
      }
    }
    if (state.impact) {
      marks.push({ kind: 'impact', at, elapsed: state.elapsed, altitude: 0 });
      end = 'impact';
      break;
    }
    const far = norm(at);
    const holds = g.orbitalHost(state.position, sites) ?? 0;
    if (holds !== host) {
      marks.push({ kind: 'escape', at, elapsed: state.elapsed, altitude: far - radius, into: holds });
      end = 'escape';
      break;
    }
    swept += Math.acos(Math.max(-1, Math.min(1, dot(before, at) / (norm(before) * far))));
    if (swept >= TAU) {
      end = 'orbit';
      break;
    }
  }
  g.seek(state.elapsed);
  return { host, from, points, times, marks, end, carry, start, stop: points.length > 1 ? fix() : start };
}

/**
 * Where she goes from here with the drive dark: the path ahead about a world
 * under the pull of everything, once round if it closes, and otherwise down
 * to the surface, out of that world's hold, or as far as the look ahead
 * goes. `sites` are the worlds that can hold her. Use a cursor of its own:
 * the flight's stays on the clock. `predictCourse` follows her on from where
 * this ends, into the hold of the next world.
 */
export function predictPath(
  g: Propagator,
  start: State,
  host: number,
  sites: readonly number[],
  options: LegOptions = {},
): Prediction {
  return atOnce(coastLegSteps(g, structuredClone(start), host, sites, options));
}

/** The part of a predicted path that is still ahead of her. */
export function pathAhead(path: Prediction, elapsed: number) {
  const first = path.times.findIndex((t) => t > elapsed);
  return first < 0 ? [] : path.points.slice(first);
}

export type DockWindow = 'ready' | 'far' | 'fast';
/** Whether a station is close and slow enough to be taken by hand. */
export function dockingWindow(range: number, speed: number): DockWindow {
  if (range > DOCK_RANGE_KM) return 'far';
  return speed > DOCK_SPEED ? 'fast' : 'ready';
}
