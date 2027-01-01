// How what is on the Fleet plot moves about her. Everything here is taken from
// her: a ship that keeps her place beside her stands still on the plot, however
// fast both go round the world. What is ahead is what comes if nobody burns,
// under the pull of the one world the plot is about.
import type { Vec3 } from '../lib/astro/kepler';

export type Fix = { at: Vec3; velocity: Vec3 };
const size = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

/** The places of something that coasts about a world, `steps` of them over that time and the first one now. */
export function coast({ at, velocity }: Fix, mu: number, seconds: number, steps: number): Vec3[] {
  const dt = seconds / steps;
  let [x, y, z] = at;
  let [u, v, w] = velocity;
  const out: Vec3[] = [[x, y, z]];
  const pull = (half: number) => {
    const k = (-mu * half) / Math.max(1, Math.hypot(x, y, z)) ** 3;
    u += k * x;
    v += k * y;
    w += k * z;
  };
  for (let i = 0; i < steps; i++) {
    pull(dt / 2);
    x += u * dt;
    y += v * dt;
    z += w * dt;
    pull(dt / 2);
    out.push([x, y, z]);
  }
  return out;
}

/** So many places along the time ahead. */
export const PASS_STEPS = 72;
/** How far ahead a pass is looked for, in seconds: at a world, and in open space. */
export const PASS_AHEAD = 4 * 3600;
export const PASS_AHEAD_OPEN = 3 * 86_400;
// A pass is worth telling when it is this much nearer than she is now.
const WORTH = 0.75;

export interface Pass {
  /** The nearest they come, in km, and in how many seconds. */
  km: number;
  seconds: number;
}

/** The way ahead of her own ship, for every pass that is worked out from it. */
export function ownWay(own: Fix, mu: number, ahead = PASS_AHEAD) {
  return { mu, ahead, points: coast(own, mu, ahead, PASS_STEPS) };
}
export type OwnWay = ReturnType<typeof ownWay>;

/** The next time they come near each other, where that is nearer than now and worth telling. */
export function nextPass(way: OwnWay, other: Fix): Pass | undefined {
  const there = coast(other, way.mu, way.ahead, PASS_STEPS);
  const apart = there.map((p, i) => size([p[0] - way.points[i][0], p[1] - way.points[i][1], p[2] - way.points[i][2]]));
  // The first time they are nearest, not the least of all the times round.
  let i = 1;
  while (i < PASS_STEPS && apart[i] > apart[i + 1]) i++;
  if (i === 1 && apart[1] >= apart[0]) return;
  if (i >= PASS_STEPS) return;
  // Between two places she goes all but straight, and then the square of the range is a curve
  // whose bottom can be worked out. The range itself has a sharp corner there.
  const [a, b, c] = [apart[i - 1] ** 2, apart[i] ** 2, apart[i + 1] ** 2];
  const bow = a - 2 * b + c;
  const t = bow > 1e-9 ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * bow))) : 0;
  const km = Math.sqrt(Math.max(0, b - ((a - c) * t) / 4));
  return km < apart[0] * WORTH ? { km, seconds: ((i + t) * way.ahead) / PASS_STEPS } : undefined;
}

const TICKS = [10, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 3 * 3600, 6 * 3600, 12 * 3600, 86_400, 2 * 86_400, 5 * 86_400, 10 * 86_400];
/** How much time the line ahead of a mark stands for. It goes by the plot alone, so all the lines on it agree. */
export const tickTime = (reach: number) => TICKS.findLast((t) => t <= reach * 0.045) ?? TICKS[0];

/** A time as the plot writes it: 40 s, 12 min, 3 h, 2 days. */
export function spell(seconds: number) {
  if (seconds < 90) return Math.max(1, Math.round(seconds / 5) * 5) + ' s';
  if (seconds < 90 * 60) return Math.round(seconds / 60) + ' min';
  if (seconds < 36 * 3600) return Number((seconds / 3600).toFixed(seconds < 10 * 3600 ? 1 : 0)) + ' h';
  return Math.round(seconds / 86_400) + ' days';
}

/** Her places about the own ship over the time of a tick, the line ahead of her mark and behind it. */
export function trackAbout(own: Fix, other: Fix, mu: number, seconds: number, steps = 6) {
  const way = (t: number) => {
    const [a, b] = [coast(own, mu, t, steps), coast(other, mu, t, steps)];
    return b.map((p, i) => [p[0] - a[i][0], p[1] - a[i][1], p[2] - a[i][2]] as Vec3);
  };
  return { ahead: way(seconds), behind: way(-seconds) };
}
