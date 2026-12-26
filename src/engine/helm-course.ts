import type { Vec3 } from '../lib/astro/kepler';
import type { SystemLayout } from '../lib/astro/layout';
import { carryAt, type BurnAhead, type Course, type Flyby } from '../lib/flight/course-ahead';
import type { PathMark, Prediction } from '../lib/flight/hand-helm';
import { helmDistance, helmTime, spoken } from './helm-words';

// The way ahead past the world that holds her, made ready for a chart. Every
// leg is kept about its own world. A leg that comes in from the greater world
// is also kept as that one sees it, carried along with the world it passes,
// so on a chart of Earth a pass of the Moon joins the orbits before and after
// it, and the Moon is marked where she will be by then.

/** A line about a world, by its id, in km. */
export interface Track {
  host: string;
  points: Vec3[];
}
export interface LegMark {
  kind: PathMark['kind'];
  elapsed: number;
  altitude: number;
  /** About the leg's own world, and as the greater one sees it. */
  at: Vec3;
  carried?: Vec3;
  /** The world she passes on to, by name, and whether it goes round the one she leaves. */
  into?: string;
  meets?: boolean;
}
export interface LegInk {
  /** Which leg of the way ahead it is, from 1: the first is the helm's own path. */
  leg: number;
  own: Track;
  /** The same leg as the greater world sees it, where she comes in from there. */
  carried?: Track;
  /** The world it is about, by name. */
  name: string;
  end: Prediction['end'];
  marks: LegMark[];
  flyby?: Flyby;
}
/** A world where it will be when she passes it or leaves it, about the world it goes round. */
export interface Ghost {
  leg: number;
  host: string;
  name: string;
  at: Vec3;
  radiusKm: number;
  elapsed: number;
  why: 'pass' | 'leave';
}
export interface CourseInk {
  /** The first leg again as the greater world sees it, where she leaves for
   * that world: it joins what follows, which the leg about her own does not. */
  trace?: Track & { times: number[] };
  legs: LegInk[];
  ghosts: Ghost[];
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const carriedPoints = (leg: Prediction) => leg.points.map((p, i) => add(p, leg.carry![i]));

/** The way ahead after its first leg, in the frames a chart may be drawn in. */
export function courseInk(layout: SystemLayout, course: Course): CourseInk {
  const { nodes } = layout;
  const id = (index: number) => nodes[index].body.id;
  const [first] = course.legs;
  const ink: CourseInk = { legs: [], ghosts: [] };
  const home = nodes[first.host];
  const next = course.legs[1];
  if (next && first.carry && next.host === home.parent) {
    ink.trace = { host: id(home.parent), points: carriedPoints(first), times: first.times };
    ink.ghosts.push({
      leg: 0,
      host: id(home.parent),
      name: home.body.name,
      at: first.carry.at(-1)!,
      radiusKm: home.body.radiusKm,
      elapsed: first.times.at(-1)!,
      why: 'leave',
    });
  }
  for (let k = 1; k < course.legs.length; k++) {
    const leg = course.legs[k];
    const { body, parent } = nodes[leg.host];
    // Come in from the world it goes round, she is seen from there.
    const carried = leg.carry && course.legs[k - 1].host === parent ? leg.carry : undefined;
    const flyby = course.flybys.find((pass) => pass.leg === k);
    const marks = leg.marks.map((mark): LegMark => ({
      kind: mark.kind,
      elapsed: mark.elapsed,
      altitude: mark.altitude,
      at: mark.at,
      carried: carried && add(mark.at, carryAt(leg, mark.elapsed)),
      into: mark.into === undefined ? undefined : nodes[mark.into].body.name,
      meets: mark.into !== undefined && nodes[mark.into].parent === leg.host,
    }));
    ink.legs.push({
      leg: k,
      own: { host: body.id, points: leg.points },
      carried: carried && { host: id(parent), points: carriedPoints(leg) },
      name: body.name,
      end: leg.end,
      marks,
      flyby,
    });
    if (!carried) continue;
    // The world is marked where it is when she is nearest, or comes down on it.
    const when = leg.marks.find((mark) => mark.kind === 'periapsis' || mark.kind === 'impact')?.elapsed;
    if (when !== undefined)
      ink.ghosts.push({
        leg: k,
        host: id(parent),
        name: body.name,
        at: carryAt(leg, when),
        radiusKm: body.radiusKm,
        elapsed: when,
        why: 'pass',
      });
  }
  return ink;
}

/** What a pass does to her, in a few words. */
export function flybyWords({ turn, gain }: Pick<Flyby, 'turn' | 'gain'>) {
  const change = Math.abs(gain) < 0.005 ? 'no change of speed' : (gain > 0 ? 'gains ' : 'loses ') + Math.abs(gain).toFixed(2) + ' km/s';
  return 'turns ' + Math.round(turn) + '° · ' + change;
}

export interface LegLine {
  leg: number;
  text: string;
  detail?: string;
  tone: 'orbit' | 'impact' | 'escape' | 'gain' | 'loss';
}

/** The way ahead after its first leg, a line for each world she comes to. */
export function courseLines(ink: CourseInk, elapsed: number): LegLine[] {
  return ink.legs.map(({ leg, name, end, marks, flyby }): LegLine => {
    const world = spoken(name);
    const last = marks.at(-1);
    const low = marks.find((mark) => mark.kind === 'periapsis');
    const high = marks.find((mark) => mark.kind === 'apoapsis');
    if (flyby)
      return {
        leg,
        text: 'Past ' + world + ' at ' + helmDistance(flyby.altitude) + ' in ' + helmTime(flyby.elapsed - elapsed),
        detail: flybyWords(flyby),
        tone: flyby.gain >= 0 ? 'gain' : 'loss',
      };
    const reads = [
      low && 'low ' + helmDistance(low.altitude),
      high && 'high ' + helmDistance(high.altitude),
    ].filter(Boolean);
    if (end === 'impact')
      return { leg, text: 'Falls to ' + world + ' in ' + helmTime(last!.elapsed - elapsed), tone: 'impact' };
    if (end === 'escape')
      return {
        leg,
        text: 'Round ' + world + (last!.meets ? ', meets ' : ', then on to ') + spoken(last!.into!) + ' in ' + helmTime(last!.elapsed - elapsed),
        detail: reads.join(' · ') || undefined,
        tone: 'escape',
      };
    return { leg, text: 'Round ' + world, detail: reads.join(' · ') || undefined, tone: 'orbit' };
  });
}

/** How a burn held a while more comes out, in a few words, and the mark of
 * the course that says it: the end of the path, or the side the burn moves. */
export function burnOutcome({ burn, course }: BurnAhead, layout: SystemLayout) {
  const [path] = course.legs;
  const world = spoken(layout.nodes[path.host].body.name);
  const end = path.marks.find((mark) => mark.kind === 'impact' || mark.kind === 'escape');
  if (end?.kind === 'impact') return { mark: end, text: 'Falls to ' + world };
  if (end) {
    const into = layout.nodes[end.into!];
    const meets = into.parent === path.host;
    return { mark: end, text: meets ? 'Meets ' + spoken(into.body.name) : 'Leaves for ' + spoken(into.body.name) };
  }
  const lowers = burn.axis === 'retrograde';
  const low = path.marks.find((mark) => mark.kind === 'periapsis');
  const high = path.marks.find((mark) => mark.kind === 'apoapsis');
  const mark = lowers ? (low ?? high) : (high ?? low);
  if (!mark) return { mark, text: 'Orbit holds' };
  return { mark, text: (mark === low ? 'Low point ' : 'High point ') + helmDistance(mark.altitude) };
}
