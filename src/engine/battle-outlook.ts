import type { Vec3 } from '../lib/astro/kepler';
import { shadowed, windows } from '../lib/flight/sight';
import type { Course } from './battle-course';
import { arms, shellOf, type RoundKind } from './battle-weapons';
import { covers, dayOf, siteFix, sitesOn } from './ground-sites';
import { isRound, km, type Unit, type Upcoming, type VesselBattle } from './vessel-battle';

// What lies ahead, worked out from what the fleet knows. Our own ships are
// flown along the courses they have been given. A contact is flown as if she
// goes on coasting, for that is all that can be known of her.
export interface Path {
  host?: string;
  /** Battle time of every sample. A burn puts one more at either end of it. */
  times: number[];
  /** Km about the host, on the chart's axes. */
  points: Vec3[];
  hit: boolean;
}
interface Kept {
  path: Path;
  course: Unit['course'];
  at: number;
  key: Vec3;
}
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
/** Rounds in the air as they are named: "Torpedo", "2 torpedoes". */
export const salvo = (kind: string, count: number) =>
  count > 1 ? count + ' ' + kind.toLowerCase() + (kind.endsWith('o') ? 'es' : 's') : kind;
/** How far ahead the chart and the timeline look, in seconds. */
export const outlookSpan = 4 * 3600;
const step = 120;
// A path is worked out again after this long, or when she leaves it.
const fresh = 1800;

export function pathAt(path: Path, time: number): Vec3 | undefined {
  const { times, points } = path;
  if (time < times[0] - 1e-6 || time > times[times.length - 1]) return;
  let low = 0,
    high = times.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (times[mid] <= time) low = mid;
    else high = mid;
  }
  const f = Math.max(0, (time - times[low]) / Math.max(1e-9, times[high] - times[low]));
  return points[low].map((x, k) => x + (points[high][k] - x) * f) as Vec3;
}

export class Outlook {
  private readonly kept = new Map<number, Kept>();
  private readonly drafts = new WeakMap<Course, Path>();
  private list?: { key: string; at: number; events: Upcoming[] };
  constructor(readonly game: VesselBattle) {}

  /** Where a ship goes from here, about the world she is at. */
  path(unit: Unit): Path {
    const { game } = this;
    const { space, origin } = game;
    const now = game.now;
    const fix = unit.friendly ? unit : game.tracks.estimate(unit);
    const held = this.kept.get(unit.id);
    const course = unit.friendly ? unit.course : undefined;
    // A burn nobody planned, or a better fix, bends the line.
    if (held && held.course === course && now >= held.at && now - held.at < fresh) {
      const due = pathAt(held.path, now);
      const here = space.about(fix.position, origin).at;
      if (due && size(minus(due, here)) < 30) return held.path;
    }
    const path = this.fly(fix, course);
    this.kept.set(unit.id, { path, course, at: now, key: path.points[0] });
    return path;
  }
  /** Where a course that has been priced, and not yet given, would take her. */
  draft(unit: Unit, course: Course) {
    let path = this.drafts.get(course);
    if (!path) this.drafts.set(course, (path = this.fly(unit, course)));
    return path;
  }
  private fly(fix: Pick<Unit, 'position' | 'velocity'>, course?: Course): Path {
    const { game } = this;
    const { space, origin } = game;
    const now = game.now;
    // A course is drawn to its end, and a little beyond.
    const span = Math.max(outlookSpan, course ? course.arrive - now + 1800 : 0);
    const { host } = space.about(fix.position, origin);
    const times = [now];
    const points: Vec3[] = [];
    const start = space.elapsed;
    const about = (position: Vec3, elapsed: number) =>
      host ? minus(position, space.world(host, elapsed).position) : minus(position, space.drift(elapsed).position);
    points.push(about(space.state(fix, origin).position, start));
    const end = game.nav.ahead({ position: fix.position, velocity: fix.velocity, course }, span, step, (state) => {
      times.push(now + state.elapsed - start);
      points.push(about(state.position, state.elapsed));
    });
    return { host, times, points, hit: !!end.impact };
  }

  /** The next things that will happen, soonest first. */
  get events(): Upcoming[] {
    const { game } = this;
    const now = game.now;
    const target = game.get(game.lock);
    const key = [
      game.lock,
      game.units.length,
      game.shooters[0]?.id,
      game.flag.course?.arrive,
      game.log.length,
      target && game.tracks.of(target)?.source,
    ].join('/');
    if (!this.list || this.list.key !== key || now < this.list.at || now - this.list.at > 60)
      this.list = { key, at: now, events: this.standing(target) };
    return [...this.rounds(), ...this.list.events.filter((e) => e.time > now + 0.05)].sort((a, b) => a.time - b.time);
  }

  /** A salvo follows the first expected arrival, regardless of launch order. */
  salvos(contacts = this.game.contacts) {
    const flights = new Map<string, { rounds: Unit[]; lead: Unit; prey: Unit; due: number }>();
    for (const round of contacts) {
      // Last-known positions remain in All tracks, but a lost weapon
      // cannot supply a current arrival time or an active salvo count.
      if (!isRound(round) || this.game.tracks.of(round)?.source === 'Lost') continue;
      const prey = this.game.get(round.target);
      if (!prey || !this.game.tracks.known(prey)) continue;
      const key = round.kind + '/' + round.friendly + '/' + prey.id;
      const due = this.due(round, prey) ?? Infinity;
      const flight = flights.get(key);
      if (!flight) flights.set(key, { rounds: [round], lead: round, prey, due });
      else {
        flight.rounds.push(round);
        if (due < flight.due) {
          flight.lead = round;
          flight.due = due;
        }
      }
    }
    return [...flights.values()].sort((a, b) => a.due - b.due);
  }

  private rounds(): Upcoming[] {
    return this.salvos().filter(f => Number.isFinite(f.due)).map(({ lead, prey, rounds, due }) => ({
      kind: 'impact',
      time: due,
      danger: prey.friendly,
      text: salvo(lead.kind, rounds.length) + ' → ' + prey.name,
    }));
  }
  /** When a round reaches the hull it was fired at. */
  due(round: Unit, target: Unit) {
    const now = this.game.now;
    const { speed } = arms[shellOf(round.kind as RoundKind)];
    const r = minus(target.position, round.position);
    const v = minus(target.velocity, round.velocity);
    const left = -(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) / Math.max(1, size(v) ** 2);
    // While she is still gathering speed, go by what was worked out at launch.
    if (round.kind !== 'Slug' && round.deltaV > 0.15 * speed && round.due) return Math.max(now, round.due);
    return left > 0 ? now + left : undefined;
  }

  // Everything that follows from the orbits and the courses.
  private standing(target: Unit | undefined) {
    const { game } = this;
    const { space } = game;
    const flag = game.shooters[0] ?? game.flag;
    const now = game.now;
    const events: Upcoming[] = [];
    for (const unit of game.units) {
      if (!unit.friendly || (unit.kind !== 'Ship' && !unit.recon) || !unit.course) continue;
      for (const burn of unit.course.burns) {
        if (burn.from / 60 > now) events.push({ time: burn.from / 60, kind: 'burn', text: unit.name + ' lights her drive' });
        if (burn.to / 60 > now && burn.to / 60 < unit.course.arrive - 1)
          events.push({ time: burn.to / 60, kind: 'burn', text: unit.name + ' cuts her drive' });
      }
      events.push({ time: unit.course.arrive, kind: 'arrive', text: unit.name + ' arrives' });
    }
    if (!target || !game.tracks.known(target)) return events;
    const [ours, hers] = [this.path(flag), this.path(target)];
    if (!ours.host || ours.host !== hers.host) return events;
    const until = Math.min(ours.times.at(-1)!, hers.times.at(-1)!);
    const from = Math.max(ours.times[0], hers.times[0], now);
    if (until <= from) return events;
    const radius = space.sightRadius(ours.host);
    const clear = (t: number) => {
      const [a, b] = [pathAt(ours, t), pathAt(hers, t)];
      return !a || !b || !shadowed(a, b, radius);
    };
    const world = space.world(ours.host, space.elapsed).body.name;
    for (const w of windows(clear, from, until, step).slice(1))
      events.push({
        time: w.from,
        kind: w.clear ? 'clear' : 'mask',
        text: w.clear ? target.name + ' clears ' + world : target.name + ' goes behind ' + world,
      });
    const range = (t: number) => {
      const [a, b] = [pathAt(ours, t), pathAt(hers, t)];
      return a && b ? size(minus(a, b)) : Infinity;
    };
    // The nearest she comes, and when she is first inside the selected battery’s reach.
    let nearest = { time: from, km: range(from) };
    const gunKm = game.reach(flag, 'Slugs') / 1000;
    let inside = nearest.km < gunKm;
    for (let t = from + 30; t <= until; t += 30) {
      const d = range(t);
      if (d < nearest.km) nearest = { time: t, km: d };
      if (d < gunKm !== inside) {
        inside = !inside;
        events.push({ time: t, kind: 'close', text: target.name + (inside ? ' inside' : ' leaves') + ' gun reach' });
      }
    }
    if (nearest.time > from + 30 && nearest.time < until - 60)
      events.push({ time: nearest.time, kind: 'close', text: target.name + ' closest · ' + km(nearest.km * 1000) });
    for (const site of sitesOn(ours.host)) {
      const body = space.world(ours.host, space.elapsed).body;
      const seen = (t: number) => {
        const at = pathAt(hers, t);
        if (!at) return false;
        const elapsed = space.elapsed + t - now;
        const earth = site.world === 'moon' ? space.between('moon', 'earth') : undefined;
        return covers(siteFix(site, body, dayOf(space.epoch, elapsed), earth).at, at);
      };
      const [, next] = windows(seen, from, until, step);
      if (next)
        events.push({
          time: next.from,
          kind: 'pass',
          text: site.name + (next.clear ? ' radar finds ' : ' radar loses ') + target.name,
        });
    }
    return events;
  }

  prune(live: Set<number>) {
    for (const id of this.kept.keys()) if (!live.has(id)) this.kept.delete(id);
  }
}
