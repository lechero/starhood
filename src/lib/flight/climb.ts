import type { Vec3 } from '../astro/kepler';
import type { State } from './propagator';
import { PORT_IMPULSE, PORT_SECONDS, portAcceleration } from './terminal';
import type { BodyPaths, Fix } from './body-paths';

// Climbing out of a gravity well, and settling into one.
//
// A weak drive cannot simply point at the destination and burn. In a berth
// round Earth gravity pulls four times harder than 0.05 G pushes, so thrust
// across the orbit is wasted on fighting the fall. Thrust along the orbit
// adds the most energy instead, and the ship winds outwards until the drive
// is the stronger of the two. From there on she can point where she is going.
// Braking is the same path flown backwards.

/** Below this multiple of her own thrust she stops following the orbit and
 * turns to her course. Measured: twice costs least from a well timed exit. */
const HOLD = 2;

const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];

/** Unit thrust for one step of a steered burn, from the ship's position and
 * velocity relative to the world she is leaving (dt > 0) or, going backwards
 * from the berth, the world she arrives at (dt < 0). `aim` is where the drive
 * points once it is out of the well. Taken halfway through the step. */
export function steer(position: Vec3, velocity: Vec3, aim: Vec3, mu: number, acceleration: number, dt: number): Vec3 {
  const r0 = length(position);
  const fall = ((-mu / (r0 * r0 * r0)) * dt) / 2;
  const v: Vec3 = [0, 0, 0];
  let r2 = 0;
  for (let i = 0; i < 3; i++) {
    v[i] = velocity[i] + position[i] * fall + (aim[i] * acceleration * dt) / 2;
    r2 += (position[i] + (velocity[i] * dt) / 2) ** 2;
  }
  const pull = (mu / r2) ** 2;
  const speed = length(v);
  const along = pull / (pull + (HOLD * acceleration) ** 2);
  if (!(along > 1e-9 && speed > 0)) return aim;
  const k = (Math.sign(dt) * along) / speed;
  const mix: Vec3 = [v[0] * k + aim[0] * (1 - along), v[1] * k + aim[1] * (1 - along), v[2] * k + aim[2] * (1 - along)];
  const size = length(mix);
  return size > 1e-9 ? scale(mix, 1 / size) : aim;
}

export interface Climb {
  acceleration: number;
  /** The worlds at both ends, as places in the layout. */
  origin: number;
  target: number;
  start: State;
  /** Whether the first and last seconds are flown on the port jets. */
  release?: boolean;
  capture?: boolean;
  /** Where she has to be, and how fast, after a flight of so many seconds. */
  arrive: (duration: number) => State;
  /** Seconds in flight, or the share of them with the engine on. */
  duration?: number;
  share?: number;
  /** Seconds the berth at the destination takes to come round. */
  turn?: number;
  /** Fixed burn times, port jets included. The drive throttles down to fill them. */
  burn?: number;
  brake?: number;
}

export interface Climbed {
  duration: number;
  /** Total impulse on both sides, port jets included, in km/s. */
  impulse: number[];
  /** Change of impulse per unit of mismatch, to finish on the ephemeris. */
  matrix: number[][];
  deltaV: number;
  /** Lowest point of the climb, in km from the centre of the origin. */
  low: number;
}

/** Leave some of the flight for the turn, even when burning all the way. */
export const engineSeconds = (duration: number, share: number) =>
  Math.min(duration * share, duration - Math.max(150, Math.min(360, duration * 0.01), duration * 0.002));

const STEP = 0.12;

function invert(a: number[][]) {
  const n = a.length;
  const m = a.map((row, i) => [...row, ...row.map((_, j) => Number(i === j))]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[pivot][i])) pivot = j;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    const d = m[i][i];
    if (!(Math.abs(d) > 1e-13)) return null;
    for (let k = i; k < 2 * n; k++) m[i][k] /= d;
    for (let j = 0; j < n; j++) {
      const f = m[j][i];
      if (j === i || !f) continue;
      for (let k = i; k < 2 * n; k++) m[j][k] -= f * m[i][k];
    }
  }
  return m.map((row) => row.slice(n));
}

/** Find the burns that join two berths.
 *
 * Gravity is what makes this hard: near a world a small change of aim swings
 * the whole path. Without it both impulses follow from the distance alone. So
 * solve that flight first, then deepen the wells step by step up to their full
 * depth, carrying the answer along. Every step starts next to its solution. */
export function climb(paths: BodyPaths, order: Climb): Climbed | null {
  const { acceleration: a, start, share } = order;
  const i = paths.index(order.origin);
  const j = paths.index(order.target);
  const depth = [paths.mu[i], paths.mu[j]];
  const t0 = start.elapsed;
  const from = paths.velocity(i, t0);
  let well = 1;
  const deepen = (share: number) => {
    well = share;
    paths.mu[i] = depth[0] * share;
    paths.mu[j] = depth[1] * share;
  };
  // Circular speed goes with the root of the well's depth.
  const berth = (s: State, host: Vec3): Fix => {
    const k = Math.sqrt(well);
    const fix = new Float64Array(7);
    for (let n = 0; n < 3; n++) {
      fix[n] = s.position[n];
      fix[3 + n] = host[n] + (s.velocity[n] - host[n]) * k;
    }
    fix[6] = s.elapsed;
    return fix;
  };

  let low = Infinity;
  /** Fly one side up to the middle of the coast. */
  function fly(
    fix: Fix,
    world: number,
    impulse: Vec3,
    outward: Vec3 | undefined,
    burn: number,
    thrust: number,
    middle: number,
    way: 1 | -1,
  ) {
    const begin = fix[6];
    const mu = paths.mu[world];
    let reach = depth[world === i ? 0 : 1] / Math.max(1e-9, paths.mu[world] || 1e-9);
    reach = 1 / Math.sqrt(Math.max(1, reach));
    // A shallow well still bends the path of a full one's berth: keep its step.
    const stride = () => Math.min(paths.reach(fix, STEP) * Math.max(reach, 0.2), 86400 * 2);
    // At full depth steer in the very steps the course will be flown in. The
    // direction holds for a whole step, so other steps lead somewhere else.
    let ramp = outward ? (PORT_SECONDS / 32) * 1.1 + 1 : 4;
    const steered = () => {
      if (well < 1) return Math.min(stride(), burn / 40);
      const p = paths.position(world, fix[6]);
      const r = Math.hypot(fix[0] - p[0], fix[1] - p[1], fix[2] - p[2]);
      const dt = Math.min(ramp, burn / 40, STEP * Math.sqrt(r ** 3 / mu));
      ramp = dt * 1.1 + 1;
      return dt;
    };
    const advance = (end: number, drive?: (dt: number) => Vec3, step = stride) => {
      while ((end - fix[6]) * way > 1e-7) {
        const dt = way * Math.min(Math.abs(end - fix[6]), step());
        const push = drive?.(dt);
        if (push) paths.step(fix, dt, push[0], push[1], push[2]);
        else paths.step(fix, dt);
      }
    };
    if (outward) {
      const jets = portAcceleration(outward);
      advance(begin + way * PORT_SECONDS, () => jets);
    }
    const aim = scale(impulse, 1 / length(impulse));
    advance(
      begin + way * burn,
      (dt) => {
        const p = paths.position(world, fix[6]);
        const v = paths.velocity(world, fix[6]);
        const position: Vec3 = [fix[0] - p[0], fix[1] - p[1], fix[2] - p[2]];
        if (way > 0) low = Math.min(low, length(position));
        return scale(steer(position, [fix[3] - v[0], fix[4] - v[1], fix[5] - v[2]], aim, mu, thrust, dt), thrust);
      },
      steered,
    );
    advance(middle);
    return fix;
  }

  // Out of the collar, square to the berth's own motion. See portFrame.
  const collar = (s: State, host: Vec3): Vec3 => {
    const x = s.velocity[0] - host[0],
      y = s.velocity[1] - host[1];
    const size = Math.hypot(x, y);
    return size ? [y / size, -x / size, 0] : [0, -1, 0];
  };
  const outward = order.release ? collar(start, from) : undefined;
  const main = (impulse: Vec3, outward?: Vec3) => (outward ? subtract(impulse, scale(outward, PORT_IMPULSE)) : impulse);
  let duration = order.duration ?? 0;
  function shoot(x: number[], fixed?: number) {
    if (!(duration > 600 && t0 + duration < paths.until)) return null;
    const end = order.arrive(duration);
    const to = paths.velocity(j, t0 + duration);
    const inward = order.capture ? collar(end, to) : undefined;
    const out = main([x[0], x[1], x[2]], outward);
    const back = main([x[3], x[4], x[5]], inward);
    const jets = [outward ? PORT_SECONDS : 0, inward ? PORT_SECONDS : 0];
    const first = order.burn ?? length(out) / a + jets[0];
    const last = order.brake ?? length(back) / a + jets[1];
    const middle = fixed ?? t0 + (first + duration - last) / 2;
    const left = fly(berth(start, from), i, out, outward, first, length(out) / (first - jets[0]), middle, 1);
    const right = fly(berth(end, to), j, back, inward, last, length(back) / (last - jets[1]), middle, -1);
    // The free-space answer to a mismatch: which impulses would close it.
    const before = middle - t0 - first / 2;
    const after = t0 + duration - middle - last / 2;
    const arm = before + after;
    const error: number[] = [];
    for (let n = 0; n < 3; n++) error[n] = (right[n] - left[n] + (right[n + 3] - left[n + 3]) * after) / arm;
    for (let n = 0; n < 3; n++) error[n + 3] = ((right[n + 3] - left[n + 3]) * before - right[n] + left[n]) / arm;
    return error.every(Number.isFinite) ? { error, middle, engine: first + last } : null;
  }

  let matrix: number[][] | null = null;
  const slopes = (x: number[]) => {
    const at = shoot(x);
    if (!at) return null;
    const rows = x.map((): number[] => []);
    for (let k = 0; k < x.length; k++) {
      const h = 1e-4;
      const y = [...x];
      y[k] += h;
      const next = shoot(y, at.middle);
      if (!next) return null;
      for (let r = 0; r < x.length; r++) rows[r][k] = (next.error[r] - at.error[r]) / h;
    }
    return invert(rows);
  };
  function settle(x: number[], tolerance: number, tries: number) {
    let at = shoot(x);
    let fresh = false;
    for (let n = 0; at && n <= tries; n++) {
      const size = Math.hypot(...at.error);
      if (size < tolerance) return { x, tries: n, engine: at.engine };
      const { error } = at;
      const change = matrix!.map((row) => -row.reduce((sum, v, k) => sum + v * error[k], 0));
      const limit = Math.min(1, (0.5 * Math.hypot(...x)) / Math.hypot(...change));
      const y = x.map((v, k) => v + limit * change[k]);
      const next = shoot(y);
      const after = next ? Math.hypot(...next.error) : Infinity;
      if (after > 0.7 * size) {
        if (!fresh) {
          matrix = slopes(x);
          if (!matrix) return null;
          fresh = true;
          continue;
        }
        if (after > 4 * size) return null;
      }
      fresh = false;
      // Broyden: learn the change of slope from the step just flown.
      const moved = y.map((v, k) => v - x[k]);
      const seen = matrix!.map((row) => row.reduce((sum, v, k) => sum + v * (next!.error[k] - error[k]), 0));
      const weight = moved.reduce((sum, v, k) => sum + v * seen[k], 0);
      if (Math.abs(weight) > 1e-16) {
        const row = x.map((_, k) => moved.reduce((sum, v, m) => sum + v * matrix![m][k], 0));
        matrix = matrix!.map((r, m) => r.map((v, k) => v + ((moved[m] - seen[m]) * row[k]) / weight));
      }
      x = y;
      at = next;
    }
    return null;
  }

  /** Walk the time of flight until the engine runs for the share asked for.
   *
   * Every hour moves the berth at the far end, and with it the cost of meeting
   * it, so the share rises and falls as the time grows. Solved for both at once
   * the path folds back on itself. One time after another it never does. Come
   * from the long flights, where the engine has time to spare: past the
   * shortest one there is nothing to stand on. */
  function pace(x: number[], engine: number, share: number) {
    const turn = order.turn ?? Infinity;
    const fine = Math.min(duration * 0.04, turn / 12);
    const near = duration * 1e-4;
    type Stand = { x: number[]; duration: number; matrix: number[][]; g: number };
    const excess = (engine: number) => engine - engineSeconds(duration, share);
    let here: Stand = { x, duration, matrix: matrix!, g: excess(engine) };
    let last: Stand | undefined;
    let reach = fine;
    // Fly a little longer or shorter, starting from the flight just solved.
    const fly = (next: number): Stand | null => {
      const step = next - here.duration;
      // Carry on the way the last step went, if it was a short one.
      const back = last ? here.duration - last.duration : 0;
      const lean = back && Math.abs(step) <= fine * 1.01 && Math.abs(back) <= fine * 1.01 ? step / back : 0;
      const guess = here.x.map((v, k) => v + (lean ? (v - last!.x[k]) * lean : 0));
      duration = next;
      matrix = here.matrix;
      const found = settle(guess, Math.abs(step) < 60 ? 1e-6 : 1e-4, 8);
      return found && { x: found.x, duration, matrix: matrix!, g: excess(found.engine) };
    };
    const take = (next: Stand) => {
      last = here;
      here = next;
      reach = Math.min(fine, reach * 1.6);
    };
    const shrink = (step: number) => {
      last = undefined;
      reach = Math.min(reach, Math.abs(step)) / 2;
      return reach > 0.002;
    };
    /** From a flight with time to spare, shorten it until none is left. */
    const close = () => {
      let short: { duration: number; g: number } | undefined;
      let leap = here.duration * 0.12;
      for (let n = 0; n < 120; n++) {
        if (here.g > -near) return true;
        // A shorter trip needs more engine and allows less, both by this share.
        const on = engineSeconds(here.duration, share) / here.duration;
        let step = here.g / (2 * on + here.g / here.duration);
        if (short) {
          const room = short.duration - here.duration;
          step = room * Math.max(0.05, Math.min(0.95, -here.g / (short.g - here.g)));
          if (n % 3 === 2) step = room / 2;
        }
        // A long voyage has many turns of the far berth to give. Whole ones
        // change the time and leave the meeting as it was.
        const turns = here.duration < 12 * turn ? 0 : Math.trunc(Math.max(step, -leap) / turn);
        step = turns ? turns * turn : Math.max(-reach, step);
        const next = fly(here.duration + step);
        if (turns) leap = next ? Math.min(here.duration * 0.12, leap * 1.6) : -step / 2;
        if (!next && turns) continue;
        if (!next) {
          if (!shrink(step)) return false;
        } else if (next.g > near) {
          short = next;
          last = undefined;
        } else take(next);
      }
      return false;
    };
    const longest = duration * 1.6;
    while (here.g > 0) {
      if (here.duration > longest) return null;
      const next = fly(here.duration + reach);
      if (next) take(next);
      else if (!shrink(reach)) return null;
    }
    if (!close()) return null;
    let best = here;
    // The far berth may have been on the wrong side. Look one turn back for
    // an earlier time that meets it better.
    if (turn < best.duration / 2) {
      for (let n = 1; n <= 7; n++) {
        last = undefined;
        const next = fly(best.duration - (n * turn) / 8);
        if (!next) continue;
        here = next;
        if (next.g >= -near) continue;
        reach = fine;
        if (close() && here.duration < best.duration - 60) best = here;
        break;
      }
    }
    ({ duration, matrix } = best);
    return best.x;
  }

  try {
    // Straight lines and constant burns: both impulses follow from the time.
    const free = (duration: number, p: number) => {
      const state = order.arrive(duration);
      const to = paths.velocity(j, t0 + duration);
      const mean = scale(subtract(state.position, start.position), 1 / duration);
      const step = subtract(to, from);
      const out = scale(subtract(subtract(mean, from), scale(step, p / 4)), 1 / (1 - p / 2));
      return [...out, ...subtract(step, out)];
    };
    const need = (v: number[]) => Math.hypot(v[0], v[1], v[2]) + Math.hypot(v[3], v[4], v[5]);
    if (share !== undefined) {
      const short = (duration: number) => need(free(duration, share)) > share * a * duration;
      let below = 600,
        above = 600;
      while (short(above)) {
        below = above;
        above *= 1.25;
        if (t0 + above >= paths.until) return null;
      }
      for (let k = 0; k < 24; k++) {
        const middle = (below + above) / 2;
        if (short(middle)) below = middle;
        else above = middle;
      }
      // The wells cost time too. Slack also leaves room for the turn.
      duration = above * (1.08 + 0.17 * share);
      if (t0 + duration >= paths.until) return null;
    }
    let p = 0.2;
    for (let k = 0; k < 6; k++) p = Math.min(0.95, need(free(duration, p)) / (a * duration));
    let x = free(duration, p);
    deepen(0);
    matrix = slopes(x);
    if (!matrix) return null;
    let found = settle(x, 1e-3, 8);
    if (!found) return null;
    x = found.x;
    let previous: number[] | undefined;
    let at = 0,
      before = 0,
      stride = 0.15;
    while (at < 1) {
      const next = Math.min(1, at + stride);
      deepen(next * next);
      const guess = previous ? x.map((v, k) => v + ((v - previous![k]) * (next - at)) / (at - before)) : x;
      const kept: number[][] = matrix!;
      found = settle(guess, next < 1 ? 1e-2 : 1e-3, 6);
      if (!found) {
        matrix = kept;
        stride /= 2;
        if (stride < 0.01) return null;
        continue;
      }
      previous = x;
      before = at;
      x = found.x;
      at = next;
      if (found.tries <= 2) stride = Math.min(0.3, stride * 1.6);
    }
    deepen(1);
    if (share !== undefined) {
      const paced = pace(x, found!.engine, share);
      if (!paced) return null;
      x = paced;
    }
    found = settle(x, 1e-6, 12);
    matrix = found && slopes(found.x);
    if (!found || !matrix) return null;
    low = Infinity;
    if (!shoot(found.x)) return null;
    return { duration, impulse: found.x, matrix, deltaV: need(found.x), low };
  } finally {
    deepen(1);
  }
}
