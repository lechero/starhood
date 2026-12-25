// The contract desk: takes and settles a captain's jobs against what the
// ship actually did. It watches the career between steps of the exchange
// (when the ship leaves a port, where it arrives, how long it stayed) and
// pays, fails or extends each job from those facts and from the raids.
import * as v from 'valibot';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { aboard } from './aboard';
import { type Career, addLog, adjustStanding } from './career';
import type { Class } from '../flight/registry';
import {
  type Intel,
  ESCORT_WAIT_DAYS,
  isStrike,
  INTEL_DAYS,
  type Job,
  type JobOutcome,
  type Offer,
  PARTNER_RATE,
  REPAIRS,
  RUNNER_RATE,
  type ContractBook,
  TURNAROUND_DAYS,
  board,
  cannotSend,
  cannotTake,
  emptyBook,
  type FleetShip,
  fleetBoard,
  legOf,
  raidEffects,
  title,
  trimBook,
} from './contracts';
import { type Choice, CHOICES, OutcomeSchema, escapeOdds, fightOdds, tollFor } from './encounters';
import { FACTIONS, FACTION_IDS, type FactionId, relation, standingTier } from './factions';
import { ForceSchedule, SQUADRON_BY_ID, STANDOFF_KM, type Squadron, inSentence, opening } from './forces';
import { IncidentLog } from './incidents';
import { type Deed, FRONTS, type FrontId, type Side, WarLog, campaign, campaignAt, enemyOf } from './claims-war';
import { type SecurityLevel, SecurityMap } from './security';
import {
  ENLIST_RAIDERS,
  ENLIST_RIVAL,
  NAVY,
  RANKS,
  RANK_RATE,
  RESIGN_COST,
  RETAINER_DAYS,
  cannotEnlist,
  cannotResign,
  commissionStrength,
  isNavy,
  rankOf,
} from './service';
import { PORTS, type PortId } from './ports';
import { random } from './random';
import {
  GUARD_EYES,
  PATROL_EYES,
  RaidLog,
  type RaidOutcome,
  guardStrength,
  squadronStrength,
  strengthOf,
  strikeOdds,
} from './raids';
import type { Loadout } from '../fitting/hardpoints';
import { captainStrength, repairsFor } from './refits';
import { buyPart, sellPart, settleWork, startWork, stopWork } from './yard';
import { type Encounter, type EncounterAt, LENT_HULL, LENT_NAME, type Outcome, type Settle, lendShip } from './bridge';

/**
 * Contract work, the yard work that fits a ship for it, and the captain's
 * service: `id` is the offer, the job, the part, the navy to enlist in, or
 * the choice to make when trouble comes.
 */
export type ContractCommand = {
  kind: 'contract';
  action: 'accept' | 'abandon' | 'hunt' | 'buy' | 'sell' | 'refit' | 'stop' | 'enlist' | 'resign' | 'choose';
  id: string;
  /** Refit: the whole loadout she is to have. */
  to?: Loadout;
  /** Accept for one of the fleet's ships rather than the captain's. */
  ship?: string;
};

/** Standing a finished job earns with its client. */
const GAIN = {
  courier: 2,
  escort: 4,
  patrol: 4,
  bounty: 6,
  charter: 8,
  runner: 4,
  orders: 5,
  smuggle: 6,
  ride: 4,
  front: 5,
  supply: 3,
  assault: 7,
  consign: 1,
  hire: 3,
} as const;
/**
 * How far the captain's war work pushes a front: a day holding it, a supply
 * run, a won strike. A stronger ship pushes harder; a courier at a front is
 * worth about one of the companies' own offensives over a stint.
 */
export const FRONT_PUSH = 0.8;
export const SUPPLY_PUSH = 4;
export const ASSAULT_PUSH = 10;
export const pushFor = (strength: number) => 1 + strength / 4;
/** A claim station's own guns, on top of the ships at the port. */
export const STATION_GUNS = 2;
/** An enemy picket at the port stops a supply run this often. */
export const INTERCEPT_ODDS = 0.5;
/** What a side pays its captains when it wins a campaign, and the standing it gives. */
export const VICTORY_PAY = 2_500;
export const VICTORY_STANDING = 6;
/** A picket stops a blockade runner this often. */
export const STOP_ODDS = 0.6;
/** How often customs looks in a hold, by the port's security. */
export const INSPECT_ODDS: Record<SecurityLevel, number> = { high: 0.5, medium: 0.3, low: 0.12, none: 0 };
/** A fine for hot cargo found, as a share of what the run paid; a bribe, where one works. */
export const FINE_SHARE = 0.4;
export const BRIBE_SHARE = 0.3;
/** The Freehold's own guns, on top of the crews at home. */
export const FREEHOLD_GUNS = 2;
/** The task group each navy sends against Pallas. */
const STRIKE_GROUP: Record<'earth-accord' | 'mars-commonwealth', string> = {
  'earth-accord': 'en-reserve',
  'mars-commonwealth': 'mn-belt',
};
/** Standing lost for letting a client down, and for walking away. */
const LETDOWN = 3;
const WALKOUT = 4;

/** Where the captain's ship is: docked, or on a trip between two dates. */
export interface Where {
  docked: PortId | null;
  trip: { from: PortId; to: PortId; drive: number; left: number; arrival: number } | null;
}

export function whereIs(career: Career, index = 0): Where {
  // A commissioned captain sails the lent ship, so her trips are theirs.
  const loan = index === 0 ? career.loan : undefined;
  if (loan) {
    const t = loan.trip;
    return {
      docked: loan.dockedAt,
      trip: t
        ? { from: t.from, to: t.to, drive: t.drive, left: loan.epoch + t.at / DAY, arrival: loan.epoch + t.arrival / DAY }
        : null,
    };
  }
  const trade = career.trade;
  // Otherwise the captain flies the first ship of the fleet; the others run their own routes.
  const trip = trade?.fleet[index]?.trip;
  return {
    docked: career.ships[index].dockedAt,
    trip: trip
      ? {
          from: trip.from,
          to: trip.to,
          drive: trip.drive,
          left: trade.epoch + trip.at / DAY,
          arrival: trade.epoch + trip.arrival / DAY,
        }
      : null,
  };
}

/** The fleet's ships after the captain's, as the jobs desk sees them. */
export function fleetShips(career: Career): FleetShip[] {
  const trade = career.trade;
  return career.ships.slice(1).map((ship, k) => {
    const service = trade?.fleet[k + 1]?.service;
    return {
      id: ship.id,
      name: ship.name,
      hull: ship.class,
      dockedAt: ship.dockedAt,
      route: service
        ? {
            stops: service.stops.map((stop) => stop.port),
            index: service.index,
            drive: service.drive,
            paused: service.paused,
            leaves: trade!.epoch + service.next / DAY,
          }
        : null,
    };
  });
}

/** Where each of the fleet's ships is bound, by id. */
const fleetTrips = (career: Career) =>
  new Map(career.ships.slice(1).map((ship, k) => [ship.id, whereIs(career, k + 1).trip] as const));

export interface ConvoyStrike {
  /** `paid`: the crew took a toll and let the convoy pass. */
  outcome: RaidOutcome | 'clear' | 'paid';
  crew: Squadron | null;
  /** The captain broke away when the crew struck. */
  ran?: boolean;
}

/** What the captain does when trouble comes: fight unless they chose otherwise. */
export const choiceOf = (career: Career): Choice => career.choice ?? 'fight';

/** Pickets and customs cutters hail a ship this far out, well inside a port's 3-million-km pulse range. */
export const HAIL_KM = 1_000_000;

/**
 * The seed of the trouble a job can meet at its next arrival, or null: the
 * id an `Encounter` and its `Outcome` carry, and what the odds roll on.
 */
export function seedOf(job: Job): string | null {
  const { offer } = job;
  if (offer.kind === 'escort') return `convoy:${offer.id}`;
  if (offer.kind === 'charter') return `convoy:${offer.id}:${job.leg ?? 0}`;
  if (offer.kind === 'runner') return `runner:${offer.id}`;
  if (offer.kind === 'smuggle') return `customs:${offer.id}`;
  if (offer.kind === 'supply') return `supply:${offer.id}`;
  return null;
}

/** Whether a convoy job sails on this trip: from its port, to where it is bound, at its drive, in time. */
function sailsWith(job: Job, trip: NonNullable<Where['trip']>) {
  const { offer } = job;
  if (offer.kind === 'charter') {
    const leg = legOf(job);
    const due = (job.leg ?? 0) === 0 ? offer.deadline : job.due!;
    return trip.from === leg.from && trip.to === leg.to && trip.drive === offer.drive && trip.left <= due;
  }
  return trip.from === offer.port && trip.to === offer.to && trip.drive === offer.drive && trip.left <= offer.deadline;
}

const forceOf = (s: Squadron) => ({ name: s.name, faction: s.faction, hulls: s.ships.map((ship) => ship.hull) });

/**
 * What the Jobs panel says of a crew off a port at `jd`: the captain's chance
 * to win, or null when the crew would rather not fight. With a convoy it is
 * the strike on her, and without one the captain's hunt. The desk rolls on the
 * same sum.
 */
export function crewOdds(
  career: Career,
  raids: RaidLog,
  port: PortId,
  crew: Squadron,
  jd: number,
  convoy: Class | null,
) {
  const guards = guardStrength(raids.guardsAt(port, jd)) * PATROL_EYES;
  const ours = captainStrength(career) + guards + (convoy ? strengthOf(convoy) : 0);
  const theirs = squadronStrength(crew);
  return (convoy ? theirs < ours : ours > theirs) ? null : fightOdds(ours, theirs);
}

/** What a flown outcome says the captain did. */
const didOf = (o: Outcome): Choice => (o.result === 'paid' ? 'pay' : o.ran ? 'run' : 'fight');

export interface Settled {
  career: Career;
  /** What happened to the captain's jobs, for the page to say. */
  notes: string[];
}

export class ContractDesk {
  readonly raids: RaidLog;
  readonly incidents = new IncidentLog();
  readonly war: WarLog;
  private readonly security: SecurityMap;
  private last: Where;
  private lastJd: number;
  private fleetLast: Map<string, Where['trip']>;
  /** Fights the captain flew on /ship, by encounter, for this settle; and those it used. */
  private flown = new Map<string, Outcome>();
  private used = new Set<string>();

  constructor(career: Career, schedule = new ForceSchedule()) {
    this.raids = new RaidLog(schedule, raidEffects(career.contracts, career.relations));
    this.war = new WarLog(career.contracts?.war?.deeds, schedule);
    this.security = new SecurityMap(undefined, schedule);
    this.last = whereIs(career);
    this.lastJd = career.clock.jd;
    // /ship can set the lent ship on a course while this page is closed. Look
    // from her berth, so the first settle sees her leave and the jobs that
    // sail with her start; a departure already settled changes nothing.
    const away = career.loan ? this.last.trip : null;
    if (away) {
      this.last = { docked: away.from, trip: null };
      this.lastJd = Math.min(this.lastJd, away.left);
    }
    this.fleetLast = fleetTrips(career);
  }

  intel(jd: number): Intel {
    return {
      reported: this.raids.reported(jd, INTEL_DAYS),
      incidents: this.incidents.recent(jd, INTEL_DAYS),
      blockades: this.incidents.blockades(jd),
    };
  }

  board(port: PortId, jd: number) {
    return board(port, jd, this.intel(jd));
  }

  /** Bring the raids in line with what the career's book says the captain did. */
  sync(career: Career) {
    const effects = raidEffects(career.contracts, career.relations);
    if (!this.raids.sameEffects(effects)) this.raids.reset(effects);
    const deeds = career.contracts?.war?.deeds;
    if (!this.war.sameDeeds(deeds)) this.war.reset(deeds);
  }

  /**
   * Whether raiders strike a convoy the captain brings into port at `jd`, and
   * how it goes: an escort's convoy, or a charter's current leg. `own` is what
   * the captain's ship brings to the fight.
   */
  convoyStrike(job: Job, jd: number, own = strengthOf('Courier'), choice: Choice = 'fight'): ConvoyStrike {
    const { offer } = job;
    const hull = offer.kind === 'charter' ? legOf(job).leadHull : (offer.leadHull ?? 'Hauler');
    const port = offer.kind === 'charter' ? legOf(job).to : offer.to;
    return this.strike(port, hull, seedOf(job)!, jd, own, choice);
  }

  /**
   * The strongest crew lying off a port for a convoy braking in at `jd`, and
   * whether it would rather let the convoy pass: the guards, the convoy and
   * the escort (`own`) together are too much for it.
   */
  private raidAt(port: PortId, hull: Class, jd: number, own: number) {
    const crews = this.raids.lurkers(port, jd);
    if (!crews.length) return null;
    const crew = crews.reduce((a, b) => (squadronStrength(b) > squadronStrength(a) ? b : a));
    const guards = this.raids.guardsAt(port, jd);
    const defence = guardStrength(guards) * PATROL_EYES + own + strengthOf(hull);
    return { crew, guards, defence, deterred: squadronStrength(crew) < defence };
  }

  /**
   * Raiders off the port strike the convoy as it brakes in, unless it is too
   * strong to bother. Then the captain's choice: fight it out, pay the toll,
   * or break away and leave the convoy and the port's guards to it. A fight
   * flown on /ship stands in for the roll.
   */
  private strike(port: PortId, hull: Class, seed: string, jd: number, own: number, choice: Choice): ConvoyStrike {
    const raid = this.raidAt(port, hull, jd, own);
    if (!raid) return { outcome: 'clear', crew: null };
    const { crew, defence } = raid;
    if (raid.deterred) return { outcome: 'deterred', crew };
    const attack = squadronStrength(crew);
    const guards = guardStrength(raid.guards);
    const flown = this.take(seed);
    if (flown) return flown.ran ? { outcome: flown.result, crew, ran: true } : { outcome: flown.result, crew };
    if (choice === 'pay') return { outcome: 'paid', crew };
    const roll = random(seed)();
    if (choice === 'run') {
      const alone = guards * GUARD_EYES + strengthOf(hull);
      return { outcome: roll < strikeOdds(attack, alone) ? 'taken' : 'repelled', crew, ran: true };
    }
    return { outcome: roll < strikeOdds(attack, defence) ? 'taken' : 'repelled', crew };
  }

  /** Port security at a moment, for customs. */
  private securityAt(port: PortId, jd: number, career: Career) {
    return this.security.at(jd, career.relations).find((x) => x.port === port)!.level;
  }

  // The first roll of each run decides whether there is trouble at all. The
  // fight goes on from the same dice, so these hand them back.

  /** Whether a blockade's picket hails a runner braking in at `jd`. */
  private hail(offer: Offer, jd: number) {
    const b = this.incidents.holding(offer.incident, jd);
    const roll = random(`runner:${offer.id}`);
    return { b, roll, hails: !!b && roll() < STOP_ODDS };
  }

  /** Whether customs looks in the hold of hot cargo landing at `jd`. */
  private inspect(offer: Offer, jd: number, career: Career) {
    const level = this.securityAt(offer.to, jd, career);
    const roll = random(`customs:${offer.id}`);
    return { level, roll, looks: roll() < INSPECT_ODDS[level] };
  }

  /** Whether the enemy's picket in the field comes out to stop supplies landing at `jd`. */
  private intercept(offer: Offer, jd: number) {
    const pickets = this.sideAt(enemyOf(offer.client as Side), offer.to, jd);
    const roll = random(`supply:${offer.id}`);
    return { pickets, roll, out: pickets.length > 0 && roll() < INTERCEPT_ODDS };
  }

  // ── S3 · Fights you fly ─────────────────────────────────────────────────

  /**
   * The trouble waiting for the lent ship's arrival, if any: what /ship flies
   * when the captain is watching. It is the event the desk would roll, worked
   * out the same way from the same seed, so a flown fight and a rolled one
   * cannot disagree about whether there was one. Null without a loan, while
   * she is berthed, once she is in, or when nothing waits.
   */
  encounterAt(career: Career, jd: number): Encounter | null {
    const trip = career.loan ? whereIs(career).trip : null;
    if (!trip || trip.arrival <= jd) return null;
    this.sync(career);
    for (const job of career.contracts?.jobs ?? []) {
      const met = job.ship ? null : this.meet(career, job, trip);
      if (met) return met;
    }
    return null;
  }

  /**
   * Keep the outcome of a fight the captain flew on /ship. When she arrives,
   * the desk settles the job with it in place of its roll, so the result
   * reaches the log and the books by the path a rolled fight takes. A fight
   * is flown once: the first outcome stands.
   */
  record(career: Career, outcome: Outcome, jd = career.clock.jd): { career: Career; message: string } {
    if (!v.is(OutcomeSchema, outcome) || !outcome.flown) return { career, message: 'That outcome does not hold together.' };
    const waiting = this.encounterAt(career, jd);
    if (!waiting || waiting.id !== outcome.encounter) return { career, message: `That fight is not waiting for ${LENT_NAME}.` };
    const book = career.contracts ?? emptyBook();
    if (book.flown?.some((o) => o.encounter === outcome.encounter))
      return { career, message: `That fight is over. It settles when ${LENT_NAME} berths.` };
    const flown = [...(book.flown ?? []), outcome];
    const message = `Fought off ${PORTS[waiting.port].name}. It settles when ${LENT_NAME} berths there.`;
    return { career: { ...career, contracts: { ...book, flown } }, message };
  }

  /** What waits for one job as the captain brakes in at the end of `trip`, before anyone fires. */
  private meet(career: Career, job: Job, trip: NonNullable<Where['trip']>): Encounter | null {
    const { offer } = job;
    const id = seedOf(job);
    const port = trip.to;
    const jd = trip.arrival;
    if (!id) return null;
    const wing = this.wing(career);
    const at = (kind: Encounter['kind'], enemy: Encounter['enemy'], allies: Encounter['allies'], standoffKm: number, pay: number, toll: number) =>
      ({ id, kind, port, jd, enemy, allies, standoffKm, stakes: { pay, toll } }) satisfies Encounter;
    if (offer.kind === 'escort' || offer.kind === 'charter') {
      const leg = offer.kind === 'charter' ? legOf(job) : null;
      if ((leg?.to ?? offer.to) !== port || (job.started === null && !sailsWith(job, trip))) return null;
      const hull = leg ? leg.leadHull : (offer.leadHull ?? 'Hauler');
      const raid = this.raidAt(port, hull, jd, captainStrength(career));
      if (!raid || raid.deterred) return null;
      const pay = leg ? leg.pay : offer.pay;
      const convoy = { name: leg ? leg.lead : offer.lead, faction: offer.client, hulls: [hull] };
      return at('raid', forceOf(raid.crew), [convoy, ...raid.guards.map(forceOf), ...wing], STANDOFF_KM, pay, tollFor(pay));
    }
    if (offer.to !== port || jd > offer.deadline) return null;
    if (offer.kind === 'runner') {
      const { b, hails } = this.hail(offer, jd);
      if (!b || !hails) return null;
      const picket = b.squadron ? forceOf(b.squadron) : { name: 'the picket', faction: b.by, hulls: ['Frigate' as Class] };
      return at('blockade', picket, wing, HAIL_KM, offer.pay, 0);
    }
    if (offer.kind === 'smuggle') {
      const { level, looks } = this.inspect(offer, jd, career);
      if (!looks) return null;
      const owner = PORTS[port].owner ?? 'independents';
      const guards = this.raids.guardsAt(port, jd).flatMap((s) => s.ships.map((ship) => ship.hull));
      const bribe = level === 'low' || level === 'medium' ? Math.round((offer.pay * BRIBE_SHARE) / 50) * 50 : 0;
      return at('customs', { name: `${PORTS[port].name} customs`, faction: owner, hulls: ['Cutter', ...guards] }, wing, HAIL_KM, offer.pay, bribe);
    }
    if (offer.kind === 'supply') {
      if (campaignAt(jd)?.index !== offer.campaign) return null;
      const { pickets, out } = this.intercept(offer, jd);
      if (!out) return null;
      const enemy = { ...forceOf(pickets[0]), hulls: pickets.flatMap((s) => s.ships.map((ship) => ship.hull)) };
      return at('picket', enemy, wing, HAIL_KM, offer.pay, 0);
    }
    return null;
  }

  /** A Commander's frigate flies with the captain. */
  private wing(career: Career): Encounter['allies'] {
    const c = career.commission;
    if (!c || !commissionStrength(career)) return [];
    return [{ name: NAVY[c.navy].frigate, faction: c.navy, hulls: ['Frigate'] }];
  }

  /** The navy's monthly retainer, for every month served since it was last paid. */
  private retainer(career: Career, notes: string[]): Career {
    const c = career.commission;
    if (!c) return career;
    const months = Math.floor((career.clock.jd - c.paidTo) / RETAINER_DAYS);
    if (months < 1) return career;
    const pay = RANKS[rankOf(c)].pay * months;
    const paidTo = c.paidTo + months * RETAINER_DAYS;
    const line = `${NAVY[c.navy].force} retainer, ${months > 1 ? `${months} months` : 'a month'}: +${pay.toLocaleString('en-US')} cr.`;
    notes.push(line);
    return addLog({ ...career, credits: career.credits + pay, commission: { ...c, paidTo } }, paidTo, line);
  }

  /** Settle every job against what happened since the last look. */
  settle(from: Career): Settled {
    // The yard first: a fight later in this step counts the parts that are on her by then.
    const career = settleWork(from);
    this.sync(career);
    this.flown = new Map((career.contracts?.flown ?? []).map((o) => [o.encounter, o]));
    this.used.clear();
    const jd = career.clock.jd;
    const now = whereIs(career);
    const before = this.last;
    const since = this.lastJd;
    this.last = now;
    this.lastJd = jd;
    const arrived =
      before.trip && (!now.trip || now.trip.left !== before.trip.left) && before.trip.arrival <= jd + 1e-9
        ? { port: before.trip.to, jd: before.trip.arrival }
        : null;
    const departed = now.trip && (!before.trip || before.trip.left !== now.trip.left) ? now.trip : null;
    // The fleet's ships, likewise: where each one arrived since the last look.
    const fleetBefore = this.fleetLast;
    const fleetNow = fleetTrips(career);
    this.fleetLast = fleetNow;
    const landed = (id: string) => {
      const b = fleetBefore.get(id);
      const n = fleetNow.get(id);
      return b && (!n || n.left !== b.left) && b.arrival <= jd + 1e-9 ? { port: b.to, jd: b.arrival } : null;
    };
    const notes: string[] = [];
    let next = this.warPay(this.retainer(career, notes), notes);
    const book = career.contracts;
    if (!book?.jobs.length) return { career: next, notes };

    const keep: Job[] = [];
    const choice = choiceOf(career);
    /** Raiders paid off: they take a toll, think a little better of you, and the client a little worse. */
    const toll = (pay: number, crew: string, lead: string, client: FactionId) => {
      const cost = tollFor(pay);
      next = adjustStanding(adjustStanding(next, 'raiders', 2), client, -1);
      return { cost, line: `You paid ${inSentence(crew)} ${cost.toLocaleString('en-US')} cr to let the ${lead} pass.` };
    };
    for (const job of book.jobs) {
      const offer = job.offer;
      const done = (outcome: JobOutcome, credits: number, note: string, at = jd) => {
        next = this.close(next, job, outcome, credits, note, at);
        notes.push(note);
      };
      if (job.ship) {
        // The fleet's work: the ship flies it on its own.
        const ship = career.ships.find((s, i) => i > 0 && s.id === job.ship);
        const at = PORTS[offer.kind === 'hire' ? offer.port : offer.to].name;
        if (!ship) done('abandoned', 0, `${title(offer)}: the ship is no longer in your fleet.`);
        else if (offer.kind === 'consign') {
          const a = landed(ship.id);
          const there = a?.port === offer.to ? a.jd : ship.dockedAt === offer.to ? jd : null;
          if (there !== null && there <= offer.deadline) done('completed', offer.pay, `${ship.name} delivered a consignment to ${at}.`, there);
          else if (there !== null) done('failed', 0, `${ship.name} reached ${at} too late with the consignment.`, there);
          else if (jd > offer.deadline) done('failed', 0, `${ship.name} never brought the consignment to ${at} in time.`, offer.deadline);
          else keep.push(job);
        } else {
          const end = job.started! + offer.days;
          if (ship.dockedAt !== offer.port) {
            const left = fleetNow.get(ship.id)?.left ?? jd;
            done('abandoned', 0, `${ship.name} left ${at} before the charter for ${clientName(offer.client)} was up.`, Math.min(left, jd));
          } else if (jd >= end)
            done('completed', offer.pay, `${ship.name} finished ${offer.days} days on charter to ${clientName(offer.client)} at ${at}.`, end);
          else keep.push(job);
        }
        continue;
      }
      switch (offer.kind) {
        case 'courier': {
          if (arrived?.port === offer.to) {
            if (arrived.jd <= offer.deadline)
              done('completed', offer.pay, `Delivered the parcel to ${PORTS[offer.to].name}.`, arrived.jd);
            else done('failed', 0, `The parcel reached ${PORTS[offer.to].name} too late.`, arrived.jd);
          } else if (jd > offer.deadline) done('failed', 0, `The parcel for ${PORTS[offer.to].name} missed its deadline.`, offer.deadline);
          else keep.push(job);
          break;
        }
        case 'escort': {
          if (job.started === null) {
            if (departed && departed.left > offer.deadline) {
              done('failed', 0, `The ${offer.lead} sailed without you.`, offer.deadline);
            } else if (departed) {
              if (sailsWith(job, departed)) {
                keep.push({ ...job, started: departed.left });
                next = addLog(next, departed.left, `Left ${PORTS[offer.port].name} in formation with the ${offer.lead}.`);
              } else done('failed', 0, `You left ${PORTS[offer.port].name} without the ${offer.lead}.`, departed.left);
            } else if (jd > offer.deadline) done('failed', 0, `The ${offer.lead} sailed without you.`, offer.deadline);
            else keep.push(job);
          } else if (arrived?.port === offer.to) {
            const strike = this.convoyStrike(job, arrived.jd, captainStrength(next), choice);
            const crew = strike.crew?.name;
            const into = PORTS[offer.to].name;
            if (strike.outcome === 'paid') {
              const t = toll(offer.pay, crew!, offer.lead, offer.client);
              done('completed', offer.pay - t.cost, `${crew} came at the ${offer.lead} off ${into}. ${t.line}`, arrived.jd);
            } else if (strike.outcome === 'taken' && strike.ran)
              done('failed', 0, `${crew} struck the ${offer.lead} off ${into}. You broke away, and they took her cargo.`, arrived.jd);
            else if (strike.outcome === 'taken')
              done('failed', -repairsFor(next, REPAIRS), `${crew} struck as the ${offer.lead} braked into ${into} and took her cargo.`, arrived.jd);
            else if (strike.outcome === 'repelled' && strike.ran)
              done('completed', offer.pay, `${crew} struck the ${offer.lead} off ${into}. You broke away; her guns and the port's guards drove them off.`, arrived.jd);
            else if (strike.outcome === 'repelled')
              done('completed', offer.pay + offer.bonus, `${crew} struck the ${offer.lead} off ${into}. You beat them off.`, arrived.jd);
            else
              done(
                'completed',
                offer.pay,
                strike.outcome === 'deterred'
                  ? `Brought the ${offer.lead} into ${into}. ${crew} watched and let her pass.`
                  : `Brought the ${offer.lead} safely into ${into}.`,
                arrived.jd,
              );
          } else keep.push(job);
          break;
        }
        case 'orders':
          if (isStrike(offer)) {
            if (arrived?.port === offer.to && arrived.jd <= offer.deadline) {
              const r = this.strikePallas(next, offer, arrived.jd);
              next = r.career;
              done(r.won ? 'completed' : 'failed', r.won ? offer.pay : -repairsFor(next, REPAIRS), r.note, arrived.jd);
            } else if (jd > offer.deadline || arrived?.port === offer.to)
              done('failed', 0, 'Missed the strike on Pallas Freehold.', Math.min(jd, offer.deadline));
            else keep.push(job);
            break;
          }
        // Picket and stand-by orders are a patrol under the navy's flag.
        // falls through
        case 'patrol': {
          if (job.started === null) {
            const there = arrived?.port === offer.to ? arrived.jd : null;
            if (there !== null && there <= offer.deadline) {
              keep.push({ ...job, started: there });
              next = this.onDuty(next, offer.to, there, there + offer.days);
              next = addLog(next, there, `On station at ${PORTS[offer.to].name} for ${offer.days} days.`);
            } else if (jd > offer.deadline || there !== null)
              done('failed', 0, `Never reached station at ${PORTS[offer.to].name} in time.`, Math.min(jd, offer.deadline));
            else keep.push(job);
          } else {
            const end = job.started + offer.days;
            if (departed && departed.left < end) {
              next = this.offDuty(next, offer.to, job.started, departed.left);
              done('abandoned', 0, `Left the patrol at ${PORTS[offer.to].name} early.`, departed.left);
            } else if (jd >= end) {
              const repelled = this.watched(offer.to, job.started, end).filter((r) => r.outcome === 'repelled').length;
              const pay = offer.pay + repelled * offer.bonus;
              done(
                'completed',
                pay,
                `Finished ${offer.days} days ${offer.kind === 'orders' ? 'under orders' : 'on patrol'} at ${PORTS[offer.to].name}` +
                  (repelled ? `, with ${repelled} raid${repelled > 1 ? 's' : ''} beaten off.` : '.'),
                end,
              );
            } else keep.push(job);
          }
          break;
        }
        case 'charter': {
          const k = job.leg ?? 0;
          const leg = legOf(job);
          const due = k === 0 ? offer.deadline : job.due!;
          const of = `${k + 1} of ${offer.legs!.length}`;
          if (job.started === null) {
            if (departed && departed.left > due) done('failed', 0, `The ${leg.lead} sailed without you. The charter is over.`, due);
            else if (departed) {
              if (sailsWith(job, departed)) {
                keep.push({ ...job, started: departed.left });
                next = addLog(next, departed.left, `Charter leg ${of}: left ${PORTS[leg.from].name} in formation with the ${leg.lead}.`);
              } else done('failed', 0, `You left ${PORTS[leg.from].name} without the ${leg.lead}. The charter is over.`, departed.left);
            } else if (jd > due) done('failed', 0, `The ${leg.lead} sailed without you. The charter is over.`, due);
            else keep.push(job);
          } else if (arrived?.port === leg.to) {
            const strike = this.convoyStrike(job, arrived.jd, captainStrength(next), choice);
            const crew = strike.crew?.name;
            const into = PORTS[leg.to].name;
            if (strike.outcome === 'taken') {
              done(
                'failed',
                strike.ran ? 0 : -repairsFor(next, REPAIRS),
                strike.ran
                  ? `${crew} struck the ${leg.lead} off ${into}. You broke away, and they took her cargo. The charter is over.`
                  : `${crew} struck as the ${leg.lead} braked into ${into} and took her cargo. The charter is over.`,
                arrived.jd,
              );
              break;
            }
            const beaten = strike.outcome === 'repelled' && !strike.ran;
            const paid = strike.outcome === 'paid' ? toll(leg.pay, crew!, leg.lead, offer.client) : null;
            const legPay = leg.pay + (beaten ? Math.round(leg.pay / 2) : 0) - (paid?.cost ?? 0);
            const how = paid
              ? `${crew} came at the ${leg.lead} off ${into}. ${paid.line}`
              : strike.ran
                ? `${crew} struck the ${leg.lead} off ${into}. You broke away; her guns and the port's guards drove them off.`
                : beaten
                  ? `${crew} struck the ${leg.lead} off ${into}. You beat them off.`
                  : `Brought the ${leg.lead} into ${into}.`;
            if (k + 1 === offer.legs!.length) {
              done('completed', legPay + offer.bonus, `${how} The ${FACTIONS[offer.client].name} charter is done.`, arrived.jd);
            } else {
              const nextLeg = offer.legs![k + 1];
              const by = arrived.jd + TURNAROUND_DAYS;
              next = { ...next, credits: next.credits + legPay };
              const line = `Charter leg ${of}: ${how} +${legPay.toLocaleString('en-US')} cr. The ${nextLeg.lead} leaves for ${PORTS[nextLeg.to].name} within ${TURNAROUND_DAYS} days.`;
              next = addLog(next, arrived.jd, line);
              notes.push(line);
              keep.push({ ...job, leg: k + 1, started: null, due: by, earned: (job.earned ?? 0) + legPay });
            }
          } else keep.push(job);
          break;
        }
        case 'runner': {
          if (arrived?.port === offer.to) {
            if (arrived.jd > offer.deadline) done('failed', 0, `The cargo reached ${PORTS[offer.to].name} too late.`, arrived.jd);
            else {
              const r = this.runBlockade(next, offer, arrived.jd, choice);
              next = r.career;
              done(r.outcome, r.credits, r.note, arrived.jd);
            }
          } else if (jd > offer.deadline) done('failed', 0, `The cargo for ${PORTS[offer.to].name} missed its deadline.`, offer.deadline);
          else keep.push(job);
          break;
        }
        case 'smuggle': {
          if (arrived?.port === offer.to) {
            if (arrived.jd > offer.deadline) done('failed', 0, `The hot cargo reached ${PORTS[offer.to].name} too late. Pallas is not pleased.`, arrived.jd);
            else {
              const r = this.landHotCargo(next, offer, arrived.jd, choice);
              next = r.career;
              done(r.outcome, r.credits, r.note, arrived.jd);
            }
          } else if (jd > offer.deadline) done('failed', 0, `The hot cargo for ${PORTS[offer.to].name} missed its deadline.`, offer.deadline);
          else keep.push(job);
          break;
        }
        case 'ride': {
          const crew = SQUADRON_BY_ID.get(offer.crew)!;
          if (job.started === null) {
            const there = arrived?.port === offer.to ? arrived.jd : null;
            if (there !== null && there <= offer.deadline && this.raids.lurkers(offer.to, there).includes(crew)) {
              keep.push({ ...job, started: there });
              next = this.onRide(next, offer.crew, offer.to, there, there + offer.days);
              next = addLog(next, there, `Fell in with ${inSentence(crew.name)} off ${PORTS[offer.to].name}, running dark.`);
            } else if (there !== null) done('failed', 0, `No sign of ${inSentence(crew.name)} off ${PORTS[offer.to].name}.`, there);
            else if (jd > offer.deadline) done('failed', 0, `Never joined ${inSentence(crew.name)} off ${PORTS[offer.to].name}.`, offer.deadline);
            else keep.push(job);
          } else {
            const end = job.started + offer.days;
            const gone = !this.raids.lurkers(offer.to, Math.min(jd, end)).includes(crew);
            if (departed && departed.left < end && !gone) {
              next = this.offRide(next, offer.crew, job.started, departed.left);
              done('abandoned', 0, `Left ${inSentence(crew.name)} early.`, departed.left);
            } else if (jd >= end || gone) {
              const until = Math.min(jd, end);
              if (gone) next = this.offRide(next, offer.crew, job.started, until);
              const taken = this.rode(offer.to, job.started, until).filter((r) => r.outcome === 'taken');
              for (const r of taken) {
                next = adjustStanding(next, r.victim.faction, -3);
                const owner = PORTS[r.port].owner;
                if (owner && owner !== r.victim.faction) next = adjustStanding(next, owner, -2);
              }
              next = adjustStanding(next, 'raiders', 3 * taken.length);
              done(
                'completed',
                offer.pay + taken.length * offer.bonus,
                `Rode with ${inSentence(crew.name)} off ${PORTS[offer.to].name}` +
                  (gone && until < end ? ' until they ran for home' : ` for ${offer.days} days`) +
                  (taken.length ? `: ${taken.length} ship${taken.length > 1 ? 's' : ''} taken.` : ', and took nothing.'),
                until,
              );
            } else keep.push(job);
          }
          break;
        }
        case 'front': {
          const front = offer.front!;
          const into = PORTS[offer.to].name;
          const close = campaign(offer.campaign!).close;
          if (job.started === null) {
            const there = arrived?.port === offer.to ? arrived.jd : null;
            if (there !== null && there >= close) done('withdrawn', 0, `The campaign was over before you reached ${into}.`, close);
            else if (there !== null && there <= offer.deadline) {
              keep.push({ ...job, started: there });
              next = this.onDuty(next, offer.to, there, Math.min(close, there + offer.days));
              next = addLog(next, there, `Holding ${FRONTS[front].name} off ${into} for ${clientName(offer.client)}.`);
            } else if (jd > offer.deadline || there !== null)
              done('failed', 0, `Never reached ${FRONTS[front].name} in time.`, Math.min(jd, offer.deadline));
            else keep.push(job);
          } else {
            const end = Math.min(close, job.started + offer.days);
            if (departed && departed.left < end) {
              next = this.offDuty(next, offer.to, job.started, departed.left);
              done('abandoned', 0, `Left ${FRONTS[front].name} before your stint was up.`, departed.left);
            } else if (jd >= end) {
              const days = end - job.started;
              next = this.deed(next, offer.client as Side, front, end, days * FRONT_PUSH * pushFor(captainStrength(next)));
              const pay = Math.round((offer.pay * days) / offer.days / 50) * 50;
              const short = end < job.started + offer.days ? ' The campaign ended before your stint did.' : '';
              done('completed', pay, `Held ${FRONTS[front].name} for ${clientName(offer.client)}, ${Math.round(days)} days.${short}`, end);
            } else keep.push(job);
          }
          break;
        }
        case 'supply': {
          if (arrived?.port === offer.to) {
            const into = PORTS[offer.to].name;
            if (!campaignAt(arrived.jd) || campaignAt(arrived.jd)!.index !== offer.campaign)
              done('withdrawn', 0, `The campaign was over before the supplies reached ${into}.`, arrived.jd);
            else if (arrived.jd > offer.deadline) done('failed', 0, `The supplies reached ${into} too late.`, arrived.jd);
            else {
              const r = this.runSupplies(next, offer, arrived.jd, choice);
              next = r.career;
              done(r.outcome, r.credits, r.note, arrived.jd);
            }
          } else if (jd > offer.deadline) done('failed', 0, `The supplies for ${PORTS[offer.to].name} missed their deadline.`, offer.deadline);
          else keep.push(job);
          break;
        }
        case 'assault': {
          if (arrived?.port === offer.to) {
            if (!campaignAt(arrived.jd) || campaignAt(arrived.jd)!.index !== offer.campaign)
              done('withdrawn', 0, `The campaign was over before you reached ${PORTS[offer.to].name}.`, arrived.jd);
            else if (arrived.jd > offer.deadline) done('failed', 0, `Missed the strike in ${FRONTS[offer.front!].name}.`, arrived.jd);
            else {
              const r = this.assault(next, offer, arrived.jd);
              next = r.career;
              done(r.won ? 'completed' : 'failed', r.won ? offer.pay : -repairsFor(next, REPAIRS), r.note, arrived.jd);
            }
          } else if (jd > offer.deadline) done('failed', 0, `Missed the strike in ${FRONTS[offer.front!].name}.`, offer.deadline);
          else keep.push(job);
          break;
        }
        case 'bounty': {
          const crew = SQUADRON_BY_ID.get(offer.crew)!;
          if (jd > offer.deadline)
            done('withdrawn', 0, `The bounty on ${inSentence(crew.name)} was withdrawn.`, offer.deadline);
          else if (!this.raids.lurkers(offer.to, jd).includes(crew))
            done('withdrawn', 0, `${crew.name} went home before anyone found them. The bounty is withdrawn.`);
          else keep.push(job);
          break;
        }
      }
    }
    // Raids on the captain's watch go in the log as they happen, and count toward the bonus.
    this.sync({ ...next, contracts: { ...next.contracts!, jobs: keep } });
    for (const [i, job] of keep.entries()) {
      if (job.offer.kind === 'ride' && job.started !== null) {
        for (const r of this.rode(job.offer.to, job.started, jd)) {
          if (r.jd <= since) continue;
          const line =
            r.outcome === 'taken'
              ? `${r.crew.name} took the ${r.victim.name} off ${PORTS[r.port].name}, with you riding along.`
              : `${r.crew.name} struck the ${r.victim.name} off ${PORTS[r.port].name}, and the guards drove you all off.`;
          next = addLog(next, r.jd, line);
          notes.push(line);
        }
        continue;
      }
      if ((job.offer.kind !== 'patrol' && job.offer.kind !== 'orders' && job.offer.kind !== 'front') || job.started === null) continue;
      const watched = this.watched(job.offer.to, job.started, jd);
      for (const r of watched) {
        if (r.jd <= since) continue;
        const line =
          r.outcome === 'repelled'
            ? `${r.crew.name} struck off ${PORTS[r.port].name}. With you on watch, the guards drove them off.`
            : `${r.crew.name} took the ${r.victim.name} off ${PORTS[r.port].name}, patrol or no patrol.`;
        next = addLog(next, r.jd, line);
        notes.push(line);
      }
      keep[i] = { ...job, repelled: watched.filter((r) => r.outcome === 'repelled').length };
    }
    // A flown fight is spent once its arrival settles, or when its job closes some other way.
    const open = new Set(keep.map(seedOf));
    const flown = (next.contracts!.flown ?? []).filter((o) => !this.used.has(o.encounter) && open.has(o.encounter));
    next = { ...next, contracts: trimBook({ ...next.contracts!, jobs: keep, flown }) };
    this.sync(next);
    return { career: next, notes };
  }

  /** The fight flown on /ship for this encounter, if there was one; it is spent by this settle. */
  private take(seed: string) {
    const flown = this.flown.get(seed);
    if (flown) this.used.add(seed);
    return flown;
  }

  /** Raids at a port that the captain was on watch for. */
  private watched(port: PortId, from: number, until: number) {
    return this.raids
      .recent(until, until - from, port)
      .filter((r) => r.withPlayer && r.jd >= from && r.jd <= until)
      .reverse();
  }

  /** Raids at a port that the captain rode along on. */
  private rode(port: PortId, from: number, until: number) {
    return this.raids
      .recent(until, until - from, port)
      .filter((r) => r.withRider && r.jd >= from && r.jd <= until)
      .reverse();
  }

  private onRide(career: Career, crew: string, port: PortId, from: number, until: number): Career {
    const book = career.contracts ?? emptyBook();
    const strength = captainStrength(career);
    return { ...career, contracts: { ...book, rides: [...(book.rides ?? []), { crew, port, from, until, strength }] } };
  }

  private offRide(career: Career, crew: string, from: number, until: number): Career {
    const book: ContractBook = career.contracts!;
    const rides = (book.rides ?? []).map((r) => (r.crew === crew && r.from === from ? { ...r, until } : r));
    return { ...career, contracts: { ...book, rides } };
  }

  /**
   * A blockade run, as the captain brakes into the port. The picket may not
   * catch them at all; if it hails them, the choice decides it.
   */
  private runBlockade(career: Career, offer: Offer, jd: number, choice: Choice) {
    const into = PORTS[offer.to].name;
    const { b, roll, hails } = this.hail(offer, jd);
    let next = career;
    type R = { career: Career; outcome: JobOutcome; credits: number; note: string };
    if (!b) {
      const parcel = Math.round(offer.pay / RUNNER_RATE / 50) * 50;
      return { career, outcome: 'completed', credits: parcel, note: `The blockade of ${into} had lifted by the time you arrived: paid as a parcel.` } as R;
    }
    const picket = b.squadron?.name ?? 'the picket';
    if (!hails) {
      next = adjustStanding(next, b.by, -2);
      return { career: next, outcome: 'completed', credits: offer.pay, note: `Slipped past ${inSentence(picket)} into ${into}.` } as R;
    }
    const them = b.squadron ? squadronStrength(b.squadron) : strengthOf('Frigate');
    const hailed = `${opening(picket)} hailed you off ${into}.`;
    const flown = this.take(`runner:${offer.id}`);
    const wins = (odds: number) => (flown ? flown.result === 'repelled' : roll() < odds);
    choice = flown ? didOf(flown) : choice;
    if (choice === 'fight') {
      if (wins(fightOdds(captainStrength(career), them))) {
        next = adjustStanding(next, b.by, -12);
        return { career: next, outcome: 'completed', credits: offer.pay, note: `${hailed} You fought your way in.` } as R;
      }
      next = adjustStanding(next, b.by, -6);
      return { career: next, outcome: 'failed', credits: -repairsFor(career, REPAIRS), note: `${hailed} You fought, and they turned you back damaged.` } as R;
    }
    if (choice === 'run') {
      if (wins(escapeOdds(aboard(career).drive, them))) {
        next = adjustStanding(next, b.by, -4);
        return { career: next, outcome: 'completed', credits: offer.pay, note: `${hailed} You ran the gauntlet at full drive and made it in.` } as R;
      }
      next = adjustStanding(next, b.by, -2);
      return { career: next, outcome: 'failed', credits: 0, note: `${hailed} You ran, and they headed you off.` } as R;
    }
    return { career, outcome: 'failed', credits: 0, note: `${hailed} You gave way. The cargo stays aboard and the job is lost.` } as R;
  }

  /** Hot cargo into a lawful port: customs may look in the hold, and then the choice decides it. */
  private landHotCargo(career: Career, offer: Offer, jd: number, choice: Choice) {
    type R = { career: Career; outcome: JobOutcome; credits: number; note: string };
    const port = PORTS[offer.to];
    const owner = port.owner ?? 'independents';
    const { level, roll, looks } = this.inspect(offer, jd, career);
    let next = career;
    if (!looks) {
      next = adjustStanding(next, owner, -1);
      return { career: next, outcome: 'completed', credits: offer.pay, note: `Landed the hot cargo at ${port.name} without a look from customs.` } as R;
    }
    const fine = Math.round((offer.pay * FINE_SHARE) / 50) * 50;
    const them = guardStrength(this.raids.guardsAt(offer.to, jd)) + strengthOf('Cutter');
    const stopped = `Customs stopped you at ${port.name}.`;
    const flown = this.take(`customs:${offer.id}`);
    const wins = (odds: number) => (flown ? flown.result === 'repelled' : roll() < odds);
    choice = flown ? didOf(flown) : choice;
    if (choice === 'fight') {
      if (wins(fightOdds(captainStrength(career), them))) {
        next = adjustStanding(next, owner, -15);
        return { career: next, outcome: 'completed', credits: offer.pay, note: `${stopped} You shot your way clear and landed the cargo.` } as R;
      }
      next = adjustStanding(next, owner, -10);
      return { career: next, outcome: 'failed', credits: -repairsFor(career, REPAIRS) - fine, note: `${stopped} You fought and lost: cargo seized, and a fine.` } as R;
    }
    if (choice === 'run') {
      if (wins(escapeOdds(aboard(career).drive, them))) {
        next = adjustStanding(next, owner, -6);
        return { career: next, outcome: 'failed', credits: 0, note: `${stopped} You ran with the cargo still aboard. Pallas pays nothing for that.` } as R;
      }
      next = adjustStanding(next, owner, -10);
      return { career: next, outcome: 'failed', credits: -fine, note: `${stopped} You ran and were caught: cargo seized, and a fine.` } as R;
    }
    if (level === 'low' || level === 'medium') {
      const bribe = Math.round((offer.pay * BRIBE_SHARE) / 50) * 50;
      next = adjustStanding(next, owner, -2);
      return { career: next, outcome: 'completed', credits: offer.pay - bribe, note: `${stopped} ${bribe.toLocaleString('en-US')} cr made the officer look the other way.` } as R;
    }
    next = adjustStanding(next, owner, -8);
    return { career: next, outcome: 'failed', credits: -fine, note: `${stopped} Security here is too tight to bribe: cargo seized, and a fine.` } as R;
  }

  /** The navy's strike on Pallas, with the captain in the line. */
  private strikePallas(career: Career, offer: Offer, jd: number) {
    const navy = offer.client as keyof typeof STRIKE_GROUP;
    const group = SQUADRON_BY_ID.get(STRIKE_GROUP[navy])!;
    const home = this.raids.schedule.presence(jd).get('pallas-freehold')!.filter((s) => s.dark);
    const them = home.reduce((sum, s) => sum + squadronStrength(s), 0) + FREEHOLD_GUNS;
    const us = captainStrength(career) + squadronStrength(group);
    const won = random(`strike:${offer.id}`)() < fightOdds(us, them);
    let next = career;
    if (won) next = adjustStanding(next, 'raiders', -10);
    const crews = home.length ? `${home.length} crew${home.length > 1 ? 's' : ''} at their moorings` : 'the Freehold’s guns';
    return {
      career: next,
      won,
      note: won
        ? `Flew with ${inSentence(group.name)} against Pallas Freehold: ${crews} hit hard.`
        : `The strike on Pallas Freehold was beaten off by ${crews}.`,
    };
  }

  // ── The claims war ──────────────────────────────────────────────────────

  /** Ships of a side at a port by their timetables. */
  private sideAt(side: Side, port: PortId, jd: number) {
    return (this.raids.schedule.presence(jd).get(port) ?? []).filter((s) => s.faction === side && !s.dark);
  }

  /** Put a push on the record, and the enemy's opinion of it. */
  private deed(career: Career, side: Side, front: FrontId, jd: number, push: number): Career {
    const c = campaignAt(jd - 1e-6);
    if (!c) return career;
    const book = career.contracts ?? emptyBook();
    const war = book.war ?? { deeds: [], paid: [] };
    const deed: Deed = { campaign: c.index, side, front, jd, push: Math.round(push * 10) / 10 };
    const next = adjustStanding(career, enemyOf(side), push >= ASSAULT_PUSH ? -5 : -2);
    return { ...next, contracts: { ...book, war: { ...war, deeds: [...war.deeds, deed] } } };
  }

  /** Supplies into the Psyche field: an enemy picket there may try to stop them. */
  private runSupplies(career: Career, offer: Offer, jd: number, choice: Choice) {
    type R = { career: Career; outcome: JobOutcome; credits: number; note: string };
    const side = offer.client as Side;
    const into = PORTS[offer.to].name;
    const push = SUPPLY_PUSH * pushFor(captainStrength(career));
    const landed = (next: Career, note: string): R => ({
      career: this.deed(next, side, offer.front!, jd, push),
      outcome: 'completed',
      credits: offer.pay,
      note,
    });
    const { pickets, roll, out } = this.intercept(offer, jd);
    if (!out) return landed(career, `Landed the supplies at ${into}.`);
    const picket = pickets[0];
    const them = pickets.reduce((sum, s) => sum + squadronStrength(s), 0);
    const hailed = `${opening(picket.name)} came out to stop you off ${into}.`;
    const flown = this.take(`supply:${offer.id}`);
    const wins = (odds: number) => (flown ? flown.result === 'repelled' : roll() < odds);
    choice = flown ? didOf(flown) : choice;
    if (choice === 'fight') {
      if (wins(fightOdds(captainStrength(career), them))) return landed(career, `${hailed} You fought your way in.`);
      return { career, outcome: 'failed', credits: -repairsFor(career, REPAIRS), note: `${hailed} You fought, and they turned you back damaged.` } as R;
    }
    if (choice === 'run') {
      if (wins(escapeOdds(aboard(career).drive, them))) return landed(career, `${hailed} You ran their line at full drive and landed the supplies.`);
      return { career, outcome: 'failed', credits: 0, note: `${hailed} You ran, and they headed you off.` } as R;
    }
    return { career, outcome: 'failed', credits: 0, note: `${hailed} You gave way, and the supplies never landed.` } as R;
  }

  /** A strike on the enemy's claim stations, with the side's ships at the port in the line. */
  private assault(career: Career, offer: Offer, jd: number) {
    const side = offer.client as Side;
    const enemy = enemyOf(side);
    const friends = this.sideAt(side, offer.to, jd);
    const foes = this.sideAt(enemy, offer.to, jd);
    const us = captainStrength(career) + friends.reduce((sum, s) => sum + squadronStrength(s), 0);
    const them = STATION_GUNS + foes.reduce((sum, s) => sum + squadronStrength(s), 0);
    const won = random(`assault:${offer.id}`)() < fightOdds(us, them);
    const where = FRONTS[offer.front!].name;
    const owner = FACTIONS[enemy].short;
    const guards = foes.length ? ` and ${inSentence(foes[0].name)}` : '';
    if (!won) return { career: adjustStanding(career, enemy, -3), won, note: `${owner}'s stations in ${where}${guards} beat off your strike.` };
    const next = this.deed(career, side, offer.front!, jd, ASSAULT_PUSH * pushFor(captainStrength(career)));
    const with_ = friends.length ? ` with ${inSentence(friends[0].name)}` : '';
    return { career: next, won, note: `Struck ${owner}'s claim stations in ${where}${with_}, and knocked them out.` };
  }

  /** At the end of a campaign the captain fought in, the winning side pays its captains. */
  private warPay(career: Career, notes: string[]): Career {
    const war = career.contracts?.war;
    if (!war?.deeds.length) return career;
    const jd = career.clock.jd;
    let next = career;
    const paid = [...war.paid];
    for (const index of new Set(war.deeds.map((d) => d.campaign))) {
      const c = campaign(index);
      if (paid.includes(index) || jd < c.close) continue;
      paid.push(index);
      const side = war.deeds.find((d) => d.campaign === index)!.side;
      const result = this.war.result(index);
      const winner = result?.side ?? null;
      const company = clientName(side);
      let line: string;
      if (winner === side) {
        next = adjustStanding({ ...next, credits: next.credits + VICTORY_PAY }, side, VICTORY_STANDING);
        line = `${FACTIONS[side].short} won the ${c.name} claims campaign. ${company} pays its captains: +${VICTORY_PAY.toLocaleString('en-US')} cr.`;
      } else if (winner) {
        next = adjustStanding(next, side, 1);
        line = `${FACTIONS[winner].short} won the ${c.name} claims campaign. ${company} remembers who stood with it.`;
      } else line = `The ${c.name} claims campaign ended with nobody ahead. ${company} thanks you for your part.`;
      next = addLog(next, c.close, line);
      notes.push(line);
    }
    const book = next.contracts!;
    return { ...next, contracts: { ...book, war: { ...book.war!, paid } } };
  }

  private onDuty(career: Career, port: PortId, from: number, until: number): Career {
    const book = career.contracts ?? emptyBook();
    const strength = captainStrength(career);
    return { ...career, contracts: { ...book, duties: [...book.duties, { port, from, until, strength }] } };
  }

  private offDuty(career: Career, port: PortId, from: number, until: number): Career {
    const book = career.contracts!;
    const duties = book.duties.map((d) => (d.port === port && d.from === from ? { ...d, until } : d));
    return { ...career, contracts: { ...book, duties } };
  }

  /**
   * Pay, standing, the log and the record for a job that is over. `credits`
   * is paid now; the record also counts what a charter paid leg by leg.
   */
  private close(career: Career, job: Job, outcome: JobOutcome, credits: number, note: string, at: number): Career {
    const { offer } = job;
    let next: Career = { ...career, credits: career.credits + credits };
    const total = credits + (job.earned ?? 0);
    const client = offer.client;
    if (outcome === 'completed') {
      next = adjustStanding(next, client, GAIN[offer.kind]);
      for (const id of FACTION_IDS)
        if (id !== client && id !== 'raiders' && relation(next.relations, client, id).stance === 'rival')
          next = adjustStanding(next, id, -1);
    } else if (outcome === 'failed') next = adjustStanding(next, client, -LETDOWN);
    else if (outcome === 'abandoned' && offer.kind !== 'bounty') next = adjustStanding(next, client, -WALKOUT);
    if (offer.kind === 'bounty' && outcome === 'completed') next = adjustStanding(next, 'raiders', -5);
    const c = next.commission;
    if (offer.kind === 'orders' && outcome === 'completed' && c && c.navy === offer.client) {
      const before = rankOf(c);
      const points = c.points + (isStrike(offer) ? 3 : offer.incident ? 2 : 1);
      next = { ...next, commission: { ...c, points } };
      const after = rankOf(next.commission!);
      if (after > before) {
        const line =
          RANKS[after].name === 'Commander'
            ? `Promoted to Commander in the ${NAVY[c.navy].force}. The frigate ${NAVY[c.navy].frigate} sails with you now.`
            : `Promoted to ${RANKS[after].name} in the ${NAVY[c.navy].force}.`;
        next = addLog(next, at, line);
      }
    }
    const paid = credits > 0 ? ` +${credits.toLocaleString('en-US')} cr.` : credits < 0 ? ` Repairs: ${(-credits).toLocaleString('en-US')} cr.` : '';
    next = addLog(next, at, note + paid);
    const book = next.contracts ?? emptyBook();
    const result = { id: offer.id, kind: offer.kind, client, title: title(offer), jd: at, outcome, credits: total, note };
    return { ...next, contracts: trimBook({ ...book, results: [...book.results, result] }) };
  }

  // ── Commands ────────────────────────────────────────────────────────────

  command(career: Career, command: ContractCommand): { career: Career; message: string } {
    const jd = career.clock.jd;
    const book = career.contracts ?? emptyBook();
    const docked = aboard(career).docked;
    if (command.action === 'buy') return buyPart(career, command.id);
    if (command.action === 'sell') return sellPart(career, command.id);
    if (command.action === 'refit' && command.to) return startWork(career, command.to);
    if (command.action === 'stop') return stopWork(career);
    if (command.action === 'enlist') return this.enlist(career, command.id);
    if (command.action === 'resign') return this.resign(career);
    if (command.action === 'choose') {
      if (!(CHOICES as readonly string[]).includes(command.id)) return { career, message: 'No such choice.' };
      const choice = command.id as Choice;
      const message = { fight: 'If trouble comes, you fight.', run: 'If trouble comes, you run.', pay: 'If trouble comes, you pay.' }[choice];
      return { career: { ...career, choice }, message };
    }
    if (command.action === 'accept' && command.ship) return this.send(career, command.id, command.ship);
    if (command.action === 'accept') {
      const offer = docked ? this.board(docked, jd).find((o) => o.id === command.id) : undefined;
      if (!offer) return { career, message: 'That offer is no longer posted here.' };
      const why = cannotTake(offer, book, career.standing, docked, jd, career.commission);
      if (why) return { career, message: why };
      let job: Job = { offer: terms(offer, career, jd), accepted: jd, started: null, repelled: 0 };
      let next: Career = { ...career, contracts: trimBook({ ...book, jobs: [...book.jobs, job], seen: [...book.seen, offer.id] }) };
      if ((offer.kind === 'patrol' || offer.kind === 'front' || (offer.kind === 'orders' && !isStrike(offer))) && docked === offer.to) {
        job = { ...job, started: jd };
        next = { ...next, contracts: { ...next.contracts!, jobs: [...book.jobs, job] } };
        next = this.onDuty(next, offer.to, jd, jd + offer.days);
      }
      next = addLog(next, jd, `Signed with ${clientName(offer.client)}: ${title(offer)}.`);
      this.sync(next);
      return { career: next, message: `Signed: ${title(offer)}.` };
    }
    const job = book.jobs.find((j) => j.offer.id === command.id);
    if (!job) return { career, message: 'That job is not on your books.' };
    if (command.action === 'abandon') {
      let next = career;
      if ((job.offer.kind === 'patrol' || job.offer.kind === 'front') && job.started !== null)
        next = this.offDuty(next, job.offer.to, job.started, jd);
      next = this.close(next, job, 'abandoned', 0, `Gave up the job: ${title(job.offer)}.`, jd);
      next = { ...next, contracts: { ...next.contracts!, jobs: book.jobs.filter((j) => j !== job) } };
      this.sync(next);
      return { career: next, message: `Gave up: ${title(job.offer)}.` };
    }
    // A hunt: find the crew off the port you are docked at and make it fight or run.
    const crew = SQUADRON_BY_ID.get(job.offer.crew);
    if (job.offer.kind !== 'bounty' || !crew) return { career, message: 'There is nobody to hunt on that job.' };
    if (!docked) return { career, message: 'Dock first: a hunt starts from a port.' };
    if (!this.raids.lurkers(docked, jd).includes(crew))
      return { career, message: `No sign of ${inSentence(crew.name)} off ${PORTS[docked].name}. They work ${PORTS[job.offer.to].name}.` };
    const hunters = captainStrength(career) + guardStrength(this.raids.guardsAt(docked, jd)) * PATROL_EYES;
    const strength = squadronStrength(crew);
    const roll = random(`hunt:${job.offer.id}:${Math.floor(jd * 4)}`)();
    const fled = hunters > strength;
    const won = fled || roll < hunters / (hunters + strength);
    let next = career;
    const at = PORTS[docked].name;
    if (won) {
      const book2 = next.contracts!;
      next = { ...next, contracts: { ...book2, scattered: [...book2.scattered, { crew: crew.id, at: jd }] } };
      next = this.close(
        next,
        job,
        'completed',
        job.offer.pay,
        fled
          ? `${crew.name} saw the hunt coming off ${at} and ran for Pallas.`
          : `Fought ${inSentence(crew.name)} off ${at} and drove them away.`,
        jd,
      );
    } else next = this.close(next, job, 'failed', -repairsFor(next, REPAIRS), `${crew.name} beat off the hunt off ${at}.`, jd);
    next = { ...next, contracts: { ...next.contracts!, jobs: next.contracts!.jobs.filter((j) => j.offer.id !== job.offer.id) } };
    this.sync(next);
    return { career: next, message: next.log.at(-1)!.text };
  }

  /** Sign work for one of the fleet's ships, from the board where it is docked. */
  private send(career: Career, id: string, shipId: string): { career: Career; message: string } {
    const jd = career.clock.jd;
    const book = career.contracts ?? emptyBook();
    const ship = fleetShips(career).find((s) => s.id === shipId);
    if (!ship) return { career, message: 'That ship is not in your fleet.' };
    if (!ship.dockedAt) return { career, message: `${ship.name} is under way. Sign at her next port.` };
    const offer = fleetBoard(ship.dockedAt, jd).find((o) => o.id === id);
    if (!offer) return { career, message: `That offer is no longer posted at ${PORTS[ship.dockedAt].name}.` };
    const why = cannotSend(offer, book, career.standing, ship, jd);
    if (why) return { career, message: why };
    const job: Job = { offer, ship: ship.id, accepted: jd, started: offer.kind === 'hire' ? jd : null, repelled: 0 };
    let next: Career = { ...career, contracts: trimBook({ ...book, jobs: [...book.jobs, job], seen: [...book.seen, offer.id] }) };
    next = addLog(next, jd, `${ship.name} signed with ${clientName(offer.client)}: ${title(offer)}.`);
    this.sync(next);
    return { career: next, message: `${ship.name} signed: ${title(offer)}.` };
  }

  /** Take a reserve commission in a navy. */
  private enlist(career: Career, id: string): { career: Career; message: string } {
    if (!isNavy(id as FactionId)) return { career, message: 'No such navy.' };
    const navy = id as keyof typeof NAVY;
    const why = cannotEnlist(career, navy);
    if (why) return { career, message: why };
    const jd = career.clock.jd;
    const info = NAVY[navy];
    let next: Career = { ...career, commission: { navy, since: jd, points: 0, paidTo: jd } };
    next = { ...next, loan: lendShip(next, jd)! };
    next = adjustStanding(adjustStanding(next, info.rival, ENLIST_RIVAL), 'raiders', ENLIST_RAIDERS);
    const line = `Took a reserve commission in the ${info.force} at ${PORTS[info.port].name}. Reserve ensign. The navy lends you the ${LENT_HULL.toLowerCase()} ${LENT_NAME}.`;
    return { career: addLog(next, jd, line), message: line };
  }

  private resign(career: Career): { career: Career; message: string } {
    const why = cannotResign(career);
    if (why) return { career, message: why };
    if (career.contracts?.jobs.some((j) => j.offer.kind === 'orders'))
      return { career, message: 'Carry out or give up your orders first.' };
    const c = career.commission!;
    const jd = career.clock.jd;
    let next: Career = { ...career, commission: undefined, loan: undefined };
    delete next.commission;
    delete next.loan;
    next = adjustStanding(next, c.navy, -RESIGN_COST);
    const line = `Resigned your commission in the ${NAVY[c.navy].force}, and handed ${LENT_NAME} back.`;
    return { career: addLog(next, jd, line), message: line };
  }
}

/**
 * The terms a captain signs: the offer as posted, except that an escort's
 * lead holds her departure a little while for them, and a company pays its
 * Partners more for a charter.
 */
function terms(offer: Offer, career: Career, jd: number): Offer {
  let held = offer;
  if (offer.kind === 'escort' || offer.kind === 'charter')
    held = { ...held, deadline: Math.max(offer.deadline, jd + ESCORT_WAIT_DAYS) };
  if (offer.kind === 'orders' && career.commission && !isStrike(offer)) {
    const rate = 1 + RANK_RATE * rankOf(career.commission);
    held = { ...held, pay: Math.round((offer.pay * rate) / 50) * 50 };
  }
  if (offer.kind === 'charter' && standingTier(career.standing[offer.client]) === 'Partner') {
    const legs = offer.legs!.map((l) => ({ ...l, pay: Math.round(l.pay * PARTNER_RATE) }));
    held = { ...held, legs, pay: legs.reduce((s, l) => s + l.pay, 0), bonus: Math.round(offer.bonus * PARTNER_RATE) };
  }
  return held;
}

/** A client's name as it reads in a sentence. */
export const clientName = (id: FactionId) => {
  const names: Record<FactionId, string> = {
    'earth-accord': 'the Earth Accord',
    'mars-commonwealth': 'the Mars Commonwealth',
    meridian: 'Meridian Lines',
    selene: 'the Selene Combine',
    halden: 'Halden Ore',
    occator: 'the Occator Water Company',
    ironvale: 'Ironvale Security',
    raiders: 'the raiders',
    independents: 'an independent client',
  };
  return names[id];
};

/** S3 · The trouble waiting for the lent ship's arrival. It builds a desk for one look: a page that keeps one asks it. */
export const encounterAt: EncounterAt = (career, jd) => new ContractDesk(career).encounterAt(career, jd);

/** S3 · Keep a fight flown on /ship, for the desk to settle at her arrival. */
export const recordFlown: Settle = (career, outcome) => new ContractDesk(career).record(career, outcome);
