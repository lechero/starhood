import type { Vec3 } from '../../lib/astro/kepler';
import { FIGHTER_RANGE } from '../../lib/flight/ranges';
import { craftDrive } from '../aurora/flight-physics';
import type { Deed } from './ledger';
import type { AirFlight, AirGroup, AirPicture, AirTrack } from './types';
import { heightOf, readBearing } from './view';

// What is said on the radio: short calls from Lt. Park, and short answers from
// the flights. Everything here follows from two pictures of the air, one after
// the other, so no call can know more than the plot does.

export type CallKind =
  | 'group'
  | 'split'
  | 'turn'
  | 'engaged'
  | 'splash'
  | 'inbound'
  | 'stopped'
  | 'hit'
  | 'fuel'
  | 'stranded'
  | 'lost'
  | 'deck'
  | 'order'
  | 'home'
  | 'faded'
  | 'clear'
  | 'lesson';
/** From routine to danger. The most urgent call is said first. */
export type Urgency = 0 | 1 | 2 | 3;
/** What is heard with it, besides the click of the radio. */
export type Cue = 'launch' | 'splash' | 'lock' | 'alarm';
export interface Call {
  id: number;
  /** The clock of the battle when it was said. */
  time: number;
  /** Park, the deck, or the flight that answers. */
  from: string;
  kind: CallKind;
  urgency: Urgency;
  text: string;
  /** Whom it is about, for a tap on it. */
  track?: number;
  flight?: string;
}
type Words = Pick<Call, 'from' | 'text' | 'track' | 'flight'>;
/** Something to say. What exactly is settled when its turn comes, from the
 * picture of that moment. By then it may not be true any more. */
export interface Report {
  /** A newer report of the same thing takes the place of the older one. */
  key: string;
  kind: CallKind;
  urgency: Urgency;
  cue?: Cue;
  /** Seconds on the wall until it is old news, if not the usual time. */
  patience?: number;
  say(air: AirPicture, format: Format): Words | undefined;
}
export interface Format {
  distance(metres: number): string;
}

// ── Reading the picture ───────────────────────────────────────────────────

const guns = 1000 * FIGHTER_RANGE;
const numbers = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
];
export const numberWord = (n: number) => numbers[n] ?? String(n);
const low = (text: string) => text[0].toLowerCase() + text.slice(1);
const plural = (n: number, one: string) => one + (n === 1 ? '' : 's');
const span = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export interface Prize {
  id: number;
  name: string;
  at: Vec3;
  velocity: Vec3;
  hull?: number;
}
/** Our ships, the carrier first. */
export const prizes = (air: AirPicture): Prize[] => [
  { id: air.carrier.id, name: air.carrier.name, at: [0, 0, 0], velocity: [0, 0, 0], hull: air.carrier.hull },
  ...air.tracks.filter((t) => t.friendly && t.kind === 'Ship'),
];
export const nameOf = (air: AirPicture, id?: number) =>
  id === air.carrier.id ? air.carrier.name : air.tracks.find((t) => t.id === id)?.name;

export interface Course {
  /** At one of our ships, past them, away from them, or hardly moving. */
  way: 'In' | 'Wide' | 'Away' | 'Still';
  /** The ship it is about: the one they come for, or the one they pass nearest. */
  ship: Prize;
  /** Seconds until she is in reach of their guns, if they come in. */
  seconds: number;
}
// Metres by which a course may miss a ship and still be meant for her. Of two
// ships that lie closer together than `beside`, the first is named.
const aimed = 0.55 * guns;
const beside = 60_000;
/** Where a group is going, by nothing but its track. */
export function courseOf(group: Pick<AirGroup, 'at' | 'velocity'>, air: AirPicture): Course {
  let best: (Course & { score: number }) | undefined;
  for (const ship of prizes(air)) {
    const at = minus(group.at, ship.at);
    const v = minus(group.velocity, ship.velocity);
    const range = span(at);
    const closing = -(at[0] * v[0] + at[1] * v[1] + at[2] * v[2]) / Math.max(1, range);
    const pass = Math.max(0, (closing * range) / Math.max(1, span(v) ** 2));
    const miss = span([at[0] + v[0] * pass, at[1] + v[1] * pass, at[2] + v[2] * pass]);
    const way =
      span(v) < 120 ? 'Still' : closing < -0.3 * span(v) ? 'Away' : miss < aimed && closing > 0 ? 'In' : 'Wide';
    // Of two that lie on her way, she reaches the nearer one first.
    const score = miss + 0.3 * range;
    const course = {
      way,
      ship,
      score,
      seconds: way === 'In' ? Math.max(0, (range - guns) / closing) : Infinity,
    } as const;
    if (
      !best ||
      (way === 'In' && best.way !== 'In') ||
      ((way === 'In') === (best.way === 'In') && score < best.score - beside)
    )
      best = course;
  }
  const { way, ship, seconds } = best!;
  return { way, ship, seconds };
}
/** What is in a group, as far as we can tell: "6 bombers", "4 contacts". */
export function contents({ members }: Pick<AirGroup, 'members'>) {
  const n = members.length;
  const kinds = new Set(members.map((t) => t.model));
  const word =
    kinds.has('unknown') || kinds.size > 1
      ? 'contact'
      : kinds.has('jung-bomber')
        ? 'bomber'
        : members[0].kind === 'Ship'
          ? 'ship'
          : 'fighter';
  return n + ' ' + plural(n, word);
}
/** Well above or below the plane of the carrier, in a word. */
export function level(at: Vec3) {
  const height = heightOf(at);
  return Math.abs(height) < 14 || Math.abs(at[2]) < 20_000 ? '' : height > 0 ? 'high' : 'low';
}
/** A time nobody has to work out: "40 seconds", "3 minutes". */
export function spell(seconds: number) {
  if (seconds < 95) {
    const s = seconds < 15 ? Math.max(1, Math.round(seconds)) : 5 * Math.round(seconds / 5);
    return s + ' ' + plural(s, 'second');
  }
  const m = Math.round(seconds / 60);
  return m < 90 ? m + ' minutes' : Math.round(m / 60) + ' hours';
}
/** Δv she still has, in m/s, and whether that is too little to stop going away. */
export function adrift(flight: AirFlight) {
  const left = flight.fuel * craftDrive.eagles.deltaV;
  const speed = span(flight.lead.velocity);
  const away = flight.lead.closing < -60;
  return away && !flight.lead.held && (left < speed || (!flight.berth && flight.spare <= 0));
}
/** Hostile rounds on their way to a ship or a flight, the first to arrive in
 * front. A slug is there before anybody could say so. */
export function inbound(air: AirPicture) {
  const salvos = new Map<number, AirTrack[]>();
  for (const t of air.tracks) {
    if (t.friendly || t.lost || t.target === undefined || !['Missile', 'Torpedo', 'Drone'].includes(t.kind)) continue;
    const list = salvos.get(t.target);
    if (list) list.push(t);
    else salvos.set(t.target, [t]);
  }
  return [...salvos]
    .map(([target, rounds]) => {
      rounds.sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
      return { target, rounds, seconds: rounds[0].due ?? Infinity };
    })
    .sort((a, b) => a.seconds - b.seconds);
}
const listed = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');
const roundWord = (rounds: readonly AirTrack[]) =>
  plural(rounds.length, rounds.every((t) => t.kind === rounds[0].kind) ? rounds[0].kind.toLowerCase() : 'round');

// ── What has changed ──────────────────────────────────────────────────────

const Park = 'Park';
const Deck = 'Deck';
interface Heading {
  way: Course['way'];
  ship: number;
  /** A new course has to hold for a moment before anybody calls it. */
  next?: { way: Course['way']; ship: number; since: number };
}
const settle = 6;

/** Compares each picture with the one before, and reports what is new. It
 * keeps what has been reported, so that nothing is reported twice. */
export class Watchkeeper {
  private before?: AirPicture;
  private headings = new Map<string, Heading>();
  private known = new Map<string, string>();
  private met = new Set<number>();
  private engaged = new Set<string>();
  private salvos = new Map<number, { told: number; most: number; last: boolean; hits: number }>();
  private hulls = new Map<number, number>();
  private fuel = new Map<string, 'low' | 'adrift'>();
  private crews = new Map<number, { flight: string; name: string }>();
  private serial = 0;
  private foes = 0;
  private empty?: number;

  look(air: AirPicture): Report[] {
    const { before } = this;
    const reports: Report[] = [];
    const first = !before;
    if (first) this.serial = air.deeds.at(-1)?.serial ?? 0;
    this.groups(air, before, reports);
    this.rounds(air, reports);
    this.deeds(air, before, reports);
    this.ships(air, reports, first);
    this.flights(air, before, reports);
    this.deck(air, before, reports);
    if (air.result && before && !before.result)
      reports.push({
        key: 'clear',
        kind: 'clear',
        urgency: 2,
        say: () => ({
          from: Park,
          text:
            air.carrier.hull > 0
              ? 'The raid is over. All flights, come home.'
              : air.carrier.name + ' is out of the fight.',
        }),
      });
    for (const f of air.flights) for (const t of f.members) this.crews.set(t.id, { flight: f.id, name: f.name });
    this.before = air;
    return reports;
  }

  private groups(air: AirPicture, before: AirPicture | undefined, out: Report[]) {
    const craft = air.groups.filter((g) => g.kind === 'Craft');
    const fresh = craft.filter((g) => !this.known.has(g.id));
    if (!before && craft.length > 1)
      out.push({
        key: 'picture',
        kind: 'group',
        urgency: 2,
        say: (now) => {
          const n = now.groups.filter((g) => g.kind === 'Craft').length;
          return n > 1 ? { from: Park, text: numberWord(n) + ' groups on the plot.' } : undefined;
        },
      });
    for (const group of fresh) {
      const from = before?.groups.find(
        (g) =>
          g.kind === 'Craft' && g.id !== group.id && g.members.some((t) => group.members.some((m) => m.id === t.id)),
      );
      this.known.set(group.id, group.name);
      if (from && craft.some((g) => g.id === from.id)) out.push(this.split(from.id, group.id));
      else out.push(this.found(group.id, !!before));
    }
    for (const group of craft) this.course(group, air, out);
    for (const group of before?.groups ?? []) {
      if (group.kind !== 'Craft') continue;
      const now = air.groups.find((g) => g.id === group.id);
      const gone = (g: AirGroup) => g.members.every((t) => t.lost);
      if (now && gone(now) && !gone(group))
        out.push({
          key: 'faded:' + group.id,
          kind: 'faded',
          urgency: 1,
          say: (latest) => {
            const g = latest.groups.find((x) => x.id === group.id);
            if (!g || !gone(g)) return;
            return {
              from: Park,
              text: g.name + ' faded. Last seen at bearing ' + readBearing(g.at) + '.',
              track: g.members[0].id,
            };
          },
        });
    }
    // Ships join and leave a formation all the time, so each is called by herself.
    const ships = air.groups.filter((g) => g.kind === 'Ships').flatMap((g) => g.members);
    const sighted = ships.filter((t) => !this.met.has(t.id)).map((t) => t.id);
    for (const id of sighted) this.met.add(id);
    if (sighted.length)
      out.push({
        key: 'ships:' + sighted[0],
        kind: 'group',
        urgency: 1,
        say: (now, { distance }) => {
          const there = now.tracks.filter((t) => sighted.includes(t.id));
          if (!there.length) return;
          const [near] = there.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
          const who = there.length > 3 ? numberWord(there.length) : listed(there.map((t) => t.name));
          const where = ', bearing ' + readBearing(near.at) + ', ' + distance(Math.hypot(...near.at)) + '.';
          return {
            from: Park,
            text: 'Hostile ' + plural(there.length, 'ship') + '. ' + who + where,
            track: near.id,
          };
        },
      });
    // Nobody hostile is left on the plot, not even as a mark where she was last seen.
    const foes = air.tracks.filter((t) => !t.friendly).length;
    if (foes) this.empty = undefined;
    else if (this.foes || this.empty !== undefined) {
      this.empty ??= air.time;
      if (air.time - this.empty >= 4 && air.fighting) {
        this.empty = undefined;
        out.push({
          key: 'clear',
          kind: 'clear',
          urgency: 1,
          say: (now) =>
            now.tracks.some((t) => !t.friendly)
              ? undefined
              : { from: Park, text: 'Picture clear. Nothing hostile on the plot.' },
        });
      }
    }
    this.foes = foes;
  }
  private found(id: string, late: boolean): Report {
    return {
      key: 'group:' + id,
      kind: 'group',
      urgency: late ? 2 : 1,
      say: (air, { distance }) => {
        const group = air.groups.find((g) => g.id === id);
        if (!group) return;
        const { way, ship } = courseOf(group, air);
        const where = ['bearing ' + readBearing(group.at), level(group.at), distance(group.range)]
          .filter(Boolean)
          .join(', ');
        const goes =
          way === 'In'
            ? ' Heading for ' + ship.name + '.'
            : way === 'Wide'
              ? ' Passing wide.'
              : way === 'Away'
                ? ' Moving away.'
                : '';
        const text = (late ? 'New group. ' : '') + group.name + ', ' + contents(group) + ', ' + where + '.' + goes;
        return { from: Park, text, track: group.members[0].id };
      },
    };
  }
  private split(from: string, to: string): Report {
    return {
      key: 'split:' + from,
      kind: 'split',
      urgency: 2,
      say: (air) => {
        const a = air.groups.find((g) => g.id === from),
          b = air.groups.find((g) => g.id === to);
        if (!a || !b) return;
        const tall = Math.abs(a.at[2] - b.at[2]);
        const apart = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
        const [up, down] = a.at[2] > b.at[2] ? [a, b] : [b, a];
        const text =
          tall > apart
            ? a.name + ' splits. ' + up.name + ' goes high, ' + down.name + ' low.'
            : a.name + ' splits. ' + b.name + ' goes to bearing ' + readBearing(b.at) + '.';
        return { from: Park, text, track: b.members[0].id };
      },
    };
  }
  /** Calls a turn once the new course has held for a few seconds. */
  private course(group: AirGroup, air: AirPicture, out: Report[]) {
    if (group.members.every((t) => t.lost)) return;
    const { way, ship } = courseOf(group, air);
    const held = this.headings.get(group.id);
    if (!held) {
      this.headings.set(group.id, { way, ship: ship.id });
      return;
    }
    if (held.way === way && (way !== 'In' || held.ship === ship.id)) {
      held.next = undefined;
      return;
    }
    if (held.next?.way !== way || held.next.ship !== ship.id) held.next = { way, ship: ship.id, since: air.time };
    if (air.time - held.next.since < settle) return;
    this.headings.set(group.id, { way, ship: ship.id });
    if (way === 'Still' || (way === 'Wide' && held.way !== 'In')) return;
    out.push({
      key: 'turn:' + group.id,
      kind: 'turn',
      urgency: way === 'In' ? 2 : 1,
      say: (now) => {
        const g = now.groups.find((x) => x.id === group.id);
        if (!g) return;
        const course = courseOf(g, now);
        if (course.way !== way) return;
        const text =
          way === 'In'
            ? g.name +
              ' turns in. Heading for ' +
              course.ship.name +
              ', ' +
              (course.seconds > 1 ? spell(course.seconds) + ' out.' : 'in gun range.')
            : way === 'Away'
              ? g.name + ' turns back.'
              : g.name + ' turns aside.';
        return { from: Park, text, track: g.members[0].id };
      },
    });
  }

  private rounds(air: AirPicture, out: Report[]) {
    const salvos = inbound(air);
    for (const { target, rounds, seconds } of salvos) {
      const told = this.salvos.get(target);
      const count = rounds.length;
      const last = seconds < 10 && !told?.last;
      // A salvo leaves one round at a time, and it is one call.
      const more = !told || count > told.told * 1.5 + 1;
      this.salvos.set(target, {
        told: more ? count : told.told,
        most: Math.max(count, told?.most ?? 0),
        last: !!told?.last || seconds < 10,
        hits: told?.hits ?? 0,
      });
      if (told && !more && !last) continue;
      const ship = prizes(air).some((p) => p.id === target);
      out.push({
        key: 'inbound:' + target,
        kind: 'inbound',
        urgency: ship ? 3 : 2,
        cue: told && !more ? undefined : ship ? 'alarm' : 'lock',
        say: (now) => {
          const salvo = inbound(now).find((s) => s.target === target);
          if (!salvo) return;
          const flight = now.flights.find((f) => f.members.some((t) => t.id === target));
          const name = flight?.name ?? nameOf(now, target);
          if (!name) return;
          const n = salvo.rounds.length;
          const when = Number.isFinite(salvo.seconds) ? ' ' + sentence(spell(salvo.seconds)) : '';
          return {
            from: Park,
            text: numberWord(n) + ' ' + roundWord(salvo.rounds) + ' inbound on ' + name + '.' + when,
            track: salvo.rounds[0].id,
          };
        },
      });
    }
    for (const [target, { hits, most }] of this.salvos) {
      if (salvos.some((s) => s.target === target)) continue;
      this.salvos.delete(target);
      if (hits || most < 2) continue;
      out.push({
        key: 'inbound:' + target,
        kind: 'stopped',
        urgency: 1,
        say: (now) => {
          const name = nameOf(now, target);
          return name && !inbound(now).some((s) => s.target === target)
            ? { from: Park, text: 'Every round fired at ' + name + ' was stopped.', track: target }
            : undefined;
        },
      });
    }
  }

  private deeds(air: AirPicture, before: AirPicture | undefined, out: Report[]) {
    const fresh = air.deeds.filter((d) => d.serial > this.serial);
    if (!fresh.length) return;
    this.serial = fresh.at(-1)!.serial;
    const craft = (d: Deed) => d.what !== 'Ship' && !['Missile', 'Torpedo', 'Drone', 'Slug'].includes(d.what);
    const down = fresh.filter((d) => d.kind === 'kill' && !d.friendly && craft(d));
    if (down.length) out.push(this.splash(down, before));
    for (const d of fresh) {
      if (d.kind === 'kill' && !d.friendly && d.what === 'Ship')
        out.push({
          key: 'kill:' + d.id,
          kind: 'splash',
          urgency: 2,
          cue: 'splash',
          say: () => ({ from: Park, text: d.name + ' is destroyed.' }),
        });
      if (d.kind === 'kill' && d.friendly && d.what === 'Ship')
        out.push({
          key: 'hull:' + d.id,
          kind: 'lost',
          urgency: 3,
          cue: 'alarm',
          say: () => ({ from: Park, text: 'We have lost ' + d.name + '.' }),
        });
      if (d.kind === 'hit' && d.friendly) {
        const salvo = this.salvos.get(d.id);
        if (salvo) salvo.hits++;
      }
      const crew = d.kind === 'kill' && d.friendly && craft(d) ? this.crews.get(d.id) : undefined;
      if (crew)
        out.push({
          key: 'lost:' + crew.flight,
          kind: 'lost',
          urgency: 3,
          cue: 'alarm',
          say: (now) => {
            const left = now.flights.find((f) => f.id === crew.flight);
            const text = left
              ? crew.name + ' has lost one. ' + numberWord(left.members.length) + ' left.'
              : crew.name + ' is lost.';
            return { from: Park, text, flight: left?.id, track: left?.lead.id };
          },
        });
    }
  }
  /** Who shot them down says so. Two that come down together are one call. */
  private downed: { deeds: Deed[]; groups: Map<number, string> } = { deeds: [], groups: new Map() };
  private splash(deeds: Deed[], before: AirPicture | undefined): Report {
    const tally = this.downed;
    for (const d of deeds) {
      tally.deeds.push(d);
      const group = before?.groups.find((g) => g.members.some((t) => t.id === d.id));
      if (group) tally.groups.set(d.id, group.id);
    }
    return {
      key: 'splash',
      kind: 'splash',
      urgency: 1,
      cue: 'splash',
      say: (air) => {
        const { deeds: down, groups } = tally;
        if (!down.length) return;
        this.downed = { deeds: [], groups: new Map() };
        const crews = new Set(down.map((d) => this.crews.get(d.by ?? -1)?.name));
        const [crew] = crews;
        const flight = this.crews.get(down[0].by ?? -1)?.flight;
        // Who was shot down in the meantime tells nobody. Park saw it too.
        const from = crews.size === 1 && crew && air.flights.some((f) => f.id === flight) ? crew : Park;
        const hit = new Set(down.map((d) => groups.get(d.id)));
        const [id] = hit;
        const name = hit.size === 1 && id ? this.known.get(id) : undefined;
        const left = id ? air.groups.find((g) => g.id === id) : undefined;
        const rest = !name
          ? ''
          : left
            ? ' ' + numberWord(left.members.length) + ' left in ' + low(name) + '.'
            : ' ' + name + ' is gone.';
        return {
          from,
          text: 'Splash ' + numberWord(down.length).toLowerCase() + '.' + rest,
          track: left?.members[0].id,
          flight: from === Park ? undefined : flight,
        };
      },
    };
  }

  private ships(air: AirPicture, out: Report[], first: boolean) {
    for (const ship of prizes(air)) {
      if (ship.hull === undefined) continue;
      const told = this.hulls.get(ship.id);
      // Damage control mends her, so the mark goes up with her as well.
      if (first || told === undefined || ship.hull > told) this.hulls.set(ship.id, ship.hull);
      else if (ship.hull <= told - 5) {
        this.hulls.set(ship.id, ship.hull);
        // Guns hurt her as well, and then nobody boasts of the rounds that missed.
        const salvo = this.salvos.get(ship.id);
        if (salvo) salvo.hits++;
        out.push({
          key: 'hull:' + ship.id,
          kind: 'hit',
          urgency: 3,
          cue: 'alarm',
          say: (now) => {
            const s = prizes(now).find((p) => p.id === ship.id);
            return s?.hull
              ? { from: Park, text: s.name + ' is hit. Hull at ' + s.hull + ' percent.', track: s.id }
              : undefined;
          },
        });
      }
    }
  }

  private flights(air: AirPicture, before: AirPicture | undefined, out: Report[]) {
    const craft = air.groups.filter((g) => g.kind === 'Craft' && !g.members.every((t) => t.lost));
    for (const flight of air.flights) {
      const { id, name, lead } = flight;
      const old = before?.flights.find((f) => f.id === id);
      const answer = (
        key: string,
        kind: CallKind,
        urgency: Urgency,
        text: (f: AirFlight, now: AirPicture) => string | undefined,
        cue?: Cue,
      ) =>
        out.push({
          key: key + ':' + id,
          kind,
          urgency,
          cue,
          patience: kind === 'order' ? 5 : undefined,
          say: (now) => {
            const f = now.flights.find((x) => x.id === id);
            const words = f && text(f, now);
            return words ? { from: name, text: words, flight: id, track: f.order?.target } : undefined;
          },
        });
      // An order is answered. What the exercise began with is no order.
      const given = (f?: AirFlight) => f?.order && f.order.kind + ':' + f.order.target;
      const same = !old || given(old) === given(flight);
      if (!same && flight.order)
        answer('order', 'order', 1, (f, now) => {
          if (!f.order) return;
          const { kind, target } = f.order;
          const group = now.groups.find((g) => g.members.some((t) => t.id === target));
          const whom = group?.kind === 'Craft' ? low(group.name) : nameOf(now, target);
          if (kind === 'Move') return 'Copy. Moving to station.';
          if (!whom) return;
          return (
            'Copy. ' +
            (kind === 'Attack'
              ? 'Going after ' + whom + '.'
              : kind === 'Defend'
                ? 'Staying with ' + whom + '.'
                : 'Sweeping around ' + whom + '.')
          );
        });
      if (old && flight.status === 'Returning' && old.status !== 'Returning') {
        const reserve = old.spare < 60;
        answer('order', 'home', reserve ? 2 : 1, () =>
          reserve ? 'Fuel for the way home and no more. Coming back.' : 'Copy. Coming home.',
        );
      }
      if (flight.status === 'Launching' || flight.status === 'Returning') continue;
      for (const group of craft) {
        const reach = Math.min(...group.members.map((t) => span(minus(t.at, lead.at))));
        const key = id + '/' + group.id;
        if (reach > guns || this.engaged.has(key)) {
          // They have parted for good, so the next time is news again.
          if (reach > 1.6 * guns) this.engaged.delete(key);
          continue;
        }
        this.engaged.add(key);
        answer(
          'engaged',
          'engaged',
          1,
          (_, now) => {
            const g = now.groups.find((x) => x.id === group.id);
            return g && 'In gun range of ' + low(g.name) + '. Engaging.';
          },
          'lock',
        );
      }
      const told = this.fuel.get(id);
      if (adrift(flight)) {
        if (told !== 'adrift')
          out.push({
            key: 'fuel:' + id,
            kind: 'stranded',
            urgency: 2,
            cue: 'alarm',
            say: (now) => {
              const f = now.flights.find((x) => x.id === id);
              if (!f || !adrift(f)) return;
              return {
                from: Park,
                text: name + ' cannot get home. No fuel left to turn around.',
                flight: id,
                track: f.lead.id,
              };
            },
          });
        this.fuel.set(id, 'adrift');
      } else if (flight.spare < lowFuel && !told) {
        this.fuel.set(id, 'low');
        answer('fuel', 'fuel', 2, (f) =>
          f.status === 'Returning'
            ? undefined
            : f.berth
              ? 'Low on fuel. We have to turn back soon.'
              : 'Low on fuel, and no deck of our own.',
        );
      } else if (flight.spare > 2 * lowFuel) this.fuel.delete(id);
    }
  }

  private deck(air: AirPicture, before: AirPicture | undefined, out: Report[]) {
    for (const squadron of air.squadrons) {
      const old = before?.squadrons.find((s) => s.index === squadron.index);
      if (!old || old.stage === squadron.stage) continue;
      const { index, call, stage } = squadron;
      const tell = (kind: CallKind, text: string, cue?: Cue) =>
        out.push({
          key: 'deck:' + index,
          kind,
          urgency: 1,
          cue,
          say: (now) => (now.squadrons[index]?.stage === stage ? { from: Deck, text } : undefined),
        });
      if (stage === 'Launching' && old.out < squadron.out)
        tell(
          'deck',
          call + ' is launching. ' + numberWord(squadron.out) + ' ' + plural(squadron.out, 'fighter') + '.',
          'launch',
        );
      else if (old.stage === 'Launching' && (stage === 'In action' || stage === 'On station'))
        tell('deck', call + ' is out and ready for orders.');
      else if (old.stage === 'Recovering' && stage === 'Refuel') tell('home', call + ' is aboard. Refuelling.');
      else if (stage === 'Ready' && old.stage === 'Refuel') tell('deck', call + ' is ready to launch again.');
    }
  }
}
/** m/s over what the way home costs, at which a flight says that it runs low. */
export const lowFuel = 450;
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1) + '.';
