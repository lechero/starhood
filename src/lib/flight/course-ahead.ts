import type { Vec3 } from '../astro/kepler';
import {
  ALIGNED,
  HELM_TURN_RATE,
  burnDirection,
  coastLegSteps,
  flyHandSteps,
  type HandBurn,
  type LegOptions,
  type PathMark,
  type Prediction,
} from './hand-helm';
import type { MassProfile } from './fuel';
import { subtract, type Propagator, type State } from './propagator';
import { atOnce, type Steps } from './steps';

// The way ahead of her past the world that holds her now. A path that leaves
// one world's hold is flown on about the next, leg after leg, under the pull
// of everything: out of the Moon's hold into an orbit of Earth, round Earth
// and through the Moon's hold again, out of Earth's hold and round the Sun. A
// leg that goes in past a world and out again is a flyby, and what it does to
// her orbit about the greater world is read off it: that is a slingshot.
// Distances are km, speeds km/s.

const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A pass through the hold of a world, in and out again, and what it does to her. */
export interface Flyby {
  /** Which leg of the course it is, and the world it passes, by its place in the layout. */
  leg: number;
  host: number;
  /** The world that one goes round, about which she flies before and after. */
  parent: number;
  /** The nearest she comes: above the surface, when, how fast she goes by
   * then, where she is about that world and where it is itself about the
   * greater one. */
  altitude: number;
  elapsed: number;
  speed: number;
  at: Vec3;
  carry: Vec3;
  /** How far the pass turns her way past that world, in degrees. */
  turn: number;
  /** Her speed about the greater world before the pass and after it, both
   * read at the distance the passed world keeps from it, and what she gains.
   * A pass behind the world gains, a pass ahead of it loses. */
  before: number;
  after: number;
  gain: number;
}

export interface Course {
  /** The first is the way ahead about the world that holds her now. */
  legs: Prediction[];
  /** Every pass that is flown in and out again within the look ahead. */
  flybys: Flyby[];
}

export interface CourseOptions {
  /** The first leg is followed as the helm has always followed it. */
  first?: LegOptions;
  /** How many legs are flown, and how many steps the later ones may take together. */
  legs?: number;
  steps?: number;
}

/**
 * Where she goes from here with the drive dark, across the worlds: the path
 * ahead about the world that holds her and, where it leaves that world's
 * hold, on about the next, as far as the look ahead goes. `sites` are the
 * worlds that can hold her. Use a cursor of its own: the flight's stays on
 * the clock.
 */
export function predictCourse(...from: Parameters<typeof predictCourseSteps>) {
  return atOnce(predictCourseSteps(...from));
}

/** The same, a step at a time. The cursor may be moved between two steps. */
export function* predictCourseSteps(
  g: Propagator,
  start: State,
  host: number,
  sites: readonly number[],
  options: CourseOptions = {},
): Steps<Course> {
  const { first, legs: most = 4 } = options;
  let left = options.steps ?? 600;
  const state = structuredClone(start);
  const legs = [yield* coastLegSteps(g, state, host, sites, first)];
  while (legs.length < most && left > 0) {
    const last = legs.at(-1)!;
    const into = last.end === 'escape' ? last.marks.at(-1)?.into : undefined;
    if (into === undefined) break;
    const leg = yield* coastLegSteps(g, state, into, sites, { steps: Math.min(left, 320) });
    left -= leg.points.length - 1;
    legs.push(leg);
  }
  return { legs, flybys: flybysOf(g, legs) };
}

// Her speed about a world at a given distance from it, on the orbit a fix is on.
function speedAt(fix: { r: Vec3; v: Vec3 }, mu: number, distance: number) {
  const energy = dot(fix.v, fix.v) / 2 - mu / norm(fix.r);
  return Math.sqrt(Math.max(0, 2 * (energy + mu / distance)));
}

/** Where a leg's world is from the one it goes round, at a moment of the leg. */
export function carryAt(leg: Prediction, elapsed: number): Vec3 {
  const { times, carry } = leg;
  if (!carry) return [0, 0, 0];
  const next = times.findIndex((t) => t >= elapsed);
  if (next <= 0) return next ? carry.at(-1)! : carry[0];
  const f = (elapsed - times[next - 1]) / (times[next] - times[next - 1] || 1);
  return carry[next].map((x, i) => carry[next - 1][i] + (x - carry[next - 1][i]) * f) as Vec3;
}

function flybysOf(g: Propagator, legs: readonly Prediction[]) {
  const flybys: Flyby[] = [];
  for (let k = 1; k < legs.length - 1; k++) {
    const leg = legs[k];
    const { parent, body } = g.layout.nodes[leg.host];
    const before = legs[k - 1];
    const after = legs[k + 1];
    // In from the greater world and out to it again, with a low point between.
    if (leg.end !== 'escape' || !leg.carry || before.host !== parent || after.host !== parent) continue;
    const nearest = leg.marks
      .filter((mark) => mark.kind === 'periapsis')
      .reduce<PathMark | undefined>((a, b) => (a && a.altitude <= b.altitude ? a : b), undefined);
    if (!nearest) continue;
    const low = norm(nearest.at);
    const mu = g.mu[leg.host];
    const { r, v } = leg.start;
    const carry = carryAt(leg, nearest.elapsed);
    const away = norm(carry);
    const cos = dot(v, leg.stop.v) / (norm(v) * norm(leg.stop.v));
    const speeds = [speedAt(before.stop, g.mu[parent], away), speedAt(after.start, g.mu[parent], away)];
    flybys.push({
      leg: k,
      host: leg.host,
      parent,
      altitude: low - body.radiusKm,
      elapsed: nearest.elapsed,
      speed: Math.sqrt(Math.max(0, dot(v, v) + 2 * mu * (1 / low - 1 / norm(r)))),
      at: nearest.at,
      carry,
      turn: (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI,
      before: speeds[0],
      after: speeds[1],
      gain: speeds[1] - speeds[0],
    });
  }
  return flybys;
}

export interface BurnAhead {
  /** The burn it is the outcome of, and for how long more it is held. */
  burn: HandBurn;
  seconds: number;
  /** What that much more of it adds to her speed, in km/s. */
  deltaV: number;
  /** The course she is left on when it is let go. */
  course: Course;
}

/**
 * Where the drive takes her: the course she is left on if the burn is held
 * for `seconds` under thrust from here and then let go. She comes about onto
 * it first, as she does on the clock, and that takes its own time. Nothing
 * where no drive would be lit.
 */
export function burnAhead(...from: Parameters<typeof burnAheadSteps>) {
  return atOnce(burnAheadSteps(...from));
}

/** The same, a step at a time. The cursor may be moved between two steps. */
export function* burnAheadSteps(
  g: Propagator,
  start: State,
  fuel: number,
  burn: HandBurn,
  seconds: number,
  sites: readonly number[],
  bow: Vec3,
  options: CourseOptions = { legs: 3, steps: 320 },
  // Another ship than Aurora burns on her own mass. Hers is the default.
  mass?: MassProfile,
): Steps<BurnAhead | undefined> {
  if (start.impact || !(fuel > 0) || !(seconds > 0)) return;
  g.seek(start.elapsed);
  const from = g.orbitalHost(start.position, sites) ?? 0;
  const r = subtract(start.position, g.position(3 * from));
  const v = subtract(start.velocity, g.velocity(3 * from, start.elapsed));
  const off = Math.acos(Math.max(-1, Math.min(1, dot(bow, burnDirection(burn.axis, r, v)))));
  const turning = Math.max(0, off - ALIGNED) / HELM_TURN_RATE;
  const state = structuredClone(start);
  const flown = yield* flyHandSteps(g, state, fuel, burn, start.elapsed + turning + seconds, sites, bow, mass);
  if (!(flown.spent > 0)) return;
  g.seek(state.elapsed);
  const host = g.orbitalHost(state.position, sites) ?? 0;
  return { burn, seconds, deltaV: flown.spent, course: yield* predictCourseSteps(g, state, host, sites, options) };
}
