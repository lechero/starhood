// Raids: raider crews lie dark off a weakly guarded port and strike ships
// as they brake into orbit, when the ship is slow, predictable and alone.
// They avoid fights they cannot win, and they know travel times: when a navy
// answers a raid, the crew leaves before it can arrive.
//
// Everything here follows from the timetables in forces.ts and a seed, in
// time order. The same Sol, the same captain's deeds and the same date give
// the same raids, the same answers and the same news, on every machine.
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { Class } from '../flight/registry';
import { FACTIONS, type FactionId, type Relations, initialRelations } from './factions';
import { CYCLE_ANCHOR_JD, ForceSchedule, SQUADRONS, type Squadron, flightSeconds } from './forces';
import { PORTS, type PortId } from './ports';
import { pick, random } from './random';
import { RESPONSE_DRIVE, defends } from './security';
import { livingSol } from './system';

// ── Strength ──────────────────────────────────────────────────────────────
// A plain measure of what a ship brings to a fight: point defence, salvos
// and armour together. Fights are settled by comparing sides, not flown.

const HULL_STRENGTH: Partial<Record<Class, number>> = {
  Cutter: 1,
  Courier: 1,
  Frigate: 2,
  Destroyer: 3,
  Cruiser: 4,
  Carrier: 5,
};
/** A freighter's point defence: enough to spoil a careless pass, no more. */
export const MERCHANT_STRENGTH = 0.5;
export const strengthOf = (hull: Class) => HULL_STRENGTH[hull] ?? MERCHANT_STRENGTH;
export const squadronStrength = (s: Squadron) => s.ships.reduce((sum, ship) => sum + strengthOf(ship.hull), 0);

/**
 * Port guards wait at the port, and raiders run dark, so the guards see a
 * strike late and bring half their weight to it. A patrol out on the
 * approaches, or an escort flying with the ship, sees them coming: then the
 * guards bring all of it.
 */
export const GUARD_EYES = 0.5;
export const PATROL_EYES = 1;

/** Ships that guard a port when raiders strike. Escort wings guard their clients, not the port. */
export const portGuards = (present: readonly Squadron[]) =>
  present.filter((s) => !s.dark && FACTIONS[s.faction].kind !== 'outlaws' && s.role !== 'escort');

export const guardStrength = (present: readonly Squadron[]) =>
  portGuards(present).reduce((sum, s) => sum + squadronStrength(s), 0);

/** The chance that attackers who choose to strike get what they came for. */
export const strikeOdds = (attack: number, defence: number) => attack / (attack + defence);

// ── Timing ────────────────────────────────────────────────────────────────

/** Raids are counted from the timetables' first day. */
export const RAID_START_JD = CYCLE_ANCHOR_JD;
/** A crew strikes the first time a day or more after it settles in, then every 6 to 14 days. */
const FIRST_STRIKE = [1, 4] as const;
const STRIKE_GAP = [6, 14] as const;
/** From the call to the task group leaving its port. */
export const DISPATCH_DAYS = 0.25;
/** How long a task group stays at the port it answered before going back. */
export const LINGER_DAYS = 5;
/** Task groups sprint to a raid at full drive and come back at 2 G, saving fuel. */
export const RETURN_DRIVE = 2;
/** No navy sends a task group on a sprint longer than this for one raid. */
export const MAX_RESPONSE_DAYS = 40;
/** Raiders leave this long before a navy can arrive. */
export const WARNING_DAYS = 1;
const CHUNK_DAYS = 30;

// ── Victims ───────────────────────────────────────────────────────────────
// Who brakes into each port. Names are original placeholders.

const TRAFFIC: Partial<Record<PortId, { faction: FactionId; hull: Class; cargo: string }[]>> = {
  'psyche-deep': [
    { faction: 'halden', hull: 'Bulk freighter', cargo: 'ore' },
    { faction: 'halden', hull: 'Bulk freighter', cargo: 'precious metals' },
    { faction: 'independents', hull: 'Prospector', cargo: 'metals' },
  ],
  occator: [
    { faction: 'occator', hull: 'Tanker', cargo: 'water' },
    { faction: 'meridian', hull: 'Hauler', cargo: 'machinery' },
    { faction: 'independents', hull: 'Hauler', cargo: 'food' },
  ],
  rheasilvia: [
    { faction: 'halden', hull: 'Bulk freighter', cargo: 'ore' },
    { faction: 'selene', hull: 'Tanker', cargo: 'propellant' },
    { faction: 'independents', hull: 'Prospector', cargo: 'ore' },
  ],
};
const FALLBACK = [{ faction: 'independents' as FactionId, hull: 'Hauler' as Class, cargo: 'freight' }];

export const MERCHANT_NAMES = [
  'Dun Mare',
  'Quiet Ledger',
  'Saltmarsh',
  'Brightwater',
  'Pennywhistle',
  'Long Furrow',
  'Iron Psalm',
  'Weatherly',
  'Copper Kettle',
  'Small Hours',
  'Hesper',
  'Good Measure',
  'Linden',
  'Slow Harvest',
  'Tallyman',
  'Ninefold',
  'Amber Road',
  'Patient Grey',
  'Overcast',
  'Fieldfare',
  'Kittiwake',
  'Lodestar',
  'Hollow Bell',
  'Marigold',
] as const;

// ── Records ───────────────────────────────────────────────────────────────

export type RaidOutcome = 'deterred' | 'repelled' | 'taken';

export interface Dispatch {
  squadron: Squadron;
  from: PortId;
  /** Julian dates: leaves its port, reaches the raided one, starts home, is home. */
  depart: number;
  arrive: number;
  leave: number;
  home: number;
}

export interface Raid {
  id: string;
  crew: Squadron;
  port: PortId;
  jd: number;
  victim: { faction: FactionId; hull: Class; name: string; cargo: string };
  attack: number;
  defence: number;
  /** Lawful ships at the port when the crew struck. */
  guards: Squadron[];
  /** Whether the captain was on patrol there. */
  withPlayer: boolean;
  /** Whether the captain rode with the crew. */
  withRider: boolean;
  outcome: RaidOutcome;
  response: Dispatch | null;
  /** Why no task group came, after a raid that succeeded. */
  unanswered: 'too far' | 'busy' | 'nobody' | 'on hand' | null;
  /** When the crew left, if the answer made it go early. */
  crewLeft: number | null;
}

/** What the captain has done that changes the raids. Comes from the career. */
export interface RaidEffects {
  relations: Relations;
  /** The captain on patrol at a port, from when until when. */
  /** When the captain was on watch where, and what their ship brought to a fight. */
  duties: { port: PortId; from: number; until: number; strength?: number }[];
  /** Crews the captain's hunts drove off, and when. */
  scattered: { crew: string; at: number }[];
  /** When the captain rode with a crew off a port, and what their ship brought to its strikes. */
  rides?: { crew: string; port: PortId; from: number; until: number; strength?: number }[];
}

export const NO_EFFECTS: RaidEffects = { relations: initialRelations(), duties: [], scattered: [], rides: [] };

/** A crew's stay off a port, from settling in to its timetabled departure. */
export interface Lurk {
  key: string;
  crew: Squadron;
  port: PortId;
  from: number;
  until: number;
  /** The timetable's leg home. */
  cycle: number;
  index: number;
}

const CREWS = SQUADRONS.filter((s) => s.dark && s.itinerary);
const RESPONDERS = SQUADRONS.filter(
  (s) => s.taskGroup && !s.homeGuard && FACTIONS[s.faction].kind === 'government',
);

type Event = { kind: 'strike'; jd: number; lurk: Lurk; k: number } | { kind: 'scatter'; jd: number; crew: string };

/**
 * Every raid from RAID_START_JD on, worked out in time order. Keep one per
 * schedule: it flies navies and raiders off their timetables by adding
 * sorties to that schedule, so the map and the security of every port see
 * the answers too.
 */
export class RaidLog {
  readonly raids: Raid[] = [];
  private effects: RaidEffects = NO_EFFECTS;
  private processed = RAID_START_JD;
  private readonly withdrawn = new Map<string, number>();
  private readonly layout = new SystemLayout(livingSol);

  constructor(
    readonly schedule: ForceSchedule = new ForceSchedule(),
    effects: RaidEffects = NO_EFFECTS,
  ) {
    this.reset(effects);
  }

  /** Start again from the first day with these effects. The schedule's sorties are rebuilt with it. */
  reset(effects: RaidEffects) {
    this.effects = effects;
    this.raids.length = 0;
    this.withdrawn.clear();
    this.processed = RAID_START_JD;
    this.schedule.clearSorties();
  }

  /** The same effects as last time? Then nothing needs working out again. */
  sameEffects(effects: RaidEffects) {
    return JSON.stringify(effects) === JSON.stringify(this.effects);
  }

  /** Work out every raid up to `jd`. */
  through(jd: number) {
    while (this.processed < jd) {
      const until = Math.min(jd, this.processed + CHUNK_DAYS);
      const events: Event[] = [];
      for (const lurk of this.lurks(this.processed, until))
        lurk.strikes.forEach((t, k) => {
          if (t > this.processed && t <= until) events.push({ kind: 'strike', jd: t, lurk, k });
        });
      for (const s of this.effects.scattered)
        if (s.at > this.processed && s.at <= until) events.push({ kind: 'scatter', jd: s.at, crew: s.crew });
      events.sort((a, b) => a.jd - b.jd || (a.kind === 'scatter' ? -1 : 1));
      for (const e of events) {
        if (e.kind === 'scatter') this.scatter(e.crew, e.jd);
        else this.strike(e.lurk, e.k, e.jd);
      }
      this.processed = until;
    }
    return this;
  }

  /** Raids that came to something (strikes, not crews that thought better of it), newest first. */
  recent(jd: number, days: number, port?: PortId) {
    this.through(jd);
    const found: Raid[] = [];
    for (let i = this.raids.length - 1; i >= 0; i--) {
      const r = this.raids[i];
      if (r.jd > jd) continue;
      if (r.jd < jd - days) break;
      if (r.outcome !== 'deterred' && (!port || r.port === port)) found.push(r);
    }
    return found;
  }

  /** Crews lying off a port at `jd`. Nobody knows this for sure: it is what a fight finds. */
  lurkers(port: PortId, jd: number) {
    this.through(jd);
    return CREWS.filter((crew) => {
      const status = this.schedule.status(crew, jd);
      return status.kind === 'port' && status.port === port && port !== crew.base;
    });
  }

  /**
   * What is known: crews that struck in the last `days` and are still out,
   * where they struck last, and when. Raiders run dark, so this is all anyone
   * has to go on. Word gets round when a crew goes home, so a crew that has
   * left is no longer reported.
   */
  reported(jd: number, days: number) {
    const known = new Map<string, Raid>();
    for (const r of this.recent(jd, days)) if (!known.has(r.crew.id)) known.set(r.crew.id, r);
    for (const [id, r] of known) if (!this.lurkers(r.port, jd).includes(r.crew)) known.delete(id);
    return known;
  }

  /** How strongly a port is guarded at `jd`, before anyone adds an escort or a patrol. */
  guardsAt(port: PortId, jd: number) {
    this.through(jd);
    return portGuards(this.schedule.presence(jd).get(port)!);
  }

  // ── Working it out ──────────────────────────────────────────────────────

  private lurks(from: number, until: number) {
    const found: (Lurk & { strikes: number[] })[] = [];
    for (const crew of CREWS) {
      const it = crew.itinerary!;
      const first = Math.floor((from - CYCLE_ANCHOR_JD - it.offset) / it.period) - 1;
      const last = Math.floor((until - CYCLE_ANCHOR_JD - it.offset) / it.period);
      for (let cycle = first; cycle <= last; cycle++)
        for (let index = 0; index < it.legs.length; index++) {
          const leg = this.schedule.run(crew, cycle, index);
          if (leg.to === crew.base) continue;
          const away = this.schedule.run(crew, cycle, index + 1);
          if (away.depart <= from || leg.arrive > until) continue;
          const key = `${crew.id}:${leg.cycle}:${leg.index}`;
          const roll = random(`raids:${key}`);
          const strikes: number[] = [];
          for (
            let t = leg.arrive + FIRST_STRIKE[0] + roll() * (FIRST_STRIKE[1] - FIRST_STRIKE[0]);
            t < away.depart - 0.5;
            t += STRIKE_GAP[0] + roll() * (STRIKE_GAP[1] - STRIKE_GAP[0])
          )
            strikes.push(t);
          found.push({
            key,
            crew,
            port: leg.to,
            from: leg.arrive,
            until: away.depart,
            cycle: away.cycle,
            index: away.index,
            strikes,
          });
        }
    }
    return found;
  }

  private onDuty(port: PortId, jd: number) {
    return this.effects.duties.find((d) => d.port === port && d.from <= jd && jd < d.until);
  }

  private strike(lurk: Lurk, k: number, jd: number) {
    const left = this.withdrawn.get(lurk.key);
    if (left !== undefined && left <= jd) return;
    const { crew, port } = lurk;
    const roll = random(`strike:${lurk.key}:${k}`);
    const kind = pick(roll, TRAFFIC[port] ?? FALLBACK);
    const victim = { ...kind, name: pick(roll, MERCHANT_NAMES) };
    const guards = portGuards(this.schedule.presence(jd).get(port)!);
    const duty = this.onDuty(port, jd);
    const withPlayer = !!duty;
    const ride = this.effects.rides?.find((r) => r.crew === crew.id && r.port === port && r.from <= jd && jd < r.until);
    const attack = squadronStrength(crew) + (ride ? (ride.strength ?? strengthOf('Courier')) : 0);
    const defence =
      guardStrength(guards) * (withPlayer ? PATROL_EYES : GUARD_EYES) +
      (duty ? (duty.strength ?? strengthOf('Courier')) : 0) +
      strengthOf(victim.hull);
    const odds = roll();
    const outcome: RaidOutcome =
      attack < defence ? 'deterred' : odds < strikeOdds(attack, defence) ? 'taken' : 'repelled';
    const raid: Raid = {
      id: `${lurk.key}:${k}`,
      crew,
      port,
      jd,
      victim,
      attack,
      defence,
      guards,
      withPlayer,
      withRider: !!ride,
      outcome,
      response: null,
      unanswered: null,
      crewLeft: null,
    };
    if (outcome === 'taken') this.answer(raid, lurk);
    this.raids.push(raid);
  }

  private rangeKm(a: PortId, b: PortId, jd: number) {
    this.layout.updatePositions(jd);
    const i = this.layout.indexOf(PORTS[a].bodyId) * 3;
    const j = this.layout.indexOf(PORTS[b].bodyId) * 3;
    const abs = this.layout.abs;
    return Math.hypot(abs[i] - abs[j], abs[i + 1] - abs[j + 1], abs[i + 2] - abs[j + 2]) * AU_KM;
  }

  /** Send the nearest free task group willing to defend the port, and let the crew see it coming. */
  private answer(raid: Raid, lurk: Lurk) {
    const { port, jd } = raid;
    if (raid.guards.some((s) => s.taskGroup)) {
      raid.unanswered = 'on hand';
      return;
    }
    // One answer at a time: a task group already on its way, or still there, covers the port.
    const coming = this.schedule
      .sortiesBetween(jd, jd)
      .some((x) => !x.squadron.dark && x.legs[0].to === port && jd < x.legs[x.legs.length - 1].depart);
    if (coming) {
      raid.unanswered = 'on hand';
      return;
    }
    let best: Dispatch | null = null;
    let willing = false;
    let nearest = Infinity;
    const depart = jd + DISPATCH_DAYS;
    for (const s of RESPONDERS) {
      if (!defends(this.effects.relations, s.faction, port)) continue;
      willing = true;
      const status = this.schedule.status(s, depart);
      if (status.kind !== 'port' || status.port === port) continue;
      const from = status.port;
      const arrive = depart + flightSeconds(this.rangeKm(from, port, depart), RESPONSE_DRIVE) / DAY;
      nearest = Math.min(nearest, arrive - jd);
      if (arrive - jd > MAX_RESPONSE_DAYS) continue;
      const leave = arrive + LINGER_DAYS;
      const home = leave + flightSeconds(this.rangeKm(port, from, leave), RETURN_DRIVE) / DAY;
      if (!this.schedule.free(s, depart, home)) continue;
      if (!best || arrive < best.arrive) best = { squadron: s, from, depart, arrive, leave, home };
    }
    if (!best) {
      raid.unanswered = !willing ? 'nobody' : nearest > MAX_RESPONSE_DAYS ? 'too far' : 'busy';
      return;
    }
    const sortie = this.schedule.addSortie(
      best.squadron,
      raid.id,
      `Answering the raid at ${PORTS[port].name}.`,
      [
        { from: best.from, to: port, depart: best.depart, drive: RESPONSE_DRIVE },
        { from: port, to: best.from, depart: best.leave, drive: RETURN_DRIVE },
      ],
      (legs) => legs[1].arrive,
    );
    // The schedule flies the same formula, so its times are the ones promised here.
    best.arrive = sortie.legs[0].arrive;
    best.home = sortie.legs[1].arrive;
    raid.response = best;
    const leaves = Math.max(jd + 0.1, best.arrive - WARNING_DAYS);
    if (leaves < lurk.until) {
      this.withdraw(lurk, leaves, `Slipping away before the ${best.squadron.force} arrives.`);
      raid.crewLeft = leaves;
    }
  }

  /** A hunt drove a crew off: it goes home now, whatever its timetable said. */
  private scatter(crewId: string, jd: number) {
    const crew = CREWS.find((c) => c.id === crewId);
    if (!crew) return;
    const lurk = this.lurks(jd - 400, jd).find((l) => l.crew === crew && l.from <= jd && jd < l.until);
    if (lurk) this.withdraw(lurk, jd, 'Running for home after a fight.');
  }

  private withdraw(lurk: Lurk, jd: number, purpose: string) {
    const earlier = this.withdrawn.get(lurk.key);
    if (earlier !== undefined && earlier <= jd) return;
    if (earlier !== undefined) this.schedule.dropSortie(lurk.crew, `leave:${lurk.key}`);
    this.withdrawn.set(lurk.key, jd);
    const home = this.schedule.run(lurk.crew, lurk.cycle, lurk.index);
    this.schedule.addSortie(
      lurk.crew,
      `leave:${lurk.key}`,
      purpose,
      [{ from: lurk.port, to: lurk.crew.base, depart: jd, drive: lurk.crew.itinerary!.drive }],
      () => home.arrive,
    );
  }
}
