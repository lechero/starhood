// The powers' ships: who flies what, where it is based and where it goes.
//
// Every movement is a timetable in closed form. Sol can jump any number of
// days, or run for a year while nobody watches, and still know at once where
// each squadron is. A leg takes exactly the flight time the planner itself
// would choose for it (`flightSeconds`), so a ship flown by the planner and a
// ship on the timetable leave and arrive together.
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { Vec3 } from '../astro/kepler';
import type { StarSystem } from '../astro/types';
import { G } from '../flight/controls';
import type { Class } from '../flight/registry';
import { QUIET_RANGE } from '../flight/sensors';
import { HULLS } from '../flight/shipyard';
import { FACTIONS, type FactionId } from './factions';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { livingSol } from './system';

/**
 * The flight time the planner chooses for a straight-line range, before it
 * solves the burns (navigation.ts, `attempt`). Every ship gets the same answer,
 * so a timetable or a navy's response time needs no solved course.
 */
export function flightSeconds(rangeKm: number, drive: number) {
  const limit = drive * G;
  const local = rangeKm < 1_000_000;
  const cruise = local ? 4 + 2 * (drive - 1) : 64 + 20 * (drive - 1);
  return Math.max(rangeKm / cruise + cruise / limit, 6 * Math.sqrt(rangeKm / limit), 600);
}

/** The seconds a ship burns at each end of a leg, reaching and shedding its cruise speed. */
export function burnSeconds(rangeKm: number, drive: number) {
  const local = rangeKm < 1_000_000;
  const cruise = local ? 4 + 2 * (drive - 1) : 64 + 20 * (drive - 1);
  return Math.min(cruise / (drive * G), flightSeconds(rangeKm, drive) / 2);
}

export type ForceRole = 'navy' | 'police' | 'security' | 'escort' | 'raiders';

export interface Leg {
  from: PortId;
  to: PortId;
  /** The day of the cycle it leaves on. The first leg leaves on day 0. */
  day: number;
}

/** A repeating timetable. Each leg must arrive before the next one leaves. */
export interface Itinerary {
  /** Days in one cycle. */
  period: number;
  /** Days after `CYCLE_ANCHOR_JD` that the first cycle begins. */
  offset: number;
  /** Drive setting in G for every leg. */
  drive: number;
  legs: Leg[];
}

export interface Ship {
  name: string;
  hull: Class;
}

export interface Squadron {
  id: string;
  name: string;
  faction: FactionId;
  /** The force it belongs to, as the faction calls it. */
  force: string;
  role: ForceRole;
  base: PortId;
  ships: Ship[];
  /** A navy's main formation, which answers calls for help. Pickets do not. */
  taskGroup?: boolean;
  /** A task group that never leaves its home orbit, not even to answer a call. */
  homeGuard?: boolean;
  /** Raiders run dark: no transponder, silent engines when coasting. */
  dark?: boolean;
  /** What it is doing, in a few words. */
  duty: string;
  /** Where it goes. Squadrons without one keep station at their base. */
  itinerary?: Itinerary;
}

/** Timetables count their cycles from 1 January 2026, 00:00 UTC. */
export const CYCLE_ANCHOR_JD = 2461041.5;
/** Raiders lie this far off a port they watch: outside its guards' pulse range of 3 million km. */
export const STANDOFF_KM = 4_000_000;

const ships = (hull: Class, ...names: string[]) => names.map((name) => ({ name, hull }));

// ── Order of battle ──────────────────────────────────────────────────────
// 47 lawful ships in 16 squadrons, and 12 raiders in 4 crews. Freighters,
// tankers and liners are the economy's (lib/economy); these are the guns.
export const SQUADRONS: Squadron[] = [
  {
    id: 'en-home',
    name: 'Earth Navy Home Fleet',
    faction: 'earth-accord',
    force: 'Earth Navy',
    role: 'navy',
    base: 'highport',
    taskGroup: true,
    homeGuard: true,
    duty: 'Holds Earth orbit.',
    ships: [...ships('Carrier', 'EAS Concord'), ...ships('Cruiser', 'EAS Tenacity'), ...ships('Destroyer', 'EAS Larkspur')],
  },
  {
    id: 'en-inner',
    name: 'Earth Navy Inner Patrol',
    faction: 'earth-accord',
    force: 'Earth Navy',
    role: 'navy',
    base: 'highport',
    taskGroup: true,
    duty: 'Calls at Venus and Mercury in turn.',
    ships: [...ships('Cruiser', 'EAS Aldgate'), ...ships('Destroyer', 'EAS Kestrel'), ...ships('Frigate', 'EAS Windrush')],
    itinerary: {
      period: 200,
      offset: 161,
      drive: 2,
      legs: [
        { from: 'highport', to: 'ishtar', day: 0 },
        { from: 'ishtar', to: 'highport', day: 50 },
        { from: 'highport', to: 'terminator', day: 100 },
        { from: 'terminator', to: 'highport', day: 150 },
      ],
    },
  },
  {
    id: 'en-reserve',
    name: 'Earth Navy Reserve',
    faction: 'earth-accord',
    force: 'Earth Navy',
    role: 'navy',
    base: 'highport',
    taskGroup: true,
    duty: 'Holds Earth orbit in reserve, ready to answer a call.',
    ships: [...ships('Cruiser', 'EAS Ardent'), ...ships('Destroyer', 'EAS Harrier'), ...ships('Frigate', 'EAS Petrel')],
  },
  {
    id: 'og-highport',
    name: 'Orbital Guard, Highport',
    faction: 'earth-accord',
    force: 'Orbital Guard',
    role: 'police',
    base: 'highport',
    duty: 'Inspects transponders on the Earth approaches.',
    ships: ships('Cutter', 'OG Lantern', 'OG Beacon', 'OG Warden', 'OG Tally'),
  },
  {
    id: 'og-lunar',
    name: 'Orbital Guard, Lunar Station',
    faction: 'earth-accord',
    force: 'Orbital Guard',
    role: 'police',
    base: 'shackleton',
    duty: 'Inspects transponders around the Moon.',
    ships: ships('Cutter', 'OG Sextant', 'OG Plumb'),
  },
  {
    id: 'mn-home',
    name: 'Mars Navy Home Squadron',
    faction: 'mars-commonwealth',
    force: 'Mars Navy',
    role: 'navy',
    base: 'phobos-yard',
    taskGroup: true,
    homeGuard: true,
    duty: 'Holds Mars orbit.',
    ships: [...ships('Cruiser', 'MCS Tharsis'), ...ships('Destroyer', 'MCS Arsia', 'MCS Pavonis')],
  },
  {
    id: 'mn-belt',
    name: 'Mars Navy Belt Squadron',
    faction: 'mars-commonwealth',
    force: 'Mars Navy',
    role: 'navy',
    base: 'phobos-yard',
    taskGroup: true,
    duty: 'Shows the flag at Vesta.',
    ships: [...ships('Destroyer', 'MCS Hellas'), ...ships('Frigate', 'MCS Argyre', 'MCS Elysium')],
    itinerary: {
      period: 300,
      offset: 342,
      drive: 2,
      legs: [
        { from: 'phobos-yard', to: 'rheasilvia', day: 0 },
        { from: 'rheasilvia', to: 'phobos-yard', day: 150 },
      ],
    },
  },
  // Two pickets take turns at Ceres. The relief always arrives before the
  // ship it relieves leaves, so Occator is never without one.
  {
    id: 'mn-picket-a',
    name: 'Mars Navy Ceres Picket A',
    faction: 'mars-commonwealth',
    force: 'Mars Navy',
    role: 'navy',
    base: 'phobos-yard',
    duty: 'Takes its turn on picket at Ceres.',
    ships: [...ships('Destroyer', 'MCS Noctis'), ...ships('Frigate', 'MCS Gale')],
    itinerary: {
      period: 400,
      offset: 332,
      drive: 2,
      legs: [
        { from: 'phobos-yard', to: 'occator', day: 0 },
        { from: 'occator', to: 'phobos-yard', day: 300 },
      ],
    },
  },
  {
    id: 'mn-picket-b',
    name: 'Mars Navy Ceres Picket B',
    faction: 'mars-commonwealth',
    force: 'Mars Navy',
    role: 'navy',
    base: 'phobos-yard',
    duty: 'Takes its turn on picket at Ceres.',
    ships: [...ships('Destroyer', 'MCS Jezero'), ...ships('Frigate', 'MCS Gusev')],
    itinerary: {
      period: 400,
      offset: 132,
      drive: 2,
      legs: [
        { from: 'phobos-yard', to: 'occator', day: 0 },
        { from: 'occator', to: 'phobos-yard', day: 300 },
      ],
    },
  },
  {
    id: 'phobos-watch',
    name: 'Phobos Watch',
    faction: 'mars-commonwealth',
    force: 'Phobos Watch',
    role: 'police',
    base: 'phobos-yard',
    duty: 'Inspects transponders on the Mars approaches.',
    ships: ships('Cutter', 'PW Stickney', 'PW Limtoc', 'PW Drunlo', 'PW Clustril'),
  },
  {
    id: 'combine-security',
    name: 'Combine Security',
    faction: 'selene',
    force: 'Combine Security',
    role: 'security',
    base: 'shackleton',
    duty: 'Guards the Combine’s port and its propellant.',
    ships: ships('Cutter', 'CS Faustini', 'CS Hermite', 'CS Peary'),
  },
  {
    id: 'halden-home',
    name: 'Halden Security',
    faction: 'halden',
    force: 'Halden Security',
    role: 'security',
    base: 'rheasilvia',
    duty: 'Guards Rheasilvia Works.',
    ships: [...ships('Frigate', 'HS Marcia'), ...ships('Cutter', 'HS Minucia', 'HS Aelia')],
  },
  {
    id: 'halden-claims',
    name: 'Halden Claims Patrol',
    faction: 'halden',
    force: 'Halden Security',
    role: 'security',
    base: 'rheasilvia',
    duty: 'Watches over Halden’s claim at Psyche.',
    ships: ships('Frigate', 'HS Calpurnia', 'HS Cornelia'),
    itinerary: {
      period: 400,
      offset: 322,
      drive: 2,
      legs: [
        { from: 'rheasilvia', to: 'psyche-deep', day: 0 },
        { from: 'psyche-deep', to: 'rheasilvia', day: 200 },
      ],
    },
  },
  {
    id: 'occator-guard',
    name: 'Occator Port Guard',
    faction: 'occator',
    force: 'Port guard',
    role: 'security',
    base: 'occator',
    duty: 'Keeps order at the exchange.',
    ships: ships('Cutter', 'OWC Cerealia', 'OWC Vinalia'),
  },
  {
    id: 'ironvale-highport',
    name: 'Ironvale Highport Wing',
    faction: 'ironvale',
    force: 'Ironvale escort wing',
    role: 'escort',
    base: 'highport',
    duty: 'Waits for clients who want an escort.',
    ships: ships('Frigate', 'IV Sabre', 'IV Lance', 'IV Pike', 'IV Glaive'),
  },
  {
    id: 'ironvale-occator',
    name: 'Ironvale Occator Wing',
    faction: 'ironvale',
    force: 'Ironvale escort wing',
    role: 'escort',
    base: 'occator',
    duty: 'Waits for clients who want an escort.',
    ships: ships('Frigate', 'IV Halberd', 'IV Partisan', 'IV Voulge', 'IV Bardiche'),
  },
  // Raider crews sail from Pallas to lie off a weakly guarded port, then go
  // home to fence what they took. They never show a transponder.
  {
    id: 'raiders-corvids',
    name: 'The Corvids',
    faction: 'raiders',
    force: 'Raider crews',
    role: 'raiders',
    base: 'pallas-freehold',
    dark: true,
    duty: 'Lies off Psyche Deep.',
    ships: ships('Frigate', 'Magpie', 'Jackdaw', 'Rook'),
    itinerary: {
      period: 300,
      offset: 280,
      drive: 2,
      legs: [
        { from: 'pallas-freehold', to: 'psyche-deep', day: 0 },
        { from: 'psyche-deep', to: 'pallas-freehold', day: 150 },
      ],
    },
  },
  {
    id: 'raiders-sighthounds',
    name: 'The Sighthounds',
    faction: 'raiders',
    force: 'Raider crews',
    role: 'raiders',
    base: 'pallas-freehold',
    dark: true,
    duty: 'Lies off the Ceres approaches.',
    ships: ships('Frigate', 'Lurcher', 'Whippet', 'Saluki'),
    itinerary: {
      period: 300,
      offset: 20,
      drive: 2,
      legs: [
        { from: 'pallas-freehold', to: 'occator', day: 0 },
        { from: 'occator', to: 'pallas-freehold', day: 150 },
      ],
    },
  },
  {
    id: 'raiders-tacks',
    name: 'The Tacks',
    faction: 'raiders',
    force: 'Raider crews',
    role: 'raiders',
    base: 'pallas-freehold',
    dark: true,
    duty: 'Lies off the Vesta approaches.',
    ships: [...ships('Destroyer', 'Brass Tack'), ...ships('Frigate', 'Ten Penny', 'Rivet', 'Nail Gun')],
    itinerary: {
      period: 300,
      offset: 15,
      drive: 2,
      legs: [
        { from: 'pallas-freehold', to: 'rheasilvia', day: 0 },
        { from: 'rheasilvia', to: 'pallas-freehold', day: 150 },
      ],
    },
  },
  {
    id: 'raiders-cinders',
    name: 'The Cinders',
    faction: 'raiders',
    force: 'Raider crews',
    role: 'raiders',
    base: 'pallas-freehold',
    dark: true,
    duty: 'Stays home and fences cargo.',
    ships: ships('Frigate', 'Cinder', 'Ember'),
  },
];

export const SQUADRON_BY_ID = new Map(SQUADRONS.map((s) => [s.id, s]));

/** Every force a faction has, with its ship count: the faction's order of battle. */
export function forcesOf(faction: FactionId) {
  const forces = new Map<string, { name: string; role: ForceRole; ships: number; squadrons: Squadron[] }>();
  for (const s of SQUADRONS) {
    if (s.faction !== faction) continue;
    const force = forces.get(s.force) ?? { name: s.force, role: s.role, ships: 0, squadrons: [] };
    force.ships += s.ships.length;
    force.squadrons.push(s);
    forces.set(s.force, force);
  }
  return [...forces.values()];
}

/** How far a coasting ship of this class can be heard, in km. */
export function quietRange(hull: Class) {
  if (hull in HULLS) return HULLS[hull as keyof typeof HULLS].quiet;
  return hull === 'Cutter' ? 20_000 : QUIET_RANGE;
}

/** A squadron is heard as well as its loudest ship. */
export const squadronQuiet = (s: Squadron) => Math.max(...s.ships.map((ship) => quietRange(ship.hull)));

/** Map colour for each power's ships. Text never wears it: it marks identity next to a name. */
export const FACTION_COLOR: Record<FactionId, string> = {
  'earth-accord': '#90b4ff',
  'mars-commonwealth': '#ff8a70',
  meridian: '#f2d17c',
  selene: '#c8d3e0',
  halden: '#e8b45a',
  occator: '#5fd4c4',
  ironvale: '#75e4ff',
  raiders: '#ff5577',
  independents: '#a9b2c3',
};

// ── Where everyone is ────────────────────────────────────────────────────

/** One leg of one cycle, with its times and its far-level endpoints. */
export interface LegRun {
  key: string;
  squadron: Squadron;
  cycle: number;
  index: number;
  from: PortId;
  to: PortId;
  drive: number;
  /** Julian dates. */
  depart: number;
  arrive: number;
  /** Heliocentric km, where the leg starts at departure and ends at arrival. */
  start: Vec3;
  end: Vec3;
  /** Seconds of burn at each end. */
  burn: number;
  /** Set on a leg flown off the timetable: the sortie it belongs to. */
  sortie?: string;
}

/**
 * Legs flown off the timetable, in answer to an event: a navy task group
 * answering a raid, or raiders leaving before it gets there. From the first
 * leg's departure until `release`, the sortie decides where the squadron is;
 * after that its timetable does again, and must find it where it left it.
 */
export interface Sortie {
  id: string;
  squadron: Squadron;
  /** Why it flies, in a few words: shown instead of the squadron's usual duty. */
  purpose: string;
  legs: LegRun[];
  release: number;
}

export interface SortiePlan {
  from: PortId;
  to: PortId;
  depart: number;
  drive: number;
}

export type Status =
  | { kind: 'port'; port: PortId; since: number | null; next: LegRun | null; last: LegRun | null }
  | { kind: 'transit'; leg: LegRun };

const LEG_CACHE_LIMIT = 2000;

/** Answers where every squadron is at any date. Keep one: it caches legs. */
export class ForceSchedule {
  private readonly layout: SystemLayout;
  private readonly legs = new Map<string, LegRun>();

  constructor(system: StarSystem = livingSol) {
    this.layout = new SystemLayout(system);
  }

  private bodyKm(bodyId: string): Vec3 {
    const i = this.layout.indexOf(bodyId) * 3;
    const abs = this.layout.abs;
    return [abs[i] * AU_KM, abs[i + 1] * AU_KM, abs[i + 2] * AU_KM];
  }

  /** Where a squadron holds at a port: on station at home, off it when it lies in wait. */
  private holdKm(s: Squadron, port: PortId): Vec3 {
    const centre = this.bodyKm(PORTS[port].bodyId);
    if (!s.dark || port === s.base) return centre;
    const angle = 2.1 * SQUADRONS.indexOf(s);
    return [centre[0] + STANDOFF_KM * Math.cos(angle), centre[1] + STANDOFF_KM * Math.sin(angle), centre[2]];
  }

  /** A leg leaving `from` at `depart`, with the planner's flight time for the range at departure. */
  private makeLeg(s: Squadron, key: string, from: PortId, to: PortId, depart: number, drive: number) {
    this.layout.updatePositions(depart);
    const start = this.holdKm(s, from);
    const target = this.holdKm(s, to);
    const rangeKm = Math.hypot(target[0] - start[0], target[1] - start[1], target[2] - start[2]);
    const arrive = depart + flightSeconds(rangeKm, drive) / DAY;
    this.layout.updatePositions(arrive);
    return { key, from, to, drive, depart, arrive, start, end: this.holdKm(s, to), burn: burnSeconds(rangeKm, drive) };
  }

  run(s: Squadron, cycle: number, index: number): LegRun {
    const it = s.itinerary!;
    const count = it.legs.length;
    cycle += Math.floor(index / count);
    index = ((index % count) + count) % count;
    const key = `${s.id}:${cycle}:${index}`;
    const cached = this.legs.get(key);
    if (cached) return cached;
    const leg = it.legs[index];
    const depart = CYCLE_ANCHOR_JD + it.offset + cycle * it.period + leg.day;
    const run: LegRun = { squadron: s, cycle, index, ...this.makeLeg(s, key, leg.from, leg.to, depart, it.drive) };
    if (this.legs.size >= LEG_CACHE_LIMIT) this.legs.clear();
    this.legs.set(key, run);
    return run;
  }

  /** The timetable's leg at `jd`, or the last one flown, whatever sorties say. */
  private baseLegAt(s: Squadron, jd: number): LegRun | null {
    const it = s.itinerary;
    if (!it) return null;
    const t = jd - CYCLE_ANCHOR_JD - it.offset;
    const cycle = Math.floor(t / it.period);
    const day = t - cycle * it.period;
    let index = 0;
    for (let i = 0; i < it.legs.length; i++) if (it.legs[i].day <= day) index = i;
    return this.run(s, cycle, index);
  }

  /** The timetable's first leg leaving at or after `jd`. */
  private baseFrom(s: Squadron, jd: number): LegRun | null {
    const leg = this.baseLegAt(s, jd);
    if (!leg) return null;
    return leg.depart >= jd ? leg : this.run(s, leg.cycle, leg.index + 1);
  }

  // ── Sorties ─────────────────────────────────────────────────────────────

  private readonly sorties = new Map<string, Sortie[]>();

  /** Fly a squadron off its timetable. Legs follow one another; each leaves after the last arrives. */
  addSortie(s: Squadron, id: string, purpose: string, plan: SortiePlan[], release: (legs: LegRun[]) => number) {
    const legs = plan.map((p, i) => ({
      squadron: s,
      cycle: -1,
      index: i,
      sortie: id,
      ...this.makeLeg(s, `sortie:${id}:${i}`, p.from, p.to, p.depart, p.drive),
    }));
    const sortie: Sortie = { id, squadron: s, purpose, legs, release: Math.max(legs.at(-1)!.arrive, release(legs)) };
    const list = this.sorties.get(s.id) ?? [];
    list.push(sortie);
    list.sort((a, b) => a.legs[0].depart - b.legs[0].depart);
    this.sorties.set(s.id, list);
    return sortie;
  }

  /** Forget a sortie that has not flown yet, when a sooner one replaces it. */
  dropSortie(s: Squadron, id: string) {
    const list = this.sorties.get(s.id);
    if (list) this.sorties.set(s.id, list.filter((x) => x.id !== id));
  }

  clearSorties() {
    this.sorties.clear();
  }

  /** The sortie in charge of a squadron at `jd`, if any. */
  sortieAt(s: Squadron, jd: number): Sortie | null {
    for (const x of this.sorties.get(s.id) ?? []) if (x.legs[0].depart <= jd && jd < x.release) return x;
    return null;
  }

  sortieOf(leg: LegRun): Sortie | null {
    if (!leg.sortie) return null;
    return this.sorties.get(leg.squadron.id)?.find((x) => x.id === leg.sortie) ?? null;
  }

  /** Sorties of every squadron that have begun by `jd` or begin before `until`. */
  sortiesBetween(jd: number, until: number) {
    const found: Sortie[] = [];
    for (const list of this.sorties.values())
      for (const x of list) if (x.release > jd && x.legs[0].depart <= until) found.push(x);
    return found;
  }

  /**
   * Whether a squadron could fly a sortie from `start` until `release` without
   * missing its timetable: in port all that time, with nothing else ordered.
   */
  free(s: Squadron, start: number, release: number) {
    for (const x of this.sorties.get(s.id) ?? []) if (x.legs[0].depart < release && start < x.release) return false;
    const leg = this.baseLegAt(s, start);
    if (leg && start < leg.arrive) return false;
    const next = this.baseFrom(s, start);
    return !next || next.depart >= release;
  }

  /** The leg a squadron is flying at `jd`, or the last one it flew. */
  legAt(s: Squadron, jd: number): LegRun | null {
    const sortie = this.sortieAt(s, jd);
    if (sortie) return sortie.legs.findLast((l) => l.depart <= jd)!;
    return this.baseLegAt(s, jd);
  }

  /** The leg a squadron flies after this one, sorties included. */
  after(leg: LegRun): LegRun | null {
    const s = leg.squadron;
    const sortie = this.sortieOf(leg);
    if (sortie && leg.index + 1 < sortie.legs.length) return sortie.legs[leg.index + 1];
    const from = sortie ? sortie.release : leg.arrive;
    let next = s.itinerary ? this.baseFrom(s, from) : null;
    // A timetabled leg that would leave inside a sortie gives way to it.
    for (const x of this.sorties.get(s.id) ?? [])
      if (x !== sortie && x.legs[0].depart >= from && (!next || x.legs[0].depart <= next.depart)) {
        next = x.legs[0];
        break;
      }
    return next;
  }

  /** The leg flying or last flown at `jd`; for a squadron that has never left its base, the first it will fly. */
  legOrNext(s: Squadron, jd: number): LegRun | null {
    return this.legAt(s, jd) ?? this.sortiesBetween(jd, Infinity).find((x) => x.squadron === s)?.legs[0] ?? null;
  }

  status(s: Squadron, jd: number): Status {
    const leg = this.legAt(s, jd);
    if (!leg) return { kind: 'port', port: s.base, since: null, next: this.legOrNext(s, jd), last: null };
    if (jd < leg.arrive) return { kind: 'transit', leg };
    return { kind: 'port', port: leg.to, since: leg.arrive, next: this.after(leg), last: leg };
  }

  /** Squadrons in port at `jd`, by port. Squadrons under way are in none. */
  presence(jd: number) {
    const present = new Map<PortId, Squadron[]>(PORT_IDS.map((id) => [id, []]));
    for (const s of SQUADRONS) {
      const status = this.status(s, jd);
      if (status.kind === 'port') present.get(status.port)!.push(s);
    }
    return present;
  }

  /** Legs that leave or reach a port within `days`, soonest first. */
  due(port: PortId, jd: number, days: number) {
    const events: { leg: LegRun; kind: 'arrives' | 'leaves'; at: number }[] = [];
    for (const s of SQUADRONS) {
      let leg = this.legOrNext(s, jd);
      for (let k = 0; leg && k < 8 && leg.depart <= jd + days; k++, leg = this.after(leg)) {
        if (leg.from === port && leg.depart > jd) events.push({ leg, kind: 'leaves', at: leg.depart });
        if (leg.to === port && leg.arrive > jd && leg.arrive <= jd + days) events.push({ leg, kind: 'arrives', at: leg.arrive });
      }
    }
    return events.sort((a, b) => a.at - b.at);
  }

  /** Far level: a straight line at constant speed between the leg's ends. */
  static proxyKm(leg: LegRun, jd: number): Vec3 {
    const f = Math.min(1, Math.max(0, (jd - leg.depart) / (leg.arrive - leg.depart)));
    return [0, 1, 2].map((k) => leg.start[k] + (leg.end[k] - leg.start[k]) * f) as Vec3;
  }

  /** The drive a squadron shows on a leg at `jd`, in G: full at either end, none while it coasts. */
  static burnAt(leg: LegRun, jd: number) {
    const t = (jd - leg.depart) * DAY;
    const total = (leg.arrive - leg.depart) * DAY;
    return t >= 0 && t <= total && (t < leg.burn || t > total - leg.burn) ? leg.drive : 0;
  }
}

/** A name as it reads inside a sentence: "the Tacks", "the Earth Navy Reserve". */
export const inSentence = (name: string) => (name.startsWith('The ') ? 'the ' + name.slice(4) : 'the ' + name);
/** A name as it opens a sentence: "The Tacks", "The Earth Navy Reserve". */
export const opening = (name: string) => (name.startsWith('The ') ? name : 'The ' + name);

/** The lawful owner's name for a faction, short enough for a chip. */
export const factionShort = (id: FactionId) => FACTIONS[id].short;
