import type { Vec3 } from '../astro/kepler';
import { G } from './controls';
import { predictCourseSteps, type Course, type Flyby } from './course-ahead';
import { availableDeltaV, type MassProfile } from './fuel';
import {
  ALIGNED,
  HELM_TURN_RATE,
  burnDirection,
  burnFrame,
  flyHandSteps,
  helmThrottles,
  stride,
  type BurnAxis,
  type HandBurn,
} from './hand-helm';
import { subtract, type Propagator, type State } from './propagator';
import type { Steps } from './steps';

// The planner of slingshots. Asked for a pass of a world, so far above it and
// behind it or ahead of it, it finds the burn that leads there: when to light
// the drive, along which way and for how long.
//
// Every answer is flown, not reckoned: the burn as the helm burns it, bow
// first, and then the coast under the pull of everything. What is reckoned
// with two bodies is only where to begin looking.
//
// How a pass misses is read in the plane square to the way she comes in, far
// out where that way is still straight. There the miss moves evenly with a
// burn, where the low point itself does not, so a few flights find it.
// Distances are km, speeds km/s.

const TAU = 2 * Math.PI;
const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const unit = (v: Vec3): Vec3 => scale(v, 1 / (norm(v) || 1));
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

// The settings of the drive she can use, the gentlest first.
const settings = (most = Infinity) => helmThrottles.filter((step, i) => !i || step.g <= most);

// The Moon takes its article.
const called = (name: string) => (name === 'Moon' ? 'the Moon' : name);

/** Behind the world she is dragged along by it and gains, ahead of it she is held back and loses. */
export type PassSide = 'behind' | 'ahead';

/** The pass that is asked for. */
export interface PassWish {
  /** The world to swing past, by its place in the layout. */
  world: number;
  side: PassSide;
  /** How far above its surface, in km. */
  altitude: number;
  /** Which time round her orbit she leaves on, from 0. Left out, the first that gives the pass. */
  lap?: number;
  /** How long the burn is, from 0, which only just gets there, to 1. Left out, the one that gives most. */
  haste?: number;
}

/** Her as she is flown from: where, with what in the tank, and which way the bow points. */
export interface Craft {
  state: State;
  fuel: number;
  bow: Vec3;
  /** Another ship than Aurora burns on her own mass. */
  mass?: MassProfile;
  /** The hardest she can burn just now, in g. */
  most?: number;
}

/** How she goes by a world: the low point of the pass, as it is flown. */
export interface Nearest {
  /** The low point from the world's centre, and above its surface. Below nothing she strikes it. */
  low: number;
  altitude: number;
  elapsed: number;
  /** Her speed past it while she is still far out, in km/s. */
  excess: number;
  /** Where she would go by if it did not pull, in the plane square to her way
   * in: along the world's own orbit plane, behind it above nothing and ahead
   * of it below, and off that plane. */
  along: number;
  off: number;
}

/** What the course she is on, or would be on, does at a world. */
export interface PassRead {
  altitude: number;
  elapsed: number;
  /** She strikes it. */
  hits: boolean;
  /** Not known where she does not come out of its hold again. */
  turn?: number;
  gain?: number;
}

export interface SwingPlan {
  /** Out of her orbit, or a touch on the way to a world she is already bound for. */
  kind: 'depart' | 'correct';
  wish: PassWish;
  burn: HandBurn;
  /** When to light it, and for how long under thrust. She comes about first, which takes its own time. */
  start: number;
  seconds: number;
  deltaV: number;
  /** Where she is about the world that holds her as the burn is lit and as it is cut. */
  from: Vec3;
  to: Vec3;
  /** The course from the cut on, and the pass it makes. */
  course: Course;
  pass: PassRead;
  /** Whether the pass is as far off as was asked. If not, it is the nearest to it this burn can do. */
  reached: boolean;
  /** How far that world stands off the plane she comes in on, in km. */
  offPlane: number;
  /** The time round it is and the length of the burn, as a wish gives them, and how many times round were looked at. */
  lap: number;
  laps: number;
  haste: number;
  /** From one time round to the next, in seconds. */
  every: number;
}
export type SwingAnswer = SwingPlan | { reason: string };

// Nothing nearer than this is planned: the low point is only as good as the hand on the drive.
export const LEAST_PASS_KM = 100;
/** A pass this near the distance asked for, as a part of it, is on the plan. */
export const PASS_SLACK = 0.08;
// The first burn is not asked for sooner than this, so there is time to read it.
const LEAD = 120;
// A burn no longer than this can be let go of at the right moment.
const LONGEST_TOUCH = 120;
// A burn that only just reaches a world, and the longest one offered, are apart by this part of the speed of escape.
const HASTE_SPAN = 0.1;
// Burn lengths tried where none was asked for. The slow ones bend most and cost least.
const hastes = [0.04, 0.1, 0.17, 0.28];

/** The worlds a pass can be planned of while `host` holds her: those that go
 * round it, or on the Sun's own orbit those the course she is on already meets. */
export function swingWorlds(g: Propagator, host: number, sites: readonly number[], course?: Course) {
  const { nodes } = g.layout;
  const round = sites.filter((i) => nodes[i].parent === host);
  const met = new Set(course?.legs.map((leg) => leg.host));
  return host === 0 ? round.filter((i) => met.has(i)) : round;
}

/** What a course does at a world. Nothing where it never comes into its hold. */
export function passOf(course: Course, world: number): PassRead | undefined {
  const flyby = course.flybys.find((pass) => pass.host === world);
  if (flyby) return passFrom(flyby);
  const leg = course.legs.find((item) => item.host === world);
  if (!leg) return;
  const down = leg.marks.find((mark) => mark.kind === 'impact');
  if (down) return { altitude: 0, elapsed: down.elapsed, hits: true };
  const lows = leg.marks.filter((mark) => mark.kind === 'periapsis');
  if (!lows.length) return;
  const low = lows.reduce((a, b) => (a.altitude <= b.altitude ? a : b));
  return { altitude: low.altitude, elapsed: low.elapsed, hits: false };
}
const passFrom = ({ altitude, elapsed, turn, gain }: Flyby): PassRead => ({ altitude, elapsed, hits: false, turn, gain });

// How she goes by, from where she is about the world near the low point.
function readNearest(g: Propagator, state: State, world: number, inbound: boolean): Nearest {
  const { parent, body } = g.layout.nodes[world];
  g.seek(state.elapsed);
  const centre = g.position(3 * world);
  const out = subtract(centre, g.position(3 * parent));
  const [own, greater] = g.velocities([3 * world, 3 * parent], state.elapsed);
  const r = subtract(state.position, centre);
  const v = subtract(state.velocity, own);
  const mu = g.mu[world];
  const h = cross(r, v);
  const excess = Math.sqrt(Math.max(1e-6, dot(v, v) - (2 * mu) / norm(r)));
  const bend = subtract(scale(cross(v, h), 1 / mu), unit(r));
  const e = Math.max(1 + 1e-9, norm(bend));
  const low = dot(h, h) / mu / (1 + e);
  // The way she comes in, from the shape of the pass.
  const toLow = unit(bend);
  const square = cross(unit(h), toLow);
  const lean = Math.sqrt(e * e - 1);
  const way = toLow.map((x, i) => (x + lean * square[i]) / e) as Vec3;
  const miss = scale(cross(way, unit(h)), norm(h) / excess);
  // Behind is on one hand of her way in for one who climbs to the world's
  // orbit, and on the other for one who falls back to it.
  const climbs = dot(way, unit(out));
  const falls = climbs < -0.5 || (inbound && climbs < 0.5);
  const flat = unit(cross(way, cross(out, subtract(own, greater))));
  return {
    low,
    altitude: low - body.radiusKm,
    elapsed: state.elapsed,
    excess,
    along: dot(miss, flat) * (falls ? -1 : 1),
    off: dot(miss, cross(way, flat)),
  };
}

/**
 * Fly a state on with the drive dark to where it is nearest a world, and read
 * the pass there. Nothing where it comes no nearer by `until`, or strikes
 * something else first. The state is moved in place. A low point before
 * `after` is one of the orbit she leaves and does not count.
 */
export function* nearestSteps(
  g: Propagator,
  state: State,
  world: number,
  after: number,
  until: number,
): Steps<Nearest | undefined> {
  const { parent, body } = g.layout.nodes[world];
  const longest = parent === 0 ? 5 * 86400 : 4 * 3600;
  g.seek(state.elapsed);
  const inbound =
    norm(subtract(state.position, g.position(3 * parent))) >
    norm(subtract(g.position(3 * world), g.position(3 * parent)));
  let last = norm(subtract(state.position, g.position(3 * world)));
  let closing = false;
  for (let n = 0; n < 900 && state.elapsed < until; n++) {
    yield;
    g.seek(state.elapsed);
    g.step(state, Math.min(stride(g, state, longest), until - state.elapsed));
    if (state.impact) return state.impact === body.name ? readNearest(g, state, world, inbound) : undefined;
    const range = norm(subtract(state.position, g.position(3 * world)));
    if (range >= last && closing && state.elapsed > after && range < norm(subtract(state.position, g.position(3 * parent))))
      return readNearest(g, state, world, inbound);
    closing = range < last;
    last = range;
  }
}

// How far out she has to go by, were there no pull, for the low point that is asked for.
const reachOf = (low: number, excess: number, mu: number) => Math.sqrt(low * low + (2 * mu * low) / excess ** 2);

/** Her orbit with the drive dark, kept as it is flown so that no part of it is flown twice. */
export class DarkCoast {
  private readonly fixes: State[];
  constructor(
    private readonly g: Propagator,
    from: State,
    private readonly every = 300,
  ) {
    this.fixes = [structuredClone(from)];
  }
  get from() {
    return this.fixes[0].elapsed;
  }
  /** Where she is at a moment. She may be down by then. */
  *at(elapsed: number): Steps<State> {
    const { fixes, g, every } = this;
    while (fixes.at(-1)!.elapsed < elapsed && !fixes.at(-1)!.impact) {
      yield;
      const last = fixes.at(-1)!;
      fixes.push(g.coast(structuredClone(last), last.elapsed + every));
    }
    const near = fixes[clamp(Math.floor((elapsed - this.from) / every), 0, fixes.length - 1)];
    const state = structuredClone(near);
    return near.elapsed < elapsed ? g.coast(state, elapsed) : state;
  }
}

// ── Where to begin looking: two bodies and a push along the orbit ───────

// The time from the low point of an orbit to an angle past it.
function timeTo(angle: number, e: number, p: number, mu: number) {
  const a = p / Math.abs(1 - e * e);
  const pace = Math.sqrt(a ** 3 / mu);
  if (e < 1) {
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(angle / 2));
    return (E - e * Math.sin(E)) * pace;
  }
  const F = 2 * Math.atanh(clamp(Math.sqrt((e - 1) / (e + 1)) * Math.tan(angle / 2), -1 + 1e-12, 1 - 1e-12));
  return (e * Math.sinh(F) - F) * pace;
}

interface Meeting {
  /** How far the world is ahead of the place where she climbs through its orbit, when she is there. */
  lead: number;
  seconds: number;
  /** How far it stands off the plane of her orbit then. */
  high: number;
}
/** Where a push at once would take her, and where the world is by then. */
function meeting(g: Propagator, state: State, host: number, world: number, deltaV: number): Meeting {
  g.seek(state.elapsed);
  const r = subtract(state.position, g.position(3 * host));
  const own = subtract(state.velocity, g.velocity(3 * host, state.elapsed));
  const v = scale(own, 1 + deltaV / norm(own));
  const mu = g.mu[host];
  const h = cross(r, v);
  const up = unit(h);
  const bend = subtract(scale(cross(v, h), 1 / mu), unit(r));
  const e = Math.max(1e-6, norm(bend));
  const p = dot(h, h) / mu;
  const toLow = unit(bend);
  const beside = cross(up, toLow);
  const now = timeTo(Math.atan2(dot(r, beside), dot(r, toLow)), e, p, mu);
  let there = subtract(g.position(3 * world), g.position(3 * host));
  let angle = Math.PI;
  let seconds = 0;
  for (let n = 0; n < 4; n++) {
    angle = Math.acos(clamp((p / norm(there) - 1) / e, -1, 1));
    seconds = timeTo(Math.min(angle, Math.PI - 1e-6), e, p, mu) - now;
    g.seek(state.elapsed + seconds);
    there = subtract(g.position(3 * world), g.position(3 * host));
  }
  const place = toLow.map((x, i) => x * Math.cos(angle) + beside[i] * Math.sin(angle)) as Vec3;
  g.seek(state.elapsed);
  return { lead: Math.atan2(dot(there, cross(up, place)), dot(there, place)), seconds, high: dot(there, up) };
}

// The push that only just climbs from where she is to the orbit of a world.
function leastPush(r: number, speed: number, mu: number, far: number) {
  return Math.sqrt(2 * mu * (1 / r - 1 / (r + far))) - speed;
}

// ── The search ──────────────────────────────────────────────────────────

// Fly a burn as the helm does: come about, burn for that long, let go.
function* burnSteps(g: Propagator, { state, fuel, bow, mass }: Craft, burn: HandBurn, seconds: number, sites: readonly number[]) {
  const flown = structuredClone(state);
  g.seek(flown.elapsed);
  const host = g.orbitalHost(flown.position, sites) ?? 0;
  const r = subtract(flown.position, g.position(3 * host));
  const v = subtract(flown.velocity, g.velocity(3 * host, flown.elapsed));
  const off = Math.acos(clamp(dot(bow, burnDirection(burn.axis, r, v)), -1, 1));
  let left = seconds + Math.max(0, off - ALIGNED) / HELM_TURN_RATE;
  let spent = 0;
  // Her orbit turns while she comes about, so that takes a little more or less than it looks.
  for (let n = 0; n < 4 && left > 1e-3 && fuel > 0 && !flown.impact; n++) {
    const part = yield* flyHandSteps(g, flown, fuel, burn, flown.elapsed + left, sites, bow, mass);
    ({ fuel, bow } = part);
    spent += part.spent;
    left = seconds - spent / (burn.g * G);
  }
  return { state: flown, fuel, spent, from: r, host };
}

interface Trial {
  at: number;
  near: Nearest;
  /** How far the miss is from the one asked for, in km. Nothing where they are the same. */
  error: number;
  low: number;
}

/**
 * Find the burn for a pass. `coast` is her orbit from now on with the drive
 * dark. `last` is the plan she had for the same orbit, whose time round and
 * length are kept while they still give what is asked. It is flown a step at
 * a time, and the cursor may be moved between two steps.
 */
export function* departSteps(
  g: Propagator,
  coast: DarkCoast,
  craft: Omit<Craft, 'state'>,
  now: number,
  wish: PassWish,
  sites: readonly number[],
  last?: SwingPlan,
): Steps<SwingAnswer> {
  const { world, side, altitude } = wish;
  const { parent: host, body } = g.layout.nodes[world];
  const mu = g.mu[host];
  const pull = g.mu[world];
  const name = called(body.name);
  const throttles = settings(craft.most);
  const burn: HandBurn = { axis: 'prograde', g: throttles.at(-1)!.g };
  const thrust = burn.g * G;
  const asked = body.radiusKm + Math.max(LEAST_PASS_KM, altitude);
  const hand = side === 'behind' ? 1 : -1;

  if (burn.g < helmThrottles[1].g) return { reason: 'The drive cannot give the thrust for it just now' };

  const earliest = now + LEAD;
  const first = yield* coast.at(earliest);
  g.seek(first.elapsed);
  if (first.impact || g.orbitalHost(first.position, sites) !== host)
    return { reason: 'She does not stay about ' + called(g.layout.nodes[host].body.name) + ' long enough to plan from' };
  const r = subtract(first.position, g.position(3 * host));
  const v = subtract(first.velocity, g.velocity(3 * host, first.elapsed));
  const far = norm(subtract(g.position(3 * world), g.position(3 * host)));
  const axis = 1 / (2 / norm(r) - dot(v, v) / mu);
  if (!(axis > 0)) return { reason: 'She is leaving ' + called(g.layout.nodes[host].body.name) + '. Slow her into an orbit first' };
  if (norm(r) > 0.8 * far) return { reason: 'She is too far out. Start from an orbit well inside that of ' + name };
  const period = TAU * Math.sqrt(axis ** 3 / mu);
  const months = TAU * Math.sqrt(far ** 3 / (mu + pull));
  // Between two times that world stands the same way to her orbit.
  const again = period / (1 - period / months);
  // Half its own way round takes it through her plane at least once.
  const laps = clamp(Math.floor(months / 2 / again), 1, 90);
  const tank = availableDeltaV(craft.fuel, craft.mass);
  const span = HASTE_SPAN * Math.sqrt((2 * mu) / norm(r));

  /** The moment on a time round at which a push meets the world, by two bodies. */
  function* seek(lap: number, push: (state: State, reach: number) => number) {
    let at = earliest;
    let met: Meeting | undefined;
    let deltaV = 0;
    let state = first;
    for (let n = 0; n < 9; n++) {
      yield;
      state = yield* coast.at(at);
      if (state.impact) return;
      g.seek(state.elapsed);
      const arrive = met ? state.elapsed + met.seconds : state.elapsed;
      const from = norm(subtract(state.position, g.position(3 * host)));
      const speed = norm(subtract(state.velocity, g.velocity(3 * host, state.elapsed)));
      g.seek(arrive);
      const reach = norm(subtract(g.position(3 * world), g.position(3 * host)));
      deltaV = push(state, leastPush(from, speed, mu, reach));
      met = meeting(g, state, host, world, deltaV);
      // The first look runs on to the next time it stands right, the others close in on it.
      const turn = n ? met.lead : (met.lead + TAU) % TAU;
      const move = (turn / TAU) * again + (n ? 0 : lap * again);
      at = Math.max(earliest, at + move);
      if (n && Math.abs(move) < 5) break;
    }
    return { at, met: met!, deltaV };
  }
  const pushFor = (haste: number) => (_: State, least: number) => Math.max(0.005, least + span * haste * haste);

  function* flyFrom(at: number, seconds: number, arrive: number) {
    const state = yield* coast.at(at);
    const flown = yield* burnSteps(g, { ...craft, state }, burn, seconds, sites);
    const ahead = arrive - at;
    return yield* nearestSteps(g, flown.state, world, at + 0.4 * ahead, at + 2.2 * ahead + 3 * 86400);
  }
  const grade = (at: number, near: Nearest): Trial => {
    const wide = reachOf(asked, near.excess, pull);
    // Where that world stands farther off her plane than the pass is wide, she goes by as near as she can.
    const along = Math.sqrt(Math.max(0, wide * wide - near.off ** 2));
    return { at, near, error: near.along - hand * along, low: near.low };
  };

  /** The start that gives the pass for a length of burn. */
  function* solve(lap: number, haste: number, hint?: number) {
    const begin = yield* seek(lap, pushFor(haste));
    if (!begin) return;
    const { deltaV } = begin;
    if (deltaV > 0.95 * tank) return { short: deltaV };
    const seconds = deltaV / thrust;
    const arrive = begin.at + begin.met.seconds;
    // The burn is a push at its middle, and she comes about before it.
    const start = Math.max(earliest, hint ?? begin.at - seconds / 2 - 8);
    const near = yield* flyFrom(start, seconds, arrive);
    if (!near) return;
    let a = grade(start, near);
    let best = a;
    let step = clamp(a.error / 100, -0.04 * period, 0.04 * period) || 30;
    for (let n = 0; n < 8 && Math.abs(best.error) > 25; n++) {
      let next: Nearest | undefined;
      let at = a.at;
      // A step that loses the world is taken back by half.
      for (let tries = 0; tries < 3 && !next; tries++, step /= 2) {
        at = Math.max(earliest, a.at + step);
        next = yield* flyFrom(at, seconds, arrive);
      }
      if (!next) break;
      const b = grade(at, next);
      if (Math.abs(b.error) < Math.abs(best.error)) best = b;
      const slope = (b.error - a.error) / (b.at - a.at);
      if (!Number.isFinite(slope) || !slope) break;
      step = clamp(-b.error / slope, -0.04 * period, 0.04 * period);
      a = b;
    }
    if (Math.abs(best.error) > 0.05 * reachOf(asked, best.near.excess, pull) + 100) return;
    return { ...best, seconds, haste, lap };
  }
  type Found = { at: number; near: Nearest; low: number; seconds: number; haste: number; lap: number };
  function* plan(found: Found): Steps<SwingPlan | undefined> {
    const state = yield* coast.at(found.at);
    const flown = yield* burnSteps(g, { ...craft, state }, burn, found.seconds, sites);
    const course = yield* predictCourseSteps(g, flown.state, host, sites);
    const pass = passOf(course, world);
    if (!pass || pass.hits) return;
    return {
      kind: 'depart',
      wish,
      burn,
      start: found.at,
      seconds: found.seconds,
      deltaV: flown.spent,
      from: flown.from,
      to: course.legs[0].start.r,
      course,
      pass,
      reached: near(pass.altitude + body.radiusKm, asked),
      offPlane: Math.abs(found.near.off),
      lap: found.lap,
      laps,
      haste: found.haste,
      every: again,
    };
  }
  // Whether a pass does what its side is for, and which of two does more.
  const serves = (it: SwingPlan) => it.reached && hand * (it.pass.gain ?? 0) > 0;
  const better = (a: SwingPlan | undefined, b: SwingPlan) => {
    if (!a) return b;
    if (serves(a) !== serves(b)) return serves(b) ? b : a;
    if (serves(a)) return hand * b.pass.gain! > hand * a.pass.gain! ? b : a;
    const miss = (it: SwingPlan) => Math.abs(it.pass.altitude - altitude);
    return miss(b) < miss(a) ? b : a;
  };
  let short: number | undefined;
  function* leave(lap: number, tries: readonly number[], hint?: number) {
    let best: SwingPlan | undefined;
    for (const haste of tries) {
      const found = yield* solve(lap, haste, hint);
      if (found && 'short' in found) {
        short = Math.min(short ?? Infinity, found.short!);
        continue;
      }
      const made = found && (yield* plan(found));
      if (made) best = better(best, made);
    }
    return best;
  }

  const lengths = wish.haste === undefined ? hastes : [wish.haste];
  if (last && last.kind === 'depart' && last.wish.world === world) {
    // What she had, with the pass moved: one length on one time round.
    const lap = wish.lap ?? last.lap;
    const kept = yield* leave(lap, [wish.haste ?? last.haste], lap === last.lap && wish.haste === undefined ? last.start : undefined);
    if (kept && (serves(kept) || (wish.lap !== undefined && wish.haste !== undefined))) return kept;
  }
  if (wish.lap !== undefined) {
    const made = yield* leave(wish.lap, lengths);
    if (made) return made;
  } else {
    let best: SwingPlan | undefined;
    let tried = 0;
    for (let lap = 0; lap < laps && tried < 4 && !(short !== undefined && !best); lap++) {
      if (lap) {
        // Only a time round on which that world stands near enough her plane is worth flying.
        const look = yield* seek(lap, pushFor(0.2));
        if (!look || Math.abs(look.met.high) > 0.7 * reachOf(asked, 1, pull)) continue;
      }
      tried++;
      const made = yield* leave(lap, lengths);
      if (made) best = better(best, made);
      if (best && serves(best)) return best;
    }
    if (best) return best;
  }
  if (short !== undefined)
    return { reason: 'The way to ' + name + ' takes ' + short.toFixed(1) + ' km/s. Her tank holds ' + tank.toFixed(1) };
  return { reason: 'No burn along her orbit makes that pass. Try another distance, or leave later' };
}

const near = (low: number, asked: number) => Math.abs(low - asked) < 0.03 * asked + 25;

/**
 * Find the touch of the drive that brings a pass she is already bound for to
 * the distance that is asked for: the least of the six burns, lit now. Its
 * throttle is the gentlest that does it in two minutes, since it is let go of
 * by hand. `pass` is when she goes by on the course she is on.
 */
export function* correctSteps(
  g: Propagator,
  craft: Craft,
  wish: PassWish,
  sites: readonly number[],
  pass: number,
): Steps<SwingAnswer> {
  const { world, side, altitude } = wish;
  const { body } = g.layout.nodes[world];
  const { state } = craft;
  const pull = g.mu[world];
  const asked = body.radiusKm + Math.max(LEAST_PASS_KM, altitude);
  const hand = side === 'behind' ? 1 : -1;
  const ahead = Math.max(600, pass - state.elapsed);
  const fly = (from: State) => nearestSteps(g, from, world, state.elapsed + 0.3 * ahead, state.elapsed + 3 * ahead);

  const dark = yield* fly(structuredClone(state));
  if (!dark) return { reason: 'She no longer comes near ' + called(body.name) };
  g.seek(state.elapsed);
  const holds = g.orbitalHost(state.position, sites) ?? 0;
  const frame = burnFrame(
    subtract(state.position, g.position(3 * holds)),
    subtract(state.velocity, g.velocity(3 * holds, state.elapsed)),
  );
  // How far each way of burning moves the miss, a km/s of it. The nearer she
  // is the less it moves, so the push it is read from grows as she comes in.
  const probe = clamp(400 / ahead, 0.0005, 0.02);
  const wide = reachOf(asked, dark.excess, pull);
  const pairs: { axes: [BurnAxis, BurnAxis]; way: Vec3 }[] = [
    { axes: ['prograde', 'retrograde'], way: frame.prograde },
    { axes: ['radialOut', 'radialIn'], way: frame.radialOut },
    { axes: ['normal', 'antinormal'], way: frame.normal },
  ];
  type Touch = { axes: [BurnAxis, BurnAxis]; push: number; gives: number; moves: [number, number]; serves: boolean };
  let best: Touch | undefined;
  for (const { axes, way } of pairs) {
    const pushed = structuredClone(state);
    pushed.velocity = pushed.velocity.map((x, i) => x + probe * way[i]) as Vec3;
    const moved = yield* fly(pushed);
    if (!moved) continue;
    const a = (moved.along - dark.along) / probe;
    const b = (moved.off - dark.off) / probe;
    const size = a * a + b * b;
    if (!(size > 0)) continue;
    // Where the line that burn moves the miss along meets the ring of passes
    // at the distance asked for. Off it altogether, where it comes nearest.
    const middle = -(dark.along * a + dark.off * b) / size;
    const short = wide * wide - (dark.along ** 2 + dark.off ** 2 - middle ** 2 * size);
    const half = short > 0 ? Math.sqrt(short / size) : 0;
    for (const push of half ? [middle - half, middle + half] : [middle]) {
      if (Math.abs(push) > Math.min(1.5, 0.95 * availableDeltaV(craft.fuel, craft.mass))) continue;
      const along = dark.along + a * push;
      const touch: Touch = {
        axes,
        push,
        gives: Math.hypot(along, dark.off + b * push),
        moves: [a, b],
        serves: false,
      };
      // As good as there is good enough: the last of it can cost a hundred times the rest.
      touch.serves = Math.abs(touch.gives - wide) < PASS_SLACK * wide && along * hand > -0.02 * wide;
      const nearer = Math.abs(touch.gives - wide);
      if (
        !best ||
        (touch.serves !== best.serves
          ? touch.serves
          : touch.serves
            ? Math.abs(push) < Math.abs(best.push)
            : nearer < Math.abs(best.gives - wide) - 1 ||
              (nearer < Math.abs(best.gives - wide) + 1 && Math.abs(push) < Math.abs(best.push)))
      )
        best = touch;
    }
  }
  if (!best) return { reason: 'No burn from here makes that pass' };

  // Then as it is burned. A push of any size does not move the miss evenly, so
  // it is closed in on from both sides. What is counted is the place along the
  // line the miss moves on, which goes one way as the push grows.
  const { axes, moves } = best;
  const throttles = settings(craft.most);
  const { g: throttle } =
    throttles.find((step) => Math.abs(best.push) / (step.g * G) <= LONGEST_TOUCH) ?? throttles.at(-1)!;
  const long = Math.hypot(...moves);
  const place = ({ along, off }: Nearest) => (along * moves[0] + off * moves[1]) / long;
  const sign = Math.sign(place(dark) + long * best.push) || 1;
  const short = (made: Nearest) => {
    const at = place(made);
    const aside = made.along ** 2 + made.off ** 2 - at * at;
    return at - sign * Math.sqrt(Math.max(0, reachOf(asked, made.excess, pull) ** 2 - aside));
  };
  type Side = { push: number; by: number };
  let last: Side = { push: 0, by: short(dark) };
  let under: Side | undefined = last.by < 0 ? last : undefined;
  let over: Side | undefined = last.by < 0 ? undefined : last;
  let { push } = best;
  let kept: { push: number; error: number; made: Nearest } | undefined;
  for (let n = 0; n < 8; n++) {
    const burn: HandBurn = { axis: axes[push >= 0 ? 0 : 1], g: throttle };
    const flown = yield* burnSteps(g, craft, burn, Math.abs(push) / (throttle * G), sites);
    const made = yield* fly(flown.state);
    if (!made) {
      // Thrown wide of that world altogether: not so hard.
      push = (push + last.push) / 2;
      continue;
    }
    const error = Math.abs(Math.hypot(made.along, made.off) - reachOf(asked, made.excess, pull));
    if (!kept || error < kept.error) kept = { push, error, made };
    const now: Side = { push, by: short(made) };
    if (error < 15 || Math.abs(now.by) < 15) break;
    // The end that stays put counts for half, so that it is given up in its turn.
    if (now.by < 0) {
      if (under === last && over) over = { ...over, by: over.by / 2 };
      under = now;
    } else {
      if (over === last && under) under = { ...under, by: under.by / 2 };
      over = now;
    }
    const [a, b] = under && over ? [under, over] : [last, now];
    const slope = (b.by - a.by) / (b.push - a.push);
    if (!(slope > 0)) break;
    const next = b.push - b.by / slope;
    last = now;
    push = clamp(next, push - 2 * Math.abs(best.push) - 0.002, push + 2 * Math.abs(best.push) + 0.002);
  }
  if (!kept) return { reason: 'No burn from here makes that pass' };
  const burn: HandBurn = { axis: axes[kept.push >= 0 ? 0 : 1], g: throttle };
  const seconds = Math.abs(kept.push) / (throttle * G);
  const flown = yield* burnSteps(g, craft, burn, seconds, sites);
  g.seek(flown.state.elapsed);
  const course = yield* predictCourseSteps(g, flown.state, g.orbitalHost(flown.state.position, sites) ?? 0, sites);
  const made = passOf(course, world);
  if (!made || made.hits) return { reason: 'No burn from here makes that pass' };
  return {
    kind: 'correct',
    wish,
    burn,
    start: state.elapsed,
    seconds,
    deltaV: flown.spent,
    from: flown.from,
    to: course.legs[0].start.r,
    course,
    pass: made,
    reached: near(made.altitude + body.radiusKm, asked),
    offPlane: Math.abs(kept.made.off),
    lap: 0,
    laps: 1,
    haste: 0,
    every: 0,
  };
}

/** The pass close up, seen from above with that world on its way to the right: behind it is left of it. */
export interface PassSketch {
  points: [number, number][];
  low: [number, number];
  /** That world, and how far out the sketch reaches, in km. */
  radius: number;
  reach: number;
}

export function closeUp(look: Propagator, { course, pass }: SwingPlan, world: number): PassSketch | undefined {
  const leg = course.legs.find((it) => it.host === world);
  const { body, parent } = look.layout.nodes[world];
  if (!leg || leg.points.length < 3) return;
  const far = leg.points.map((p) => norm(p));
  const at = Math.min(Math.max(far.indexOf(Math.min(...far)), 1), leg.points.length - 2);
  const up = cross(leg.points[at], subtract(leg.points[at + 1], leg.points[at - 1]));
  const tall = (up[2] < 0 ? -1 : 1) / (norm(up) || 1);
  const out = up.map((x) => x * tall) as Vec3;
  look.seek(pass.elapsed);
  const way = subtract(look.velocity(3 * world, pass.elapsed), look.velocity(3 * parent, pass.elapsed));
  const lift = dot(way, out);
  const flat = way.map((x, i) => x - lift * out[i]) as Vec3;
  const right = unit(flat);
  const ahead = cross(out, right);
  const place = (p: Vec3): [number, number] => [dot(p, right), dot(p, ahead)];
  const reach = Math.max(3.2 * body.radiusKm, 1.45 * far[at]);
  return {
    points: leg.points.filter((_, i) => Math.min(far[i], far[i + 1] ?? far[i], far[i - 1] ?? far[i]) < 4 * reach).map(place),
    low: place(leg.points[at]),
    radius: body.radiusKm,
    reach,
  };
}
