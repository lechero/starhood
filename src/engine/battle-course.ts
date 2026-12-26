import type { Vec3 } from '../lib/astro/kepler';
import type { FlightPlan, Goal, Refusal } from '../lib/flight/burn-plan';
import type { State } from '../lib/flight/propagator';
import { gravity, physicsStep } from './aurora/flight-physics';
import type { OrbitField } from './orbit-field';

// The way a ship has been told to fly: burns at set ticks of the battle's
// clock, along the battle's own axes, with a coast between. A course comes
// from `burn-plan.ts`, which flies it before it is quoted.
export type CourseKind = 'Move' | 'Attack' | 'Pass' | 'Hold' | 'Form up' | 'Break off';
export interface CourseBurn {
  from: number;
  to: number;
  /** m/s² */
  thrust: Vec3;
}
export interface Course {
  kind: CourseKind;
  burns: CourseBurn[];
  depart: number;
  arrive: number;
  /** m/s spent on the way, and left against the goal on arrival. */
  deltaV: number;
  closing: number;
  target?: number;
}
type Motion = { position: Vec3; velocity: Vec3 };
export interface Mover extends Motion {
  deltaV: number;
  course?: Course;
}

/** Work closer than this is flown in metres against a point in formation. */
export const closeWork = 200_000;
/** How far off a ship stands when she attacks, in metres. */
export const standOff = 3_000_000;

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scaled = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const thrustAt = (course: Course | undefined, tick: number) =>
  course?.burns.find((b) => tick >= b.from && tick < b.to)?.thrust;
/** The next tick at which a drive is lit or cut. */
export function nextEdge(course: Course | undefined, tick: number) {
  let next = Infinity;
  for (const { from, to } of course?.burns ?? []) {
    if (from > tick) next = Math.min(next, from);
    if (to > tick) next = Math.min(next, to);
  }
  return next;
}
export const finished = (course: Course, tick: number) => course.burns.every((b) => b.to <= tick);

/** Speed of a circular orbit through a point, the way a ship is going. */
export function circular(at: Vec3, along: Vec3, mu: number): Vec3 {
  let normal = cross(at, along);
  if (size(normal) < 1e-9 * size(at)) normal = [0, 0, 1];
  const way = cross(normal, at);
  return way.map((x) => (x * Math.sqrt(mu / size(at))) / Math.max(1e-12, size(way))) as Vec3;
}

// Turns orders into courses for the ships of one battle.
export class Navigator {
  constructor(
    private readonly space: OrbitField,
    private readonly origin: Vec3,
    private readonly clock: () => { tick: number },
  ) {}

  private course(plan: FlightPlan, kind: CourseKind, target?: number): Course {
    const { tick: ticks } = this.clock();
    const tick = (elapsed: number) => ticks + Math.round((elapsed - this.space.elapsed) / physicsStep);
    return {
      kind,
      target,
      burns: plan.burns.map((b) => ({ from: tick(b.from), to: tick(b.to), thrust: this.space.thrustIn(b.thrust) })),
      depart: tick(plan.depart) * physicsStep,
      arrive: tick(plan.arrive) * physicsStep,
      deltaV: plan.deltaV * 1000,
      closing: plan.closing * 1000,
    };
  }
  // The burns of a course still to come, as the planner has them.
  private burns(course: Course | undefined) {
    const { tick: ticks } = this.clock();
    const now = this.space.elapsed;
    return (course?.burns ?? [])
      .filter((b) => b.to > ticks)
      .map((b) => ({
        from: now + (Math.max(ticks, b.from) - ticks) * physicsStep,
        to: now + (b.to - ticks) * physicsStep,
        thrust: this.space.thrustOut(b.thrust),
      }));
  }
  /** Where a ship will be, if she flies the course she is on. */
  ahead(unit: Motion & { course?: Course }, seconds: number, most = 60, watch?: (state: State) => void): State {
    const state = this.space.state(unit, this.origin);
    const until = state.elapsed + seconds;
    const flown = this.space.planner.fly(state, this.burns(unit.course), until, most, watch);
    return flown;
  }

  private go(
    unit: Mover,
    goal: Goal,
    g: number,
    kind: CourseKind,
    opts: { arrive?: number; match?: boolean; budget?: number; most?: number; target?: number; patience?: number },
  ) {
    const { planner } = this.space;
    const from = this.space.state(unit, this.origin);
    const accel = (g * gravity) / 1000;
    const match = opts.match ?? true;
    const budget = (opts.budget ?? unit.deltaV) / 1000;
    const seconds = opts.arrive === undefined ? undefined : opts.arrive - this.clock().tick * physicsStep;
    let plan: FlightPlan | Refusal | undefined;
    if (seconds && seconds > 1) {
      plan = planner.reach(from, goal, seconds, accel, match);
      if (plan && plan.deltaV > budget) plan = 'Too far for the Δv left';
      else if (plan && plan.lowest < 50) plan = 'The way there runs through a world';
    }
    plan ??= planner.plan(from, goal, accel, budget, match, Math.max(budget, (opts.most ?? 0) / 1000), opts.patience);
    return typeof plan === 'string' ? plan : this.course(plan, kind, opts.target);
  }

  /** Some way further round the world she circles, as high as she is now. */
  round(unit: Mover, angle: number, g: number, budget: number, patience?: number): Course | Refusal {
    const { host, at } = this.space.about(unit.position, this.origin);
    if (!host) return 'Too far for the Δv left';
    const world = this.space.world(host, this.space.elapsed);
    const v = minus(this.space.state(unit, this.origin).velocity, world.velocity);
    const ahead = scaled(circular(at, v, world.mu), size(at) / Math.sqrt(world.mu / size(at)));
    const place = add(scaled(at, Math.cos(angle)), ahead, Math.sin(angle));
    return this.move(unit, this.space.from(host, place, this.origin), g, undefined, budget, undefined, patience);
  }

  /** To a point, and into a circular orbit there. */
  move(unit: Mover, point: Vec3, g: number, arrive?: number, budget?: number, most?: number, patience?: number) {
    const { host, at } = this.space.about(point, this.origin);
    if (!host) {
      // In open space there is nothing to circle: come to rest in the frame.
      const offset = minus(point, this.origin);
      const goal: Goal = (t) => {
        const frame = this.space.drift(t);
        return { position: add(frame.position, this.space.thrustOut(offset)), velocity: frame.velocity };
      };
      return this.go(unit, goal, g, 'Move', { arrive, budget, most, patience });
    }
    const now = this.space.world(host, this.space.elapsed);
    const state = this.space.state(unit, this.origin);
    const along = circular(at, minus(state.velocity, now.velocity), now.mu);
    const goal: Goal = (t) => {
      const world = this.space.world(host, t);
      return { position: add(world.position, at), velocity: add(world.velocity, along) };
    };
    return this.go(unit, goal, g, 'Move', { arrive, budget, most, patience });
  }

  /** Put a picket ahead or astern on the contact's orbit. Rotate both
   * position and velocity, or the inside of a turn can intersect the world. */
  alongside(unit: Mover, contact: Motion, shift: Vec3, g: number) {
    const { space, origin } = this;
    const { host, at } = space.about(contact.position, origin);
    if (!host) return this.meet(unit, contact, shift, g, 'Move');
    const world = space.world(host, space.elapsed);
    const from = space.state(contact, origin);
    const normal = cross(at, minus(from.velocity, world.velocity));
    if (size(normal) < 1e-8) return this.meet(unit, contact, shift, g, 'Move');
    const axis = scaled(normal, 1 / size(normal));
    const side = Math.sign(dot(cross(axis, at), space.thrustOut(shift))) || 1;
    const angle = side * 2 * Math.asin(Math.min(1, size(shift) / (2000 * size(at))));
    const rotate = (v: Vec3) => add(add(scaled(v, Math.cos(angle)), cross(axis, v), Math.sin(angle)), axis, dot(axis, v) * (1 - Math.cos(angle)));
    const goal: Goal = (t) => {
      const centre = space.world(host, t);
      const next = space.planner.fly(from, [], t, 900);
      const turn = (p: Vec3, c: Vec3) => add(c, rotate(minus(p, c)));
      return { position: turn(next.position, centre.position), velocity: turn(next.velocity, centre.velocity) };
    };
    return this.go(unit, goal, g, 'Move', {});
  }

  /** A place to stand off a contact, on this side of her. Where that is too
   * near the world, it is ahead or astern of her on her own orbit. */
  beside(contact: Motion, from: Vec3, reach: number): Vec3 {
    const { space, origin } = this;
    const off = minus(from, contact.position);
    const straight = scaled(off, reach / Math.max(1, size(off)));
    const { host } = space.about(contact.position, origin);
    if (!host) return straight;
    const spot = space.about(add(contact.position, straight), origin);
    if (size(spot.at) - space.sightRadius(host) > 500) return straight;
    const world = space.world(host, space.elapsed);
    const along = space.thrustIn(minus(space.state(contact, origin).velocity, world.velocity));
    const side = off[0] * along[0] + off[1] * along[1] + off[2] * along[2] < 0 ? -1 : 1;
    return scaled(along, (side * reach) / Math.max(1e-9, size(along)));
  }
  // An offset that goes round the world with the contact it belongs to.
  private carried(from: State, shift: Vec3): (at: State) => Vec3 {
    const host = size(shift) > 100 ? this.space.hostOf(from.position) : undefined;
    if (!host) return () => shift;
    const about = (at: State) => {
      const world = this.space.world(host, at.elapsed);
      return { r: minus(at.position, world.position), v: minus(at.velocity, world.velocity) };
    };
    const start = about(from);
    const spin = cross(start.r, start.v);
    if (size(spin) < 1e-6) return () => shift;
    const n = scaled(spin, 1 / size(spin));
    return (at) => {
      const { r } = about(at);
      const angle = Math.atan2(dot(cross(start.r, r), n), dot(start.r, r));
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return add(add(scaled(shift, c), cross(n, shift), s), n, dot(n, shift) * (1 - c));
    };
  }

  /** Beside a contact with her speed matched, or straight past her. The place
   * goes round the world with her, or with `still` keeps its direction. */
  meet(
    unit: Mover,
    contact: Motion & { course?: Course },
    offset: Vec3,
    g: number,
    kind: CourseKind,
    opts: { arrive?: number; match?: boolean; budget?: number; most?: number; target?: number; still?: boolean; patience?: number } = {},
  ) {
    const from = this.space.state(contact, this.origin);
    const burns = this.burns(contact.course);
    const place = this.space.thrustOut(offset);
    const shift = opts.still ? () => place : this.carried(from, place);
    const { planner } = this.space;
    // Asked for one time after another, she is flown on from the last.
    let last = from;
    const goal: Goal = (t) => {
      if (t < last.elapsed) last = from;
      if (t > last.elapsed) last = planner.fly(last, burns, t, 900);
      return { position: add(last.position, shift(last)), velocity: last.velocity };
    };
    return this.go(unit, goal, g, kind, opts);
  }

  /** One burn into a circular orbit where she is. */
  hold(unit: Mover, g: number): Course | Refusal {
    const { host, at } = this.space.about(unit.position, this.origin);
    const { tick: ticks } = this.clock();
    const none: Course = { kind: 'Hold', burns: [], depart: ticks * physicsStep, arrive: ticks * physicsStep, deltaV: 0, closing: 0 };
    if (!host) return none;
    const world = this.space.world(host, this.space.elapsed);
    const state = this.space.state(unit, this.origin);
    const v = minus(state.velocity, world.velocity);
    const change = this.space.thrustIn(minus(circular(at, v, world.mu), v));
    const dv = size(change);
    if (dv < 5) return none;
    if (dv > unit.deltaV) return 'Too far for the Δv left';
    const count = Math.max(1, Math.ceil(dv / (g * gravity) / physicsStep));
    const thrust = change.map((x) => x / (count * physicsStep)) as Vec3;
    return {
      ...none,
      burns: [{ from: ticks, to: ticks + count, thrust }],
      arrive: (ticks + count) * physicsStep,
      deltaV: dv,
    };
  }

  /** The burn that opens the most range, or puts a world in between. With
   * nobody to run from it is the one that climbs furthest. */
  flee(unit: Mover, threats: (Motion & { course?: Course })[], g: number, budget: number, horizon = 3600): Course | Refusal {
    const { planner } = this.space;
    const state = this.space.state(unit, this.origin);
    const accel = (g * gravity) / 1000;
    const { tick: ticks } = this.clock();
    const spend = Math.min(budget, unit.deltaV) / 1000;
    if (spend < 0.05) return 'Too far for the Δv left';
    const seconds = Math.min(horizon, Math.ceil(spend / accel / physicsStep) * physicsStep);
    const until = state.elapsed + horizon;
    const foes = threats.map((t) => this.ahead(t, horizon).position);
    let best: { score: number; way: Vec3 } | undefined;
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          const long = Math.hypot(x, y, z);
          if (!long || long === Math.SQRT2) continue;
          const way = [x / long, y / long, z / long] as Vec3;
          const thrust = way.map((n) => n * accel) as Vec3;
          let lowest = Infinity;
          const end = planner.fly(state, [{ from: state.elapsed, to: state.elapsed + seconds, thrust }], until, 60, (s) => {
            lowest = Math.min(lowest, planner.height(s));
          });
          if (end.impact || lowest < 150) continue;
          const range = foes.length ? Math.min(...foes.map((p) => size(minus(p, end.position)))) : planner.height(end);
          const hidden = foes.length > 0 && foes.every((p) => planner.hidden(p, end.position, until));
          const score = range + (hidden ? 40_000 : 0);
          if (!best || score > best.score) best = { score, way };
        }
    if (!best) return 'The way there runs through a world';
    const thrust = this.space.thrustIn(best.way.map((n) => n * accel) as Vec3);
    const count = Math.round(seconds / physicsStep);
    return {
      kind: 'Break off',
      burns: [{ from: ticks, to: ticks + count, thrust }],
      depart: ticks * physicsStep,
      arrive: (ticks + count) * physicsStep,
      deltaV: accel * seconds * 1000,
      closing: 0,
    };
  }
}
