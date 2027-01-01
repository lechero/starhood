// What the Fleet plot says of the contacts on it: how each stands to her, how she
// is held, whether she closes and when she passes, who is written out in full and
// who shares a mark past the rim. It keeps what the last picture said, so nobody
// changes places without a reason.
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { Course } from '../lib/flight/navigation';
import type { Report } from '../lib/flight/orbit-sensors';
import { subtract } from '../lib/flight/propagator';
import type { Capital } from './capitals';
import { fleetKey } from './capital-table';
import { nextPass, ownWay, PASS_AHEAD, PASS_AHEAD_OPEN, PASS_STEPS, tickTime, trackAbout, type OwnWay, type Pass } from './plot-motion';
import { gather, standingOf, strongest, type Standing } from './plot-priority';
import type { RangePlot } from './range-plot';
import type { DeckStatus } from './ship-ports';
import { flightLegs, hostPath } from './ship-tracks';
import { authorityFor } from './vessel-roster';

/** A ship on the plot before it is known what to say of her. */
export interface Sighted {
  ship: Capital;
  key: string;
  x: number;
  y: number;
  km: number;
  /** From her, in km and km/s. */
  at: Vec3;
  velocity: Vec3;
}
export interface Brief {
  standing: Standing;
  report?: Report;
  /** In km/s, and less than nothing while they draw apart. */
  closing: number;
  /** The next time they come near each other, if nobody burns. */
  pass?: Pass;
  /** From 0 for a contact that only has her name to 1 for one that is written out in full. */
  weight: number;
  /** The others that stand under this mark, past the rim. */
  others: Capital[];
  /** Her way about the own ship over the time of a tick, in km from her. */
  track?: { ahead: Vec3[]; behind: Vec3[] };
}

// A pass is worked out again after this much time of the viewer, or of the clock on board.
const LOOK_AGAIN = 0.4;
const STALE = 90;
/** Two marks past the rim closer than this share one. */
const TOGETHER = 58;
/** In seconds, for a contact to be written out or to go back to her name. */
const TAKE_SHAPE = 0.28;

/**
 * Where she is over the time ahead, from the middle of the world, on the course
 * that she flies. Nothing off a course, and then she coasts as the others do.
 */
function flown(leg: Course | undefined, host: string, now: number, ahead: number): Vec3[] | undefined {
  const world = leg && hostPath(leg, host);
  if (!leg || !world || now < leg.samples[0].elapsed || now + ahead > leg.arrival) return;
  let i = 0;
  return Array.from({ length: PASS_STEPS + 1 }, (_, step) => {
    const t = now + (ahead * step) / PASS_STEPS;
    while (i < leg.samples.length - 2 && leg.samples[i + 1].elapsed < t) i++;
    const [a, b] = [leg.samples[i], leg.samples[i + 1]];
    const f = Math.min(1, Math.max(0, (t - a.elapsed) / Math.max(1e-6, b.elapsed - a.elapsed)));
    return a.position.map((x, j) => {
      const from = x - world[i][j];
      return from + (b.position[j] - world[i + 1][j] - from) * f;
    }) as Vec3;
  });
}

/** The course ahead of her as the plot shows it: about the world it is drawn for, and from where she is now. */
export function courseAhead(s: DeckStatus, host: string): Vec3[] {
  const ring = s.orbitFor(host);
  const from = subtract(ring.position, s.state.position);
  const now = s.state.elapsed;
  const points: Vec3[] = [];
  for (const leg of flightLegs(s)) {
    const world = hostPath(leg, host);
    if (!world || leg.arrival <= now) continue;
    if (!points.length && leg.samples[0].elapsed <= now) points.push([0, 0, 0]);
    leg.samples.forEach(({ elapsed, position }, i) => {
      if (elapsed > now) points.push(position.map((x, j) => x - world[i][j] + from[j]) as Vec3);
    });
  }
  return points;
}

/** One for each view. `of` is asked once in a picture, before the marks find their room. */
export function plotBriefs() {
  let strong: ReadonlySet<string> = new Set();
  let shared: ReadonlyMap<string, string> = new Map();
  let weights = new Map<string, number>();
  let passes = new Map<string, Pass & { at: number }>();
  let looked = { host: '', elapsed: -Infinity, since: Infinity };
  let moving = false;

  function look<T extends Sighted>(s: DeckStatus, host: string, marks: readonly T[], open: boolean) {
    const ring = s.orbitFor(host);
    const mu = (TAU / ring.period) ** 2 * ring.radius ** 3;
    const own = { at: subtract(s.state.position, ring.position), velocity: subtract(s.state.velocity, ring.velocity) };
    const ahead = open ? PASS_AHEAD_OPEN : PASS_AHEAD;
    const now = s.state.elapsed;
    const leg = flightLegs(s).find((leg) => leg.samples[0].elapsed <= now && now < leg.arrival);
    const points = flown(leg, host, now, ahead);
    const way: OwnWay = points ? { mu, ahead, points } : ownWay(own, mu, ahead);
    passes = new Map();
    // On the last of a burn nobody knows where she coasts to.
    if (leg && !points) return;
    for (const { key, at, velocity } of marks) {
      const pass = nextPass(way, {
        at: [own.at[0] + at[0], own.at[1] + at[1], own.at[2] + at[2]],
        velocity: [own.velocity[0] + velocity[0], own.velocity[1] + velocity[1], own.velocity[2] + velocity[2]],
      });
      if (pass) passes.set(key, { ...pass, at: now + pass.seconds });
    }
  }

  return {
    /** Something is still taking shape, and wants another picture. */
    get moving() {
      return moving;
    },
    of<T extends Sighted>(
      s: DeckStatus,
      host: string,
      marks: readonly T[],
      plot: RangePlot,
      { picked, room, dt, still, open = false }: {
        picked?: string;
        /** So many are written out. */
        room: number;
        /** Since the last picture, in seconds. */
        dt: number;
        /** The viewer wants no movement. */
        still?: boolean;
        open?: boolean;
      },
    ): { mark: T; brief: Brief }[] {
      const now = s.state.elapsed;
      looked.since += dt;
      if (looked.host !== host || looked.since > LOOK_AGAIN || Math.abs(now - looked.elapsed) > STALE) {
        look(s, host, marks, open);
        looked = { host, elapsed: now, since: 0 };
      }
      const all = marks.map((mark) => {
        const { ship, key, km, at, velocity } = mark;
        const id = fleetKey(ship);
        const report = s.watch?.tracks.get(id);
        const ahead = passes.get(key);
        const pass = ahead && ahead.at > now ? { km: ahead.km, seconds: ahead.at - now } : undefined;
        const closing = km > 1e-6 ? -(at[0] * velocity[0] + at[1] * velocity[1] + at[2] * velocity[2]) / km : 0;
        return { mark, key, km, closing, pass, report, standing: standingOf(authorityFor(ship), report), picked: id === picked };
      });
      strong = strongest(all, room, strong);
      const rank = (p: (typeof all)[number]) => (p.picked ? 0 : strong.has(p.key) ? 1 : 2);
      const ordered = all.toSorted((a, b) => rank(a) - rank(b) || a.km - b.km);
      // Within the rim every ship stands where she is. Past it the near ones speak for those behind them.
      const inside = ordered.filter((p) => plot.ruler.share(p.km) <= 1).map((p) => ({ lead: p, members: [p] }));
      const outside = gather(
        ordered.filter((p) => plot.ruler.share(p.km) > 1).map((p) => ({ ...p, x: p.mark.x, y: p.mark.y })),
        TOGETHER,
        shared,
      );
      shared = new Map(outside.flatMap(({ lead, members }) => members.map((p) => [p.key, lead.key] as const)));
      const before = weights;
      weights = new Map();
      moving = false;
      const { period, radius, position, velocity } = s.orbitFor(host);
      const mu = (TAU / period) ** 2 * radius ** 3;
      const own = { at: subtract(s.state.position, position), velocity: subtract(s.state.velocity, velocity) };
      return [...inside, ...outside].map(({ lead, members }) => {
        const goal = strong.has(lead.key) ? 1 : 0;
        const last = before.get(lead.key);
        const step = dt / TAKE_SHAPE;
        const weight = last === undefined || still ? goal : goal > last ? Math.min(goal, last + step) : Math.max(goal, last - step);
        weights.set(lead.key, weight);
        if (weight !== goal) moving = true;
        const { at, velocity } = lead.mark;
        return {
          mark: lead.mark,
          brief: {
            standing: lead.standing, report: lead.report, closing: lead.closing, pass: lead.pass, weight,
            others: members.slice(1).map((p) => p.mark.ship),
            track: plot.ruler.share(lead.km) > 1 ? undefined : trackAbout(own, {
              at: [own.at[0] + at[0], own.at[1] + at[1], own.at[2] + at[2]],
              velocity: [own.velocity[0] + velocity[0], own.velocity[1] + velocity[1], own.velocity[2] + velocity[2]],
            }, mu, tickTime(plot.reach)),
          },
        };
      });
    },
  };
}
export type PlotBriefs = ReturnType<typeof plotBriefs>;
