import type { StarSystem } from '../astro/types';
import type { Vec3 } from '../astro/kepler';
import { Propagator, type State } from './propagator';
import { arcBetween } from './arc';
import { shadowed, sightRadius } from './sight';

// How to get from one orbit to another by burning a real drive, under the
// gravity of the whole system. A plan is at most two burns at a constant
// thrust with a coast between them. It is found by flying it: the burn is
// corrected until the ship arrives, with the same integrator the ship is
// flown with, so the figures a captain is quoted are the ones she gets.

export interface Burn {
  /** Flight seconds at which the drive is lit and cut. */
  from: number;
  to: number;
  /** km/s², in inertial axes. */
  thrust: Vec3;
}
export interface FlightPlan {
  burns: Burn[];
  depart: number;
  arrive: number;
  /** km/s spent on the way, and left over against the goal at the end. */
  deltaV: number;
  closing: number;
  /** km from the goal when the ship gets there. */
  miss: number;
  /** Lowest pass over a world on the way, in km above its air or ground. */
  lowest: number;
}
export type Goal = (elapsed: number) => { position: Vec3; velocity: Vec3 };
export type Refusal =
  | 'Too far for the Δv left'
  | 'The way there runs through a world'
  | 'That is too low to circle'
  | 'No course found';
/** Km above a world, or its air, that a course has to keep. */
const clearance = 50;

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const tick = 1 / 60;
// No course takes longer than this, in seconds.
const longest = 1.5 * 86_400;
interface Guess {
  T: number;
  j1: Vec3;
  j2: Vec3;
  deltaV: number;
  lowest: number;
}
// A free fall about one world, forwards or back.
function drift({ r, v }: { r: Vec3; v: Vec3 }, seconds: number, mu: number) {
  const steps = Math.min(40, Math.max(4, Math.ceil(Math.abs(seconds) / 40)));
  const h = seconds / steps;
  let [p, w] = [r, v];
  const pull = (at: Vec3) => at.map((x) => (-mu * x) / length(at) ** 3) as Vec3;
  let a = pull(p);
  for (let n = 0; n < steps; n++) {
    const half = w.map((x, i) => x + (a[i] * h) / 2) as Vec3;
    p = p.map((x, i) => x + half[i] * h) as Vec3;
    a = pull(p);
    w = half.map((x, i) => x + (a[i] * h) / 2) as Vec3;
  }
  return { r: p, v: w };
}
const whole = (seconds: number) => Math.max(tick, Math.ceil(seconds / tick - 1e-6) * tick);

// Gaussian elimination with pivoting, for the three or six unknowns.
function solve(m: number[][], b: number[]) {
  const n = b.length;
  const a = m.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[pivot][c])) pivot = r;
    if (Math.abs(a[pivot][c]) < 1e-30) return;
    [a[c], a[pivot]] = [a[pivot], a[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r][c] / a[c][c];
      for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}

export class Planner {
  private readonly gravity: Propagator;
  private readonly heavy: { offset: number; radius: number; mu: number }[];
  /** Steps flown to correct courses, over all ships and tries. */
  flown = 0;
  constructor(system: StarSystem, epoch: number) {
    this.gravity = new Propagator(system, epoch);
    this.heavy = this.gravity.layout.nodes
      .filter(({ body }) => body.radiusKm > 200)
      .map(({ body, index }) => ({ offset: 3 * index, radius: sightRadius(body), mu: this.gravity.mu[index] }));
  }

  // The next step on the way to a time `left` seconds off. Close to a world
  // the pull turns quickly and the steps are short. Far out, where every step
  // costs as much and nothing much happens, they are long.
  private stride(p: Vec3, left: number, most: number) {
    let turn = 0;
    for (const { offset, mu } of this.heavy) {
      const c = this.gravity.position(offset);
      turn = Math.max(turn, mu / Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) ** 3);
    }
    const h = Math.min(most, 0.1 / Math.sqrt(turn));
    return left / Math.max(1, Math.ceil(left / h - 1e-9));
  }

  /** Fly a state freely to a time, for goals that coast. */
  coast(state: State, until: number, most = 60) {
    const copy = structuredClone(state);
    this.gravity.seek(copy.elapsed);
    for (let t = copy.elapsed; until - t > 1e-9; ) {
      const h = this.stride(copy.position, until - t, most);
      this.gravity.step(copy, h);
      t += h;
    }
    copy.elapsed = until;
    return copy;
  }

  /** Fly a ship through her burns. The path is km from the solar centre. */
  fly(from: State, burns: Burn[], until: number, most = 60, watch?: (state: State) => void) {
    const state = structuredClone(from);
    const cuts = [from.elapsed, ...burns.flatMap((b) => [b.from, b.to]), until]
      .filter((t) => t >= from.elapsed && t <= until)
      .sort((a, b) => a - b);
    this.gravity.seek(state.elapsed);
    for (let i = 1; i < cuts.length; i++) {
      if (cuts[i] - cuts[i - 1] < 1e-9) continue;
      const mid = (cuts[i] + cuts[i - 1]) / 2;
      const thrust = burns.find((b) => b.from <= mid && mid <= b.to)?.thrust ?? [0, 0, 0];
      for (let t = cuts[i - 1]; cuts[i] - t > 1e-9; ) {
        const h = this.stride(state.position, cuts[i] - t, most);
        t += h;
        this.gravity.step(state, h, ...(thrust as Vec3));
        watch?.(state);
        if (state.impact) return state;
      }
      state.elapsed = cuts[i];
    }
    return state;
  }

  // Fly several variants of one plan side by side.
  private spread(from: State, thrusts: Vec3[][], t1: number, t2: number, T: number, most: number) {
    const states = thrusts.map(() => structuredClone(from));
    const start = from.elapsed;
    this.gravity.seek(start);
    let lowest = Infinity;
    const coast = T - t1 - t2;
    const legs: [number, number, number][] = [
      [start, start + t1, 0],
      [start + t1, start + t1 + coast, -1],
      [start + T - t2, start + T, 1],
    ];
    for (const [a, b, burn] of legs) {
      if (b - a < 1e-9) continue;
      const push = thrusts.map((t) => (burn < 0 ? undefined : t[burn]));
      for (let t = a; b - t > 1e-9; ) {
        const h = this.stride(states[0].position, b - t, most);
        t += h;
        this.gravity.stepAll(states, h, push);
        this.flown += states.length;
        lowest = Math.min(lowest, this.altitude(states[0].position));
        if (states[0].impact) return;
        for (const s of states) s.impact = null;
      }
      for (const s of states) s.elapsed = b;
    }
    return { states, lowest };
  }
  /** km above the nearest world at the state's own time. */
  height(state: State) {
    this.gravity.seek(state.elapsed);
    return this.altitude(state.position);
  }
  /** Whether a world stands between two places at a time. */
  hidden(a: Vec3, b: Vec3, elapsed: number) {
    this.gravity.seek(elapsed);
    return this.heavy.some(({ offset, radius }) => {
      const c = this.gravity.position(offset);
      return shadowed(minus(a, c), minus(b, c), radius);
    });
  }

  // Above the nearest world, with the cursor at this instant.
  private altitude(p: Vec3) {
    let low = Infinity;
    for (const { offset, radius } of this.heavy) {
      const c = this.gravity.position(offset);
      const h = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - radius;
      if (h < low) low = h;
    }
    return low;
  }

  // The world whose pull bends the way there the most.
  private anchor(at: State) {
    this.gravity.seek(at.elapsed);
    let best = this.heavy[0];
    let strongest = 0;
    for (const world of this.heavy) {
      const pull = world.mu / length(minus(at.position, this.gravity.position(world.offset))) ** 3;
      if (pull > strongest) {
        strongest = pull;
        best = world;
      }
    }
    return best;
  }
  // The coasts that join two places in a set time, both ways round the
  // world, with an impulse at either end. They are where the burns start from.
  private guesses(
    from: State,
    end: { position: Vec3; velocity: Vec3 },
    T: number,
    accel: number,
    match: boolean,
    world = this.anchor(from),
  ): Guess[] {
    const { gravity } = this;
    const about = (at: { position: Vec3; velocity: Vec3 }, elapsed: number) => {
      gravity.seek(elapsed);
      return {
        r: minus(at.position, gravity.position(world.offset)),
        v: minus(at.velocity, gravity.velocity(world.offset, elapsed)),
      };
    };
    const here = about(from, from.elapsed);
    const there = about(end, from.elapsed + T);
    return [false, true].flatMap((long) => {
      let guess: Guess | undefined;
      // A real burn takes minutes. The impulse that stands for it belongs in
      // its middle, where the ship has already drifted to.
      let [late, early] = [0, 0];
      for (let pass = 0; pass < 3; pass++) {
        const a = late ? drift(here, late, world.mu) : here;
        const b = early ? drift(there, -early, world.mu) : there;
        const arc = arcBetween(a.r, b.r, T - late - early, world.mu, long);
        if (!arc) return guess ? [guess] : [];
        const j1 = minus(arc.leave, a.v);
        const j2 = match ? minus(b.v, arc.arrive) : ([0, 0, 0] as Vec3);
        guess = { T, j1, j2, deltaV: length(j1) + length(j2), lowest: arc.lowest - world.radius };
        if (guess.deltaV > 0.98 * accel * T) break;
        late = length(j1) / accel / 2;
        early = length(j2) / accel / 2;
      }
      return guess ? [guess] : [];
    });
  }

  /** Reach the goal after `seconds`, and match its motion if asked to. */
  reach(from: State, goal: Goal, seconds: number, accel: number, match: boolean): FlightPlan | undefined {
    const T = whole(seconds);
    const end = goal(from.elapsed + T);
    const ways = this.guesses(from, end, T, accel, match).sort(
      (a, b) => Number(b.lowest > clearance) - Number(a.lowest > clearance) || a.deltaV - b.deltaV,
    );
    for (const guess of ways) {
      const plan = this.fit(from, end, T, accel, match, guess);
      if (plan && plan.lowest > clearance) return plan;
    }
    return this.fit(from, end, T, accel, match);
  }

  // Correct two real burns until the ship is there.
  private fit(
    from: State,
    end: { position: Vec3; velocity: Vec3 },
    T: number,
    accel: number,
    match: boolean,
    guess?: Guess,
    enough = Infinity,
  ): FlightPlan | undefined {
    const most = Math.min(900, Math.max(2, T / 40));
    let j1: Vec3, j2: Vec3;
    if (guess) ({ j1, j2 } = guess);
    else {
      const free = this.spread(from, [[[0, 0, 0], [0, 0, 0]]], 0, 0, T, most) ?? {
        // A free fall into the ground says nothing about the way round it.
        states: [{ ...from, position: from.position.map((x, k) => x + from.velocity[k] * T) as Vec3 }],
        lowest: 0,
      };
      const dr = minus(end.position, free.states[0].position);
      const dv = minus(end.velocity, free.states[0].velocity);
      // Without gravity one impulse now and one at the end would do it.
      j1 = dr.map((x) => x / T) as Vec3;
      j2 = match ? (minus(dv, j1) as Vec3) : [0, 0, 0];
    }
    let t1 = whole(length(j1) / accel);
    let t2 = match ? whole(length(j2) / accel) : 0;
    let result: { miss: number; closing: number; lowest: number } | undefined;
    // What a change of either burn does at the end, per km/s of it. It hardly
    // changes from one pass to the next, so it is measured again only when a
    // pass did not come a good deal closer.
    let effect: number[][] | undefined;
    let error = Infinity;
    for (let pass = 0; pass < 14; pass++) {
      if (this.flown >= enough) return;
      if (t1 + t2 > T) {
        // Lean on both burns in proportion, once, before giving up.
        if (pass > 9 || t1 + t2 > 1.6 * T) return;
        const k = T / (t1 + t2);
        t1 = Math.floor((t1 * k) / tick) * tick;
        t2 = match ? T - t1 : 0;
      }
      const eps = 1e-6;
      const base = [j1.map((x) => x / t1) as Vec3, t2 ? (j2.map((x) => x / t2) as Vec3) : ([0, 0, 0] as Vec3)];
      const rows = match ? 6 : 3;
      const variants = Array.from({ length: rows }, (_, n) => {
        const next = base.map((v) => [...v] as Vec3);
        next[n < 3 ? 0 : 1][n % 3] += eps;
        return next;
      });
      let flown = this.spread(from, effect ? [base] : [base, ...variants], t1, t2, T, most);
      if (!flown) return;
      const missing = minus(end.position, flown.states[0].position);
      const slip = minus(end.velocity, flown.states[0].velocity);
      // A km/s left over is worth the km it makes in the time of a burn.
      const now = length(missing) + (match ? length(slip) * Math.max(1, t2) : 0);
      const closer = now < 0.3 * error;
      error = now;
      result = { miss: length(missing), closing: length(slip), lowest: flown.lowest };
      const strong = Math.max(length(base[0]), length(base[1])) <= accel * 1.0005;
      if (result.miss < 0.01 && (!match || result.closing < 1e-5) && strong) break;
      if (effect && !closer) {
        flown = this.spread(from, [base, ...variants], t1, t2, T, most);
        if (!flown) return;
        effect = undefined;
      }
      if (!effect) {
        const [here, ...others] = flown.states;
        effect = Array.from({ length: rows }, (_, r) =>
          others.map((s, n) => {
            const change = r < 3 ? s.position[r] - here.position[r] : s.velocity[r - 3] - here.velocity[r - 3];
            return change / eps / (n < 3 ? t1 : t2);
          }),
        );
      }
      const step = solve(effect, match ? [...missing, ...slip] : [...missing]);
      if (!step || !step.every(Number.isFinite)) return;
      j1 = j1.map((x, k) => x + step[k]) as Vec3;
      if (match) j2 = j2.map((x, k) => x + step[k + 3]) as Vec3;
      const need1 = whole(length(j1) / accel);
      const need2 = match ? whole(length(j2) / accel) : 0;
      // Let the burns lengthen as far as they must, and shorten early on.
      t1 = pass < 6 ? need1 : Math.max(t1, need1);
      t2 = pass < 6 ? need2 : Math.max(t2, need2);
    }
    if (!result || result.miss > 1 || (match && result.closing > 1e-3)) return;
    const depart = from.elapsed;
    const burns: Burn[] = [{ from: depart, to: depart + t1, thrust: j1.map((x) => x / t1) as Vec3 }];
    if (t2) burns.push({ from: depart + T - t2, to: depart + T, thrust: j2.map((x) => x / t2) as Vec3 });
    const deltaV = length(j1) + length(j2);
    return { burns, depart, arrive: depart + T, deltaV, ...result };
  }

  /** The quickest way there for this much Δv that clears every world. With
   * `most` the cheapest way there is, if that much does not do it. After
   * `patience` steps flown it gives up. */
  plan(
    from: State,
    goal: Goal,
    accel: number,
    budget: number,
    match = true,
    most = budget,
    patience = Infinity,
  ): FlightPlan | Refusal {
    if (!(accel > 0) || !(budget > 0)) return 'Too far for the Δv left';
    const gap = goal(from.elapsed);
    if (match && this.height({ ...from, position: gap.position }) < clearance) return 'That is too low to circle';
    const range = length(minus(gap.position, from.position));
    const drift = length(minus(gap.velocity, from.velocity));
    // Burn halfway and brake halfway, and no faster than the whole tank goes.
    const spend = most * (match ? 0.5 : 1);
    const quick = Math.max(2 * Math.sqrt(range / accel), range / Math.max(1e-6, spend + drift), 1);
    const world = this.anchor(from);
    const enough = this.flown + patience;
    const attempt = (way: Guess, limit: number) => {
      const found = this.fit(from, goal(from.elapsed + way.T), way.T, accel, match, way, enough);
      return found && found.deltaV <= limit && found.lowest > clearance ? found : undefined;
    };
    const ways: Guess[] = [];
    let clear = false;
    let low = false;
    let tries = 8;
    for (let T = 0.6 * quick; T < Math.min(40 * quick, longest); T *= 1.09) {
      const seconds = whole(T);
      for (const way of this.guesses(from, goal(from.elapsed + seconds), seconds, accel, match, world)) {
        if (way.deltaV > accel * way.T) continue;
        if (way.lowest < clearance) {
          low = true;
          continue;
        }
        clear = true;
        if (way.deltaV < 0.99 * budget && tries > 0 && this.flown < enough) {
          tries--;
          const found = attempt(way, budget);
          if (found) return found;
        } else if (way.deltaV < most) ways.push(way);
      }
    }
    if (most > budget) {
      // Nearly the cheapest there is, and not days later for the last of it.
      const least = Math.min(...ways.map((w) => w.deltaV));
      for (const way of ways.filter((w) => w.deltaV < 1.1 * least).slice(0, 6)) {
        const found = attempt(way, most);
        if (found) return found;
      }
    }
    // Where hardly anything pulls, a straight line is as good a start.
    for (const stretch of clear ? [] : [1.02, 1.35, 2, 3.5]) {
      const plain = this.fit(from, goal(from.elapsed + whole(quick * stretch)), whole(quick * stretch), accel, match, undefined, enough);
      if (plain && plain.deltaV <= most && plain.lowest > clearance) return plain;
    }
    return clear ? 'Too far for the Δv left' : low ? 'The way there runs through a world' : 'No course found';
  }

  /** Aim something that cannot steer. Its speed is added to the ship's own. */
  aim(from: State, target: State, speed: number, life: number, most = 20) {
    let T = length(minus(target.position, from.position)) / speed;
    let velocity: Vec3 = [...from.velocity];
    let miss = Infinity;
    for (let pass = 0; pass < 8; pass++) {
      if (!(T > 0) || T > life * 2) return;
      const until = from.elapsed + T;
      const end = this.coast(target, until, most);
      const shot = this.coast({ ...from, velocity }, until, most);
      const off = minus(end.position, shot.position);
      miss = length(off);
      const next = velocity.map((v, k) => v + off[k] / T) as Vec3;
      const muzzle = length(minus(next, from.velocity));
      // Keep the direction. The rails always give the same speed, so it is
      // the time of flight that has to give.
      T *= muzzle / speed;
      velocity = from.velocity.map((v, k) => v + ((next[k] - v) * speed) / muzzle) as Vec3;
      if (miss < 0.05) break;
    }
    return T <= life && miss < 5 ? { velocity, seconds: T, miss } : undefined;
  }
}
