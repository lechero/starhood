import type { Vec3 } from '../../lib/astro/kepler';
import { FIGHTER_RANGE, SORTIE_RANGE } from '../../lib/flight/ranges';
import { stops } from '../close-defense';
import { crossing, fighterGuns } from '../fighter-command';
import { clock } from '../vessel-battle';
import {
  downIn,
  flyerOf,
  force,
  inReach,
  intercept,
  melee,
  preyOf,
  readyFlight,
  watchAt,
  type Flyer,
  type Intercept,
} from './intercept';
import type { AirFlight, AirGroup, AirPicture, AirTrack } from './types';

// Who should meet whom. Everything here is worked out from the air picture,
// so an offer can say no more than our sensors know.

const guns = 1000 * FIGHTER_RANGE;
const size = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Radians between two directions from the carrier. */
const between = (a: Vec3, b: Vec3) =>
  Math.acos(Math.max(-1, Math.min(1, dot(a, b) / Math.max(1e-9, size(a) * size(b)))));
/** Members that can be steered: neither on the way home nor lost to the deck. */
export const able = (f: Pick<AirFlight, 'members'>) => f.members.filter((t) => !t.returning);
/** Nobody has given her anything to do, and she can fight. Shuttles and scouts cannot. */
const idle = (f: AirFlight) => f.lead.kind === 'Fighter' && f.status !== 'Returning' && !f.order && able(f).length > 0;
export const groupOf = (air: AirPicture, id?: number) =>
  id === undefined ? undefined : air.groups.find((g) => g.members.some((t) => t.id === id));
/** The member of a group nearest to somebody. */
const nearest = (group: AirGroup, at: Vec3) =>
  group.members.reduce((best, t) => {
    const off = (x: AirTrack) => size([x.at[0] - at[0], x.at[1] - at[1], x.at[2] - at[2]]);
    return off(t) < off(best) ? t : best;
  });

// ── Who is on it ────────────────────────────────────────────────────────

export interface Cover {
  /** After it now, with orders or on their own account. */
  on: AirFlight[];
  /** Holding a station on its axis, or close enough to shoot at a salvo that goes by. */
  watching: AirFlight[];
  /** Rounds of a salvo that these should stop between them. */
  stops: number;
  /** Nobody is on it, or far too few. */
  open: boolean;
}
const watchAngle = (40 * Math.PI) / 180;
/** So many rounds at once are a salvo, and want more than whoever happens to be near. */
export const salvo = 4;
/** The share of her shots at these rounds with which a fighter hits. Nothing stops a slug. */
const aim = (group: AirGroup) =>
  (stops as Partial<Record<string, { fighter: number }>>)[group.members[0].kind] ?? stops.Drone;
export const stoppable = (group: AirGroup) => aim(group).fighter > 0;
/** Rounds of a salvo that so many craft stop in so many seconds of fire. Each
 * shoots at the nearest, so the last few take longer. */
export function stoppedBy(craft: number, seconds: number, group: AirGroup) {
  const hits = craft * (seconds / fighterGuns.cycle) * aim(group).fighter;
  return group.members.length * (1 - Math.exp(-hits / group.members.length));
}
/** Seconds for which a craft has rounds of a salvo under her guns. Rounds that
 * come far apart leave her gaps with nothing to shoot at. They are aimed at our
 * ships, so a round comes no farther than the carrier. */
function underFire(at: Vec3, velocity: Vec3, group: AirGroup) {
  const spells: [number, number][] = [];
  for (const t of group.members) {
    const { miss, offset, drift } = crossing({ position: at, velocity }, { position: t.at, velocity: t.velocity });
    const half = Math.sqrt(Math.max(0, guns ** 2 - size(miss) ** 2));
    const speed = Math.max(1, size(drift));
    const closest = size(offset) / speed;
    const ends = Math.min(closest + half / speed, Math.max(closest, size(t.at) / Math.max(1, size(t.velocity))));
    if (half && ends > 0) spells.push([Math.max(0, closest - half / speed), ends]);
  }
  let sum = 0;
  let until = 0;
  for (const [from, to] of spells.sort((a, b) => a[0] - b[0])) {
    sum += Math.max(0, to - Math.max(from, until));
    until = Math.max(until, to);
  }
  return sum;
}
/** Seconds until a salvo comes within reach of guns at the carrier. */
const arrival = (group: AirGroup) => (group.range - guns) / Math.max(1, size(group.velocity));
/** Her guns are free for rounds, and the salvo comes by within reach of them. */
function shoots(f: AirFlight, group: AirGroup) {
  if (f.status === 'Returning') return false;
  // Still on the catapult: she counts if she is off it before they come.
  if (f.lead.held && arrival(group) < (f.lead.wait ?? 0) + 5) return false;
  const first = f.order?.priority;
  if (first && first !== 'Any' && first !== 'Ordnance') return false;
  return underFire(f.lead.at, f.lead.velocity, group) > 0;
}
export function coverOf(air: AirPicture): Map<string, Cover> {
  return new Map(
    air.groups.map((group) => {
      const ids = new Set(group.members.map((t) => t.id));
      const on = air.flights.filter(
        (f) =>
          f.status !== 'Returning' &&
          ((f.order?.target !== undefined && ids.has(f.order.target)) ||
            f.members.some((t) => t.target !== undefined && ids.has(t.target))),
      );
      const watching = air.flights.filter(
        (f) =>
          !on.includes(f) &&
          (group.kind === 'Ordnance'
            ? stoppable(group) && shoots(f, group)
            : !!f.order?.at && f.status !== 'Returning' && between(f.order.at, group.at) < watchAngle),
      );
      const rounds = group.kind === 'Ordnance';
      const fire = (f: AirFlight) => able(f).length * underFire(f.lead.at, f.lead.velocity, group);
      const stops = rounds
        ? stoppedBy(
            1,
            [...on, ...watching].reduce((sum, f) => sum + fire(f), 0),
            group,
          )
        : 0;
      const many = rounds && group.members.length >= salvo;
      const open =
        rounds && !stoppable(group)
          ? false
          : many
            ? stops < 0.7 * group.members.length
            : !on.length && !watching.length;
      return [group.id, { on, watching, stops, open }];
    }),
  );
}

// ── What would come of it ───────────────────────────────────────────────

export interface Prospect {
  intercept: Intercept;
  /** Seconds of firing until one side is done. */
  fight: number;
  /** Craft of ours that should be left, of those that go in. */
  left: number;
  /** What speaks for it, or against it. */
  why: string;
  warning?: string;
}
const count = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
/** What comes of sending somebody at a group, with `others` already on it. */
export function prospect(
  flyer: Flyer,
  craft: number,
  group: AirGroup,
  air: AirPicture,
  others = 0,
  prey = nearest(group, flyer.at),
): Prospect {
  const flown = intercept(flyer, preyOf(prey), air);
  const { seconds, window, turns, spare } = flown;
  const result: Prospect = { intercept: flown, fight: 0, left: craft, why: '' };
  if (group.kind === 'Ordnance') {
    const stopped = stoppedBy(craft, window / 2, group);
    if (!stoppable(group)) result.warning = 'Nothing stops a slug';
    else if (seconds === undefined) result.warning = 'They will not come near enough';
    else if (stopped < 0.5) result.warning = 'Too fast for the guns';
    else if (group.members.length > 1) result.why = 'stops about ' + Math.round(stopped);
    else result.why = 'in its way';
    result.fight = window;
    return result;
  }
  const target = group.kind === 'Ships' ? 'her' : group.members.length > 1 ? 'them' : 'it';
  if (seconds === undefined) {
    result.warning =
      turns !== undefined ? 'Turns for home at ' + clock(turns) + ', before the guns bear' : 'Will not catch ' + target;
    return result;
  }
  if (group.kind === 'Craft') {
    const end = melee(craft + others, force(group.members));
    result.fight = end.seconds;
    result.left = (end.ours * craft) / (craft + others);
    if (!end.ours)
      result.warning =
        count(Math.round(craft + others), 'fighter') + ' against ' + group.members.length + ', send more';
  } else {
    // A class nobody has told yet is taken for a frigate.
    const strength = prey.strength ?? 85;
    result.fight = downIn(craft + others, strength);
    if (window < Math.min(60, result.fight)) {
      const share = Math.round((100 * window) / result.fight);
      result.warning = 'One fast pass, ' + Math.round(window) + ' s of guns, ' + share + '% of her';
    }
  }
  if (!result.warning && turns !== undefined && turns - seconds < Math.min(result.fight, 180))
    result.warning = 'Fuel for only ' + clock(Math.max(0, turns - seconds)) + ' of the fight';
  // Every correction on the way costs a little, and nobody can know them all ahead.
  if (!result.warning && flyer.berth && seconds > 1200 && spare < 400)
    result.warning = 'A long way, she may have to turn back';
  result.why = spare > 800 ? 'enough fuel' : 'fuel is short';
  return result;
}

// ── The right flight for the job ────────────────────────────────────────

export interface Offer {
  group: string;
  /** The flight that should go, or the squadron that should launch one. */
  flight?: string;
  squadron?: number;
  /** All who are ready go, for a flight of four would be too few. */
  all?: boolean;
  name: string;
  seconds: number;
  why: string;
  warning?: string;
}
/** Seconds until a group is in reach of an order, once it is found too far off. */
export const opensIn = (group: AirGroup, air: AirPicture) =>
  group.range <= 1000 * SORTIE_RANGE ? 0 : inReach({ at: group.at, velocity: group.velocity }, air);

const urgent = { Craft: 0, Ships: 1, Ordnance: 2 };
/** For every hostile group that nobody is on, the free flight that suits it
 * best. No flight is offered twice. The group that would lose the most by
 * waiting chooses first, for she may be the only one who can get there. Rounds
 * come last: close weapons take them as well, and any fighter they pass. */
export function offersFor(air: AirPicture, cover = coverOf(air)): Offer[] {
  type Bid = Omit<Offer, 'group'> & { who: string; score: number };
  const free = air.flights.filter(idle);
  const decks = air.result ? [] : air.squadrons.filter((s) => s.ready > 0);
  const bids = (group: AirGroup) => {
    const list: Bid[] = [];
    const bid = (offer: Pick<Bid, 'who' | 'name' | 'flight' | 'squadron' | 'all'>, p: Prospect, late: number) => {
      const { seconds } = p.intercept;
      if (seconds === undefined) return;
      const score = seconds + late + (p.warning ? 600 : 0);
      list.push({ ...offer, seconds, why: p.why, warning: p.warning, score });
    };
    for (const f of free) {
      // She is in a fight of her own choosing. Somebody idle is better.
      const busy = f.members.some((t) => t.target !== undefined) ? 20 : 0;
      bid({ who: f.id, flight: f.id, name: f.name }, prospect(flyerOf(f, air), able(f).length, group, air), busy);
    }
    if (group.kind === 'Ordnance') return list;
    // Squadrons with the same tanks would all fly the same course.
    const flown = new Map<string, Prospect[]>();
    for (const s of decks) {
      const key = [Math.round(air.next[s.index].deltaV / 50), s.ready].join();
      if (!flown.has(key)) {
        const ready = readyFlight(air, s.index);
        const four = prospect(ready, Math.min(4, s.ready), group, air);
        const few = group.kind === 'Craft' && four.left === 0 && s.ready > 4;
        flown.set(key, few ? [four, prospect(ready, s.ready, group, air)] : [four]);
      }
      const [four, twelve] = flown.get(key)!;
      const name = s.call + (twelve ? ' ×' + s.ready : '');
      bid({ who: 'deck' + s.index, squadron: s.index, all: !!twelve, name }, twelve ?? four, 15);
    }
    return list;
  };
  let open = air.groups
    .filter((g) => {
      const c = cover.get(g.id)!;
      if (g.range > 1000 * SORTIE_RANGE || c.on.length) return false;
      return g.kind !== 'Ordnance' || (stoppable(g) && !c.watching.length);
    })
    .sort((a, b) => urgent[a.kind] - urgent[b.kind] || a.range - b.range)
    .map((group) => ({ group, bids: bids(group).sort((a, b) => a.score - b.score) }));
  const offers: Offer[] = [];
  while ((open = open.filter((row) => row.bids.length)).length) {
    const loss = (row: (typeof open)[number]) =>
      row.group.kind === 'Ordnance' ? -1 : row.bids.length > 1 ? row.bids[1].score - row.bids[0].score : 1e6;
    const row = open.reduce((best, other) => (loss(other) > loss(best) ? other : best));
    const { who, score: _score, ...offer } = row.bids[0];
    offers.push({ group: row.group.id, ...offer });
    open = open.filter((other) => other !== row);
    for (const other of open) other.bids = other.bids.filter((one) => one.who !== who);
  }
  return offers;
}

/** A whole squadron for a salvo that those in the air cannot stop: whose turn
 * it is, when her guns are up, and how many more rounds she takes. */
export function barrage(group: AirGroup, air: AirPicture, cover: Cover) {
  if (group.kind !== 'Ordnance' || !cover.open || group.members.length < salvo || air.result) return;
  const ready = air.squadrons.filter((s) => s.ready > 0).sort((a, b) => b.ready - a.ready)[0];
  if (!ready) return;
  const { wait } = air.next[ready.index];
  // She has to be off the bow before they come under her guns, and would only
  // burn fuel if she waited for them much longer than that.
  const fire = underFire([0, 0, 0], [0, 0, 0], group);
  if (!fire || arrival(group) < wait + 5 || arrival(group) > 300) return;
  const left = {
    ...group,
    members: group.members.slice(0, Math.max(1, Math.round(group.members.length - cover.stops))),
  };
  return {
    squadron: ready.index,
    name: ready.call + ' ×' + ready.ready,
    seconds: wait,
    more: stoppedBy(ready.ready, fire, left),
  };
}

// ── Stations and axes ───────────────────────────────────────────────────

/** A direction that trouble comes from, and who comes from there. */
export interface Axis {
  id: string;
  at: Vec3;
  groups: AirGroup[];
  /** The flight that holds a station on it. */
  held?: AirFlight;
}
const sameAxis = (35 * Math.PI) / 180;
export function axesOf(air: AirPicture): Axis[] {
  const axes: Axis[] = [];
  const list = air.groups
    .filter((g) => !g.members.every((t) => t.lost) && g.range > 1000)
    .sort((a, b) => urgent[a.kind] - urgent[b.kind] || a.range - b.range);
  for (const group of list) {
    const axis = axes.find((x) => between(x.at, group.at) < sameAxis);
    if (axis) axis.groups.push(group);
    else axes.push({ id: group.id, at: group.at, groups: [group] });
  }
  for (const axis of axes)
    axis.held = air.flights.find(
      (f) => f.order?.at && f.status !== 'Returning' && between(f.order.at, axis.at) < sameAxis,
    );
  return axes;
}
/** Where a screen against an axis stands: half-way to the nearest of them, but
 * never so far out that the fuel for the way home eats up the time on station. */
export function postOn(axis: Pick<Axis, 'at' | 'groups'>): Vec3 {
  const range = Math.max(1, size(axis.at));
  const far = Math.max(40_000, Math.min(150_000, 0.5 * Math.min(...axis.groups.map((g) => g.range))));
  return axis.at.map((x) => (x * far) / range) as Vec3;
}
/** The same place swung round the carrier, for a second and a third flight. */
export function swing([x, y, z]: Vec3, turn: number): Vec3 {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return [c * x - s * y, s * x + c * y, z];
}
/** Flights on one axis stand this far apart as seen from the carrier. */
export const fan = (50 * Math.PI) / 180;
export const fanned = (i: number) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * fan;
/** What guns on a station cover. They reach farther out than from the deck
 * over an arc of twice `half`, in radians, and out to `far` metres. */
export function arcOf(post: Vec3) {
  const off = size(post);
  return { half: Math.acos(Math.min(1, off / (2 * guns))), far: off + guns };
}
/** The best free flight for a station, by when she is there and how long she can stay. */
export function guardFor(air: AirPicture, post: Vec3, taken: ReadonlySet<string> = new Set()) {
  let best: { flight: AirFlight; seconds: number } | undefined;
  for (const flight of air.flights) {
    if (taken.has(flight.id) || !idle(flight)) continue;
    const { seconds, spare } = watchAt(flyerOf(flight, air), post, air);
    if (spare > 0 && (!best || seconds < best.seconds)) best = { flight, seconds };
  }
  return best;
}

// ── What a flight is doing ──────────────────────────────────────────────

export type Duty = 'Launching' | 'Attack' | 'Station' | 'Guard' | 'Move' | 'Free' | 'Home';
export interface FlightState {
  duty: Duty;
  /** In a few words, for the strip. */
  line: string;
  /** Seconds until her guns bear, she is on station or the fight is over. */
  seconds?: number;
  /** What those seconds lead to, if it is a fight. */
  at?: 'guns';
  /** Her guns bear on somebody. */
  fighting: boolean;
  /** A ship's hull can wear down slowly with nobody winning or losing. */
  trend?: 'Winning' | 'Even' | 'Losing' | 'Slow';
  /** How much longer a station can be held. */
  hold?: number;
  low: boolean;
}
/** A flight in words: what she is about, for how long, and whether it goes well. */
export function stateOf(flight: AirFlight, air: AirPicture, cover = coverOf(air)): FlightState {
  const { lead, order, status } = flight;
  const low = flight.spare < 400;
  const plain = (duty: Duty, line: string, more: Partial<FlightState> = {}): FlightState => ({
    duty,
    line,
    fighting: false,
    low,
    ...more,
  });
  if (status === 'Returning') {
    const speed = Math.max(60, lead.closing);
    return plain('Home', 'Going home', { seconds: lead.range > 3000 ? lead.range / speed : undefined, low: false });
  }
  const prey = lead.target ?? (order?.kind === 'Attack' ? order.target : undefined);
  const group = groupOf(air, prey);
  const track = group?.members.find((t) => t.id === prey);
  const duty: Duty =
    order?.kind === 'Attack'
      ? 'Attack'
      : order?.at
        ? 'Station'
        : order?.kind === 'Move'
          ? 'Move'
          : order
            ? 'Guard'
            : 'Free';
  const launching = status === 'Launching' ? ({ duty: 'Launching' } as const) : undefined;
  if (group && track && group.kind !== 'Ordnance') {
    const near =
      size([track.at[0] - lead.at[0], track.at[1] - lead.at[1], track.at[2] - lead.at[2]]) < guns && !lead.held;
    const name = group.kind === 'Ships' ? track.name : group.name;
    if (!near) {
      const { intercept: way, warning } = prospect(flyerOf(flight, air), able(flight).length, group, air, 0, track);
      return plain(duty, name, {
        ...launching,
        seconds: way.seconds,
        at: 'guns',
        low: low || (!!warning && way.seconds === undefined),
      });
    }
    const together = (cover.get(group.id)?.on ?? [flight]).flatMap(able).filter((t) => !t.held).length;
    if (group.kind === 'Craft') {
      const { ours, seconds } = melee(Math.max(1, together), force(group.members));
      const trend = ours > 0.6 * together ? 'Winning' : ours > 0 ? 'Even' : 'Losing';
      return plain(duty, name, { ...launching, seconds, fighting: true, trend });
    }
    const seconds = downIn(Math.max(1, together), track.strength ?? 85);
    return plain(duty, name, { ...launching, seconds, fighting: true, trend: seconds < 240 ? 'Winning' : 'Slow' });
  }
  if (order?.at) {
    const off = size([order.at[0] - lead.at[0], order.at[1] - lead.at[1], order.at[2] - lead.at[2]]);
    const watch = watchAt(flyerOf(flight, air), order.at, air);
    const line = 'Station';
    return off > 9000
      ? plain('Station', line, { ...launching, seconds: watch.seconds, hold: watch.hold })
      : plain('Station', line, { hold: watch.hold });
  }
  if (group) return plain(duty, group.name, { ...launching, fighting: !lead.held });
  if (order?.kind === 'Attack') return plain('Attack', 'Lost the contact', launching);
  if (order) return plain(duty, lead.action ?? order.kind, launching);
  return plain('Free', launching ? 'Leaving the deck' : 'Free', { ...launching, seconds: lead.wait });
}
