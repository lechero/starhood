// Contracts: paid work for a free captain. Escort a freighter into a port
// raiders are working, patrol a port's approaches, hunt a crew for its
// bounty, or carry a parcel against the clock; and, once a company trusts
// you, a charter: its convoys, leg after leg, for one bigger purse. Trade is
// one way to earn; this is the other.
//
// A port's board is a function of the port, a three-day posting window and
// what is known about the raiders then, so every captain in that Sol sees
// the same jobs, and nobody can fish for a better board by reloading.
import * as v from 'valibot';

import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { Class } from '../flight/registry';
import type { Outcome } from './bridge';
import { OutcomeSchema } from './encounters';
import { FACTIONS, FACTION_IDS, type FactionId, type Relations, standingTier } from './factions';
import { ForceSchedule, SQUADRONS, SQUADRON_BY_ID, flightSeconds, inSentence } from './forces';
import { type Incident, sideOf } from './incidents';
import {
  DEED_LIMIT,
  type Deed,
  DeedSchema,
  FRONTS,
  FRONT_IDS,
  type FrontId,
  type Side,
  campaignAt,
  enemyOf,
  isSide,
  sideIn,
} from './claims-war';
import { COMMANDER, type Commission, NAVIES, NAVY, OUTLAW_LINE, isNavy, rankOf } from './service';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { pick, random } from './random';
import { MERCHANT_NAMES, RAID_START_JD, type Raid, squadronStrength } from './raids';
import { type Hull, hullPrice } from './fleet';
import { livingSol } from './system';

export const CONTRACT_KINDS = [
  'courier',
  'escort',
  'patrol',
  'bounty',
  'charter',
  // Phase 5: the powers in motion and the two paths.
  'runner',
  'orders',
  'smuggle',
  'ride',
  // Phase 6: the claims war.
  'front',
  'supply',
  'assault',
  // Phase 7: work the fleet's ships fly on their own.
  'consign',
  'hire',
] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];

/** A board is posted every three days and stays up until the next one. */
export const BOARD_DAYS = 3;
/** Jobs a captain can hold at once. */
export const MAX_JOBS = 3;
/** Work the fleet's ships hold at once, one job a ship. */
export const FLEET_JOBS = 12;
/** Raids this recent count as known: they bring bounties and danger money. */
export const INTEL_DAYS = 20;
/** Standing a job needs when it pays well. */
export const TRUSTED = 25;
/** Repairs after losing a fight. */
export const REPAIRS = 600;
/** Nobody posts a patrol at a station further than this from the board, at full drive. */
export const PATROL_REACH_DAYS = 20;
/** Once you sign, an escorted ship holds her departure this long for you. */
export const ESCORT_WAIT_DAYS = 0.5;
/** A charter's next convoy leaves this long after the last one docks. */
export const TURNAROUND_DAYS = 2;
/** A charter leg pays this much more than the same escort on its own. */
const CHARTER_RATE = 1.25;
/** A Partner's charters pay this much more. */
export const PARTNER_RATE = 1.2;
/** A blockade run pays this many times a parcel to the same port. */
export const RUNNER_RATE = 2.5;
/** Escorts and patrols into a port where the client's side was just pushed around pay this much more. */
export const INCIDENT_RATE = 1.5;
/** A day of a navy's picket duty, before the officer's rank. */
export const ORDERS_DAY = 320;
/** What a navy pays a Commander who joins its strike on Pallas. */
export const STRIKE_PAY = 4_000;
/** Riding with a crew: paid when the ride is over, plus a share of every ship it takes while you ride. */
export const RIDE_PAY = 400;
export const RIDE_SHARE = 700;
/** Where Pallas sends hot cargo: lawful ports with a market. */
const SMUGGLE_PORTS: PortId[] = ['highport', 'shackleton', 'phobos-yard', 'ishtar', 'terminator', 'occator', 'rheasilvia'];

/** War work in the claims war: hold a front, run it supplies, strike the enemy's claim stations. */
export const WAR_KINDS: readonly ContractKind[] = ['front', 'supply', 'assault'];
export const isWarJob = (offer: Offer) => WAR_KINDS.includes(offer.kind);
/** A day holding a front, and what a strike on claim stations pays. */
export const FRONT_DAY = 380;
export const ASSAULT_PAY = 3_000;
/** Where each side posts its war work. */
export const WAR_BOARD: Partial<Record<PortId, Side>> = { rheasilvia: 'halden', occator: 'occator' };

/** Escorts, patrols, charters, orders, rides and war work at a front tie up the ship: one of them at a time. */
export const bindsShip = (kind: ContractKind) =>
  kind === 'escort' ||
  kind === 'patrol' ||
  kind === 'charter' ||
  kind === 'orders' ||
  kind === 'ride' ||
  kind === 'front' ||
  kind === 'assault';

/** Orders that send an officer to join the strike on Pallas, rather than to picket a port. */
export const isStrike = (offer: Offer) => offer.kind === 'orders' && offer.to === 'pallas-freehold';

/** One leg of a charter: a convoy to fly with, between two of the client's ports. */
export interface CharterLeg {
  from: PortId;
  to: PortId;
  lead: string;
  leadHull: Class;
  /** Paid when the convoy docks. */
  pay: number;
}

export interface Offer {
  id: string;
  kind: ContractKind;
  client: FactionId;
  /** Where it is posted. Bounties are posted everywhere at once. */
  port: PortId;
  /** Courier and escort: where the job ends. Patrol: the port patrolled. Bounty: where the crew last struck. */
  to: PortId;
  posted: number;
  /** Accept by this date. */
  expires: number;
  /** Courier: arrive by. Escort: leave with the convoy by. Patrol: be on station by. Bounty: the bounty stands until. */
  deadline: number;
  /** Patrol: days on station. */
  days: number;
  /** Escort: the convoy's drive, in g. */
  drive: number;
  /** Escort: the ship you fly with. */
  lead: string;
  leadHull: Class | null;
  /** Bounty: the crew. */
  crew: string;
  /** Paid on completion. */
  pay: number;
  /** Escort: paid on top if raiders strike and are beaten off. Patrol: for every raid beaten off on your watch. */
  bonus: number;
  /** Standing the client wants first. */
  needs: number;
  /** Whether raiders were reported where it ends when it was posted: why it pays danger money. */
  danger: boolean;
  /** Charter: the legs, in order. `pay` is their sum; `bonus` is paid when the last one docks. */
  legs?: CharterLeg[];
  /** The incident behind the job: the blockade to run, or the boarding that made a port dangerous. */
  incident?: string;
  /** Orders: the rank they are for. */
  rank?: number;
  /** War work: the front, and the campaign it is for. */
  front?: FrontId;
  campaign?: number;
}

export interface Job {
  offer: Offer;
  /** Work for one of the fleet's ships: its id. The captain's own jobs have none. */
  ship?: string;
  accepted: number;
  /** Escort or charter leg: left with the convoy. Patrol: went on station. */
  started: number | null;
  /** Patrol: raids beaten off on your watch. */
  repelled: number;
  /** Charter: the leg under way or next. */
  leg?: number;
  /** Charter: leave with the next leg's convoy by this date (the first leg's is the offer's deadline). */
  due?: number;
  /** Charter: paid so far, leg by leg. */
  earned?: number;
}

/** A charter's current leg. */
export const legOf = (job: Job) => job.offer.legs![job.leg ?? 0];

/** The ship the captain is flying in formation with now, if any. */
export function inFormation(book: ContractBook | undefined) {
  for (const job of book?.jobs ?? []) {
    if (job.started === null) continue;
    if (job.offer.kind === 'escort')
      return { name: job.offer.lead, hull: job.offer.leadHull ?? ('Hauler' as Class), faction: job.offer.client };
    if (job.offer.kind === 'charter') {
      const leg = legOf(job);
      return { name: leg.lead, hull: leg.leadHull, faction: job.offer.client };
    }
  }
  return null;
}

export type JobOutcome = 'completed' | 'failed' | 'abandoned' | 'withdrawn';

export interface JobResult {
  id: string;
  kind: ContractKind;
  client: FactionId;
  title: string;
  jd: number;
  outcome: JobOutcome;
  /** Credits it brought in, less any repairs. */
  credits: number;
  note: string;
}

export interface ContractBook {
  jobs: Job[];
  results: JobResult[];
  /** Offers taken or finished, so boards do not show them again. */
  seen: string[];
  /** When the captain was on patrol where, and what their ship brought to a fight. */
  duties: { port: PortId; from: number; until: number; strength?: number }[];
  /** Crews the captain's hunts drove off. */
  scattered: { crew: string; at: number }[];
  /** When the captain rode with a crew, where, and what their ship brought. Absent on older saves. */
  rides?: { crew: string; port: PortId; from: number; until: number; strength?: number }[];
  /** What the captain did in the claims war, and the campaigns whose end has been paid out. */
  war?: { deeds: Deed[]; paid: number[] };
  /** Fights flown on /ship that wait for her arrival to settle. Absent on older saves. */
  flown?: Outcome[];
}

export const RESULT_LIMIT = 30;
const SEEN_LIMIT = 80;
const DUTY_LIMIT = 40;
const SCATTER_LIMIT = 20;

export const emptyBook = (): ContractBook => ({ jobs: [], results: [], seen: [], duties: [], scattered: [], rides: [] });

/** The effects of a captain's work on the raids. */
export const raidEffects = (book: ContractBook | undefined, relations: Relations) => ({
  relations,
  duties: book?.duties ?? [],
  scattered: book?.scattered ?? [],
  rides: book?.rides ?? [],
});

// ── Who posts work where ─────────────────────────────────────────────────

const POSTERS: Partial<Record<PortId, FactionId[]>> = {
  highport: ['earth-accord', 'meridian', 'ironvale'],
  shackleton: ['selene', 'meridian'],
  'phobos-yard': ['mars-commonwealth', 'meridian'],
  ishtar: ['independents', 'meridian'],
  terminator: ['earth-accord', 'independents'],
  occator: ['occator', 'mars-commonwealth', 'ironvale'],
  rheasilvia: ['halden'],
};

/** Convoys that want an escort, by who runs them: their lanes and their ships. */
const CONVOYS: { client: FactionId; hull: Class; lanes: [PortId, PortId][] }[] = [
  {
    client: 'meridian',
    hull: 'Liner',
    lanes: [
      ['highport', 'phobos-yard'],
      ['phobos-yard', 'highport'],
      ['highport', 'ishtar'],
      ['shackleton', 'phobos-yard'],
    ],
  },
  { client: 'meridian', hull: 'Hauler', lanes: [['phobos-yard', 'occator']] },
  {
    client: 'halden',
    hull: 'Bulk freighter',
    lanes: [
      ['rheasilvia', 'shackleton'],
      ['rheasilvia', 'psyche-deep'],
    ],
  },
  {
    client: 'occator',
    hull: 'Tanker',
    lanes: [
      ['occator', 'phobos-yard'],
      ['occator', 'rheasilvia'],
    ],
  },
  {
    client: 'selene',
    hull: 'Tanker',
    lanes: [
      ['shackleton', 'occator'],
      ['shackleton', 'rheasilvia'],
    ],
  },
];

/** Patrols: who pays for watching a port, and where they post the job. */
const PATROLS: { site: PortId; client: FactionId; posted: PortId }[] = [
  { site: 'occator', client: 'occator', posted: 'occator' },
  { site: 'rheasilvia', client: 'halden', posted: 'rheasilvia' },
  { site: 'psyche-deep', client: 'halden', posted: 'rheasilvia' },
  { site: 'ishtar', client: 'independents', posted: 'ishtar' },
  { site: 'terminator', client: 'earth-accord', posted: 'terminator' },
];

/** Who pays a bounty on a crew: the government or company that suffered most from it. */
const bountyClient = (raid: Raid): FactionId => {
  const owner = PORTS[raid.port].owner;
  return owner && FACTIONS[owner].kind !== 'outlaws' ? owner : raid.victim.faction;
};

/** A port posts work if it has a contracts office, or a black market. */
export const hasBoard = (port: PortId) =>
  PORTS[port].services.includes('contracts') || PORTS[port].services.includes('black market');

// ── Boards ───────────────────────────────────────────────────────────────

const round = (credits: number, to = 50) => Math.round(credits / to) * to;
const windowOf = (jd: number) => Math.floor((jd - RAID_START_JD) / BOARD_DAYS);

/** What a board needs to know about the world when it is posted. */
export interface Intel {
  /** Crews that struck lately, by crew id, with their latest raid. */
  reported: Map<string, Raid>;
  /** Incidents between the powers lately, newest first. */
  incidents?: Incident[];
  /** Blockades in force. */
  blockades?: Incident[];
}

let layout: SystemLayout | undefined;
function rangeKm(a: PortId, b: PortId, jd: number) {
  layout ??= new SystemLayout(livingSol);
  layout.updatePositions(jd);
  const i = layout.indexOf(PORTS[a].bodyId) * 3;
  const j = layout.indexOf(PORTS[b].bodyId) * 3;
  const abs = layout.abs;
  return Math.hypot(abs[i] - abs[j], abs[i + 1] - abs[j + 1], abs[i + 2] - abs[j + 2]) * AU_KM;
}
const dangerAt = (intel: Intel, port: PortId) => [...intel.reported.values()].some((r) => r.port === port);
/** The latest incident at a port against the side a client stands with: why work there pays more. */
const incidentAgainst = (intel: Intel, port: PortId, client: FactionId) =>
  (intel.incidents ?? []).find(
    (x) => x.port === port && x.kind !== 'talks' && x.kind !== 'lifted' && sideOf(x.against, x.by).includes(client),
  );

let crewSchedule: ForceSchedule | undefined;

/** The board at a port at `jd`. Bounties are the same on every board that has them. */
export function board(port: PortId, jd: number, intel: Intel): Offer[] {
  if (!hasBoard(port)) return [];
  if (port === 'pallas-freehold') return pallasBoard(jd);
  const w = windowOf(jd);
  const posted = RAID_START_JD + w * BOARD_DAYS;
  const expires = posted + BOARD_DAYS;
  const roll = random(`board:${port}:${w}`);
  const offers: Offer[] = [];
  const base = {
    port,
    posted,
    expires,
    days: 0,
    drive: 0,
    lead: '',
    leadHull: null,
    crew: '',
    bonus: 0,
    needs: 0,
    danger: false,
  };
  const posters = POSTERS[port] ?? [];

  // Parcels: two a board, to two different ports with a berth, against the clock.
  const targets = PORT_IDS.filter((id) => id !== port && id !== 'pallas-freehold');
  for (let k = 0; k < 2 && posters.length; k++) {
    const client = pick(roll, posters);
    const to = targets.splice(Math.floor(roll() * targets.length), 1)[0];
    const km = rangeKm(port, to, posted);
    const transit = flightSeconds(km, 2) / DAY;
    const pay = round(300 + (900 * km) / AU_KM);
    offers.push({
      ...base,
      id: `courier:${port}:${w}:${k}`,
      kind: 'courier',
      client,
      to,
      deadline: expires + 1.3 * transit + 1,
      pay,
      needs: pay >= 2500 ? TRUSTED : 0,
    });
  }

  // An escort, if a convoy leaves from here.
  const convoys = CONVOYS.flatMap((c) => c.lanes.filter(([from]) => from === port).map(([, to]) => ({ ...c, to })));
  if (convoys.length) {
    const c = pick(roll, convoys);
    const km = rangeKm(port, c.to, posted);
    const danger = dangerAt(intel, c.to);
    const hot = incidentAgainst(intel, c.to, c.client);
    const pay = round((500 + (700 * km) / AU_KM) * (danger ? 2 : 1) * (hot ? INCIDENT_RATE : 1));
    offers.push({
      ...base,
      id: `escort:${port}:${w}`,
      kind: 'escort',
      client: c.client,
      to: c.to,
      // Sign before the convoy leaves, or there is nothing to sign.
      expires: posted + 2,
      deadline: posted + 2,
      drive: 1,
      lead: pick(roll, MERCHANT_NAMES),
      leadHull: c.hull,
      pay,
      bonus: round(pay / 2),
      needs: pay >= 2500 ? TRUSTED : 0,
      danger,
      ...(hot ? { incident: hot.id } : {}),
    });
  }

  // A patrol, where someone pays to have the approaches watched, and the station is in reach.
  const patrols = PATROLS.filter((p) => p.posted === port)
    .map((p) => ({ ...p, transit: p.site === port ? 0 : flightSeconds(rangeKm(port, p.site, posted), 3) / DAY }))
    .filter((p) => p.transit <= PATROL_REACH_DAYS);
  if (patrols.length) {
    const p = pick(roll, patrols);
    const { transit } = p;
    const danger = dangerAt(intel, p.site);
    const hot = incidentAgainst(intel, p.site, p.client);
    const days = 4 + Math.floor(roll() * 5);
    offers.push({
      ...base,
      id: `patrol:${port}:${w}`,
      kind: 'patrol',
      client: p.client,
      to: p.site,
      deadline: expires + 1.5 * transit,
      days,
      pay: round(days * (danger ? 450 : 250) * (hot ? INCIDENT_RATE : 1)),
      bonus: 900,
      danger,
      ...(hot ? { incident: hot.id } : {}),
    });
  }

  // A charter, where a company that runs convoys has its home: its lanes, leg after leg.
  const charterer = posters.find((id) => FACTIONS[id].home === port && CONVOYS.some((c) => c.client === id));
  if (charterer) {
    const legs = charterLegs(charterer, port, posted, roll);
    const pay = legs.reduce((sum, l) => sum + l.pay, 0);
    offers.push({
      ...base,
      id: `charter:${port}:${w}`,
      kind: 'charter',
      client: charterer,
      to: legs.at(-1)!.to,
      expires: posted + 2,
      deadline: posted + 2,
      drive: 1,
      lead: legs[0].lead,
      leadHull: legs[0].leadHull,
      pay,
      bonus: round(pay / 2),
      needs: TRUSTED,
      legs,
    });
  }

  // Bounties on every crew that struck lately, on every lawful board.
  if (PORTS[port].owner)
    for (const raid of intel.reported.values()) {
      const crew = raid.crew;
      offers.push({
        ...base,
        // One bounty for a crew's whole stay off a port, however often it strikes.
        id: `bounty:${raid.id.slice(0, raid.id.lastIndexOf(':'))}`,
        kind: 'bounty',
        client: bountyClient(raid),
        to: raid.port,
        posted: raid.jd,
        expires: raid.jd + INTEL_DAYS,
        deadline: raid.jd + INTEL_DAYS,
        crew: crew.id,
        pay: round(500 * squadronStrength(crew), 100),
        danger: true,
      });
    }
  offers.push(
    ...blockadeRuns(port, posted, expires, w, intel, posters),
    ...navyOrders(port, posted, expires, w, intel),
    ...warJobs(port, posted, expires, w),
  );
  return offers;
}

/**
 * Each side's war work, on its own board while a campaign is on: hold a
 * front, run supplies to the Psyche field, strike the other side's claim
 * stations. Only where a fast ship gets there, and through a stint at a
 * front, before the campaign closes: the belt is wide, and some years
 * Psyche is months away. None of it depends on how the fronts stand, so
 * the page and the desk always post the same offers.
 */
function warJobs(port: PortId, posted: number, expires: number, w: number): Offer[] {
  const side = WAR_BOARD[port];
  const c = campaignAt(posted);
  if (!side || !c) return [];
  const roll = random(`war:${port}:${w}`);
  /** Days out for a fast ship leaving now, and whether it is there, with `stay` days to spare, before the campaign closes. */
  const fast = (to: PortId) => (to === port ? 0 : flightSeconds(rangeKm(port, to, posted), 3) / DAY);
  const inTime = (to: PortId, stay = 0) => posted + fast(to) + stay <= c.close;
  const by = (to: PortId, stay = 0) => Math.min(c.close - stay, expires + 1.3 * fast(to) + 1);
  const enemyHome: FrontId = side === 'halden' ? 'ceres' : 'vesta';
  const ownHome: FrontId = side === 'halden' ? 'vesta' : 'ceres';
  const war = { client: side as FactionId, campaign: c.index };
  const offers: Offer[] = [];

  const days = 5 + Math.floor(roll() * 4);
  const fronts = (['psyche', 'psyche', ownHome] as FrontId[]).filter((f) => inTime(FRONTS[f].port, days));
  if (fronts.length) {
    const hold = pick(roll, fronts);
    offers.push({
      ...blank(port, posted, expires),
      ...war,
      id: `front:${port}:${w}`,
      kind: 'front',
      to: FRONTS[hold].port,
      front: hold,
      deadline: by(FRONTS[hold].port, days),
      days,
      pay: round(days * FRONT_DAY),
    });
  }
  if (inTime(FRONTS.psyche.port)) {
    const km = rangeKm(port, FRONTS.psyche.port, posted);
    offers.push({
      ...blank(port, posted, expires),
      ...war,
      id: `supply:${port}:${w}`,
      kind: 'supply',
      to: FRONTS.psyche.port,
      front: 'psyche',
      deadline: by(FRONTS.psyche.port),
      pay: round(500 + (1200 * km) / AU_KM),
    });
  }
  const targets = ([enemyHome, 'psyche'] as FrontId[]).filter((f) => inTime(FRONTS[f].port));
  if (targets.length) {
    const strike = pick(roll, targets);
    offers.push({
      ...blank(port, posted, expires),
      ...war,
      id: `assault:${port}:${w}`,
      kind: 'assault',
      to: FRONTS[strike].port,
      front: strike,
      deadline: by(FRONTS[strike].port),
      pay: ASSAULT_PAY,
      danger: true,
    });
  }
  return offers;
}

/** The fields every offer has, at a board posted at `posted`. */
const blank = (port: PortId, posted: number, expires: number) => ({
  port,
  posted,
  expires,
  days: 0,
  drive: 0,
  lead: '',
  leadHull: null,
  crew: '',
  bonus: 0,
  needs: 0,
  danger: false,
});

/** Parcels for the blockaded side, to a port a rival is holding: three times the pay, and a picket to get past. */
function blockadeRuns(port: PortId, posted: number, expires: number, w: number, intel: Intel, posters: FactionId[]) {
  const offers: Offer[] = [];
  for (const b of intel.blockades ?? []) {
    if (b.port === port) continue;
    const side = sideOf(b.against, b.by);
    const client = posters.find((id) => side.includes(id));
    if (!client) continue;
    const km = rangeKm(port, b.port, posted);
    const transit = flightSeconds(km, 2) / DAY;
    // Only where a fast ship leaving now gets there while the picket is still on station.
    if (posted + flightSeconds(km, 3) / DAY > b.until!) continue;
    offers.push({
      ...blank(port, posted, expires),
      id: `runner:${port}:${w}:${b.id}`,
      kind: 'runner',
      client,
      to: b.port,
      deadline: expires + 1.3 * transit + 1,
      lead: b.squadron?.name ?? '',
      pay: round((300 + (900 * km) / AU_KM) * RUNNER_RATE),
      danger: true,
      incident: b.id,
    });
  }
  return offers;
}

/** A navy's orders, on the boards of its offices: picket duty, standing by after an incident, the strike on Pallas. */
function navyOrders(port: PortId, posted: number, expires: number, w: number, intel: Intel) {
  const offers: Offer[] = [];
  for (const navy of NAVIES) {
    const info = NAVY[navy];
    if (!info.offices.includes(port)) continue;
    const roll = random(`orders:${navy}:${port}:${w}`);
    const reach = (site: PortId) => (site === port ? 0 : flightSeconds(rangeKm(port, site, posted), 3) / DAY);
    const stations = info.stations.map((site) => ({ site, transit: reach(site) })).filter((s) => s.transit <= PATROL_REACH_DAYS);
    if (stations.length) {
      const s = pick(roll, stations);
      const days = 5 + Math.floor(roll() * 4);
      offers.push({
        ...blank(port, posted, expires),
        id: `orders:${navy}:${port}:${w}`,
        kind: 'orders',
        client: navy,
        to: s.site,
        deadline: expires + 1.5 * s.transit,
        days,
        pay: round(days * ORDERS_DAY),
      });
    }
    // After an incident the navy was part of, it wants officers on hand there.
    const hot = (intel.incidents ?? []).find(
      (x) => (x.by === navy || x.against === navy) && x.kind !== 'talks' && x.kind !== 'lifted' && info.stations.includes(x.port),
    );
    if (hot && info.stations.includes(hot.port) && reach(hot.port) <= PATROL_REACH_DAYS) {
      const days = 4;
      offers.push({
        ...blank(port, posted, expires),
        id: `orders:${navy}:${hot.id}`,
        kind: 'orders',
        client: navy,
        to: hot.port,
        deadline: expires + 1.5 * reach(hot.port),
        days,
        pay: round(days * ORDERS_DAY * INCIDENT_RATE),
        incident: hot.id,
      });
    }
    // While crews are out raiding, the navy hits their home. Commanders only.
    if (port === info.port && intel.reported.size) {
      const km = rangeKm(port, 'pallas-freehold', posted);
      offers.push({
        ...blank(port, posted, expires),
        id: `strike:${navy}:${w}`,
        kind: 'orders',
        client: navy,
        to: 'pallas-freehold',
        deadline: expires + 1.3 * (flightSeconds(km, 3) / DAY) + 1,
        pay: STRIKE_PAY,
        danger: true,
        rank: COMMANDER,
      });
    }
  }
  return offers;
}

/**
 * The Freehold's board: hot cargo to run past customs, and a crew to ride
 * with. Nobody signs a raider's contract; you shake on it in a bar.
 */
function pallasBoard(jd: number): Offer[] {
  const port: PortId = 'pallas-freehold';
  const w = windowOf(jd);
  const posted = RAID_START_JD + w * BOARD_DAYS;
  const expires = posted + BOARD_DAYS;
  const roll = random(`board:${port}:${w}`);
  const offers: Offer[] = [];
  const targets = [...SMUGGLE_PORTS];
  for (let k = 0; k < 2; k++) {
    const to = targets.splice(Math.floor(roll() * targets.length), 1)[0];
    const km = rangeKm(port, to, posted);
    const transit = flightSeconds(km, 2) / DAY;
    offers.push({
      ...blank(port, posted, expires),
      id: `smuggle:${w}:${k}`,
      kind: 'smuggle',
      client: 'raiders',
      to,
      deadline: expires + 1.3 * transit + 1,
      pay: round(500 + (1200 * km) / AU_KM),
      danger: true,
    });
  }
  // A crew out on the hunt, or about to be, will take a gun along.
  crewSchedule ??= new ForceSchedule();
  const out = SQUADRONS.filter((s) => s.dark && s.itinerary).flatMap((crew) => {
    const status = crewSchedule!.status(crew, posted);
    if (status.kind === 'transit' && status.leg.to !== crew.base) return [{ crew, to: status.leg.to, there: status.leg.arrive }];
    if (status.kind === 'port' && status.port !== crew.base && (status.next?.depart ?? Infinity) - posted > 10)
      return [{ crew, to: status.port, there: posted }];
    return [];
  });
  if (out.length) {
    const o = pick(roll, out);
    offers.push({
      ...blank(port, posted, expires),
      id: `ride:${o.crew.id}:${w}`,
      kind: 'ride',
      client: 'raiders',
      to: o.to,
      deadline: Math.max(expires, o.there) + 3,
      days: 6 + Math.floor(roll() * 4),
      crew: o.crew.id,
      pay: RIDE_PAY,
      bonus: RIDE_SHARE,
      danger: true,
    });
  }
  return offers;
}

/** Two or three legs along a company's own lanes, starting from `port`. */
function charterLegs(client: FactionId, port: PortId, jd: number, roll: () => number): CharterLeg[] {
  const lanes = CONVOYS.filter((c) => c.client === client).flatMap((c) =>
    c.lanes.map(([from, to]) => ({ from, to, hull: c.hull })),
  );
  const legs: CharterLeg[] = [];
  let at = port;
  for (let k = 0; k < 3; k++) {
    const out = lanes.filter((l) => l.from === at);
    if (!out.length) break;
    const lane = pick(roll, out);
    legs.push(leg(lane.from, lane.to, lane.hull, jd, roll));
    at = lane.to;
  }
  // Nowhere further to go on the company's lanes: the last convoy comes home.
  if (legs.length < 2) legs.push(leg(at, port, legs[0].leadHull, jd, roll));
  return legs;
}

function leg(from: PortId, to: PortId, hull: Class, jd: number, roll: () => number): CharterLeg {
  const km = rangeKm(from, to, jd);
  return { from, to, lead: pick(roll, MERCHANT_NAMES), leadHull: hull, pay: round((500 + (700 * km) / AU_KM) * CHARTER_RATE) };
}

// ── Taking work ──────────────────────────────────────────────────────────

/** Why a captain cannot take an offer now, or '' when they can. */
export function cannotTake(
  offer: Offer,
  book: ContractBook,
  standing: Record<FactionId, number>,
  docked: PortId | null,
  jd: number,
  commission?: Commission,
) {
  if (book.seen.includes(offer.id) || book.jobs.some((j) => j.offer.id === offer.id)) return 'Already taken.';
  if (jd > offer.expires) return 'This offer has lapsed.';
  if (isFleetWork(offer)) return 'Work for the ships of your fleet.';
  if (!docked) return 'Dock to sign a contract.';
  if (offer.kind !== 'bounty' && docked !== offer.port) return `Sign at ${PORTS[offer.port].name}.`;
  const client = FACTIONS[offer.client].name;
  if (offer.client === 'raiders') {
    // Pallas deals with anyone who is not a navy officer; a crew only takes along a captain it trusts.
    if (commission) return 'The Freehold does not deal with navy officers.';
    if (offer.kind === 'ride' && standing.raiders < OUTLAW_LINE)
      return 'No crew will take you along yet. Run cargo for Pallas first.';
  } else {
    const tier = standingTier(standing[offer.client]);
    if (tier === 'Hostile') return `${client} will not deal with you.`;
    if (tier === 'Wary' && offer.kind !== 'courier' && offer.kind !== 'runner') return `${client} only trusts you with parcels.`;
    if (offer.needs > 0 && standing[offer.client] < offer.needs) return `${client} wants Trusted standing first.`;
  }
  if (offer.kind === 'orders') {
    const force = isNavy(offer.client) ? NAVY[offer.client].force : client;
    if (!commission || commission.navy !== offer.client) return `Orders for officers of the ${force}.`;
    if ((offer.rank ?? 0) > rankOf(commission)) return 'Orders for a Commander.';
  }
  if (commission && offer.client === NAVY[commission.navy].rival)
    return `${client} will not hire an officer of the ${NAVY[commission.navy].force}.`;
  if (isWarJob(offer) && isSide(offer.client)) {
    const c = campaignAt(jd);
    if (!c || c.index !== offer.campaign) return 'This campaign is over.';
    const enemy = enemyOf(offer.client);
    const fought = sideIn(book.war?.deeds, c.index) ?? book.jobs.find((j) => isWarJob(j.offer) && j.offer.campaign === c.index)?.offer.client;
    if (fought === enemy) return `${client} knows you fight for ${FACTIONS[enemy].name} in this campaign.`;
  }
  const mine = captainJobs(book);
  if (mine.length >= MAX_JOBS) return `You can hold ${MAX_JOBS} jobs at once.`;
  if (bindsShip(offer.kind) && mine.some((j) => bindsShip(j.offer.kind)))
    return 'An escort, patrol or charter already ties up your ship.';
  return '';
}

export function title(offer: Offer) {
  const to = PORTS[offer.to].name;
  switch (offer.kind) {
    case 'courier':
      return `Parcel for ${to}`;
    case 'escort':
      return `Escort the ${offer.leadHull?.toLowerCase() ?? 'convoy'} ${offer.lead} to ${to}`;
    case 'patrol':
      return `Patrol the approaches to ${to}`;
    case 'bounty':
      return `Bounty on ${inSentence(SQUADRON_BY_ID.get(offer.crew)?.name ?? 'raider crew')}`;
    case 'charter':
      return `${FACTIONS[offer.client].name} charter: ${offer.legs?.length ?? 0} convoys to ${to}`;
    case 'runner':
      return `Run the blockade of ${to}`;
    case 'orders':
      return isStrike(offer) ? 'Join the strike on Pallas Freehold' : offer.incident ? `Stand by at ${to}` : `Picket duty at ${to}`;
    case 'smuggle':
      return `Run hot cargo to ${to}`;
    case 'ride':
      return `Ride with ${inSentence(SQUADRON_BY_ID.get(offer.crew)?.name ?? 'a crew')} off ${to}`;
    case 'front':
      return `Hold ${FRONTS[offer.front!].name} for ${FACTIONS[offer.client].short}`;
    case 'supply':
      return `Supplies for ${FACTIONS[offer.client].short} in ${FRONTS[offer.front!].name}`;
    case 'assault':
      return `Strike ${FACTIONS[enemyOf(offer.client as Side)].short}'s claim stations in ${FRONTS[offer.front!].name}`;
    case 'consign':
      return `Consignment for ${to}`;
    case 'hire':
      return `${FACTIONS[offer.client].short} charters a ${offer.leadHull!.toLowerCase()} at ${PORTS[offer.port].name}`;
  }
}

// ── Saving ───────────────────────────────────────────────────────────────

const finite = v.pipe(v.number(), v.finite());
const date = v.pipe(finite, v.minValue(2_400_000), v.maxValue(2_600_000));
const text = (max: number) => v.pipe(v.string(), v.maxLength(max));
const credits = v.pipe(finite, v.minValue(-1e7), v.maxValue(1e7));
const port = v.picklist(PORT_IDS);
const faction = v.picklist(FACTION_IDS);

const HULL = v.picklist(['Hauler', 'Courier', 'Tanker', 'Prospector', 'Bulk freighter', 'Liner'] as const);
const money = v.pipe(finite, v.minValue(0), v.maxValue(1e6));

const OfferSchema = v.object({
  id: text(80),
  kind: v.picklist(CONTRACT_KINDS),
  client: faction,
  port,
  to: port,
  posted: date,
  expires: date,
  deadline: date,
  days: v.pipe(finite, v.minValue(0), v.maxValue(60)),
  drive: v.pipe(finite, v.minValue(0), v.maxValue(3)),
  lead: text(40),
  leadHull: v.nullable(HULL),
  crew: text(40),
  pay: money,
  bonus: money,
  needs: v.pipe(finite, v.minValue(-100), v.maxValue(100)),
  danger: v.boolean(),
  legs: v.optional(
    v.pipe(
      v.array(v.object({ from: port, to: port, lead: text(40), leadHull: HULL, pay: money })),
      v.minLength(1),
      v.maxLength(3),
    ),
  ),
  incident: v.optional(text(80)),
  rank: v.optional(v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(2))),
  front: v.optional(v.picklist(FRONT_IDS)),
  campaign: v.optional(v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(1000))),
});

export const ContractBookSchema = v.object({
  jobs: v.pipe(
    v.array(
      v.pipe(
        v.object({
          offer: OfferSchema,
          ship: v.optional(text(40)),
          accepted: date,
          started: v.nullable(date),
          repelled: v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(1000)),
          leg: v.optional(v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(2))),
          due: v.optional(date),
          earned: v.optional(v.pipe(finite, v.minValue(-1e7), v.maxValue(1e7))),
        }),
        v.check((job) => (job.leg ?? 0) < (job.offer.legs?.length ?? 1), 'leg out of range'),
      ),
    ),
    v.maxLength(MAX_JOBS + FLEET_JOBS),
  ),
  results: v.pipe(
    v.array(
      v.object({
        id: text(80),
        kind: v.picklist(CONTRACT_KINDS),
        client: faction,
        title: text(120),
        jd: date,
        outcome: v.picklist(['completed', 'failed', 'abandoned', 'withdrawn']),
        credits,
        note: text(240),
      }),
    ),
    v.maxLength(RESULT_LIMIT),
  ),
  seen: v.pipe(v.array(text(80)), v.maxLength(SEEN_LIMIT)),
  duties: v.pipe(
    v.array(v.object({ port, from: date, until: date, strength: v.optional(v.pipe(finite, v.minValue(0), v.maxValue(20))) })),
    v.maxLength(DUTY_LIMIT),
  ),
  scattered: v.pipe(v.array(v.object({ crew: text(40), at: date })), v.maxLength(SCATTER_LIMIT)),
  rides: v.optional(
    v.pipe(
      v.array(
        v.object({
          crew: text(40),
          port,
          from: date,
          until: date,
          strength: v.optional(v.pipe(finite, v.minValue(0), v.maxValue(20))),
        }),
      ),
      v.maxLength(DUTY_LIMIT),
    ),
  ),
  war: v.optional(
    v.object({
      deeds: v.pipe(v.array(DeedSchema), v.maxLength(DEED_LIMIT)),
      paid: v.pipe(v.array(v.pipe(finite, v.integer(), v.minValue(0))), v.maxLength(20)),
    }),
  ),
  flown: v.optional(v.pipe(v.array(OutcomeSchema), v.maxLength(MAX_JOBS))),
});

/** Keep the book's histories within what a save may hold. */
export function trimBook(book: ContractBook): ContractBook {
  return {
    jobs: book.jobs,
    results: book.results.slice(-RESULT_LIMIT),
    seen: book.seen.slice(-SEEN_LIMIT),
    duties: book.duties.slice(-DUTY_LIMIT),
    scattered: book.scattered.slice(-SCATTER_LIMIT),
    rides: (book.rides ?? []).slice(-DUTY_LIMIT),
    ...(book.war ? { war: { deeds: book.war.deeds.slice(-DEED_LIMIT), paid: book.war.paid.slice(-20) } } : {}),
    ...(book.flown?.length ? { flown: book.flown.slice(-MAX_JOBS) } : {}),
  };
}

// ── The fleet's own work ──────────────────────────────────────────────────

/**
 * The ships of the captain's fleet fly safe work on their own: consignments
 * carried along their trade routes, and harbour charters, where a company
 * hires an idle ship by the day. The captain flies the risky work.
 */
export const isFleetWork = (offer: Offer) => offer.kind === 'consign' || offer.kind === 'hire';
/** A day at each stop along a route, on top of the flights. */
const STOP_DAYS = 1;
/** A harbour charter's day rate, as a share of what the hull costs. */
export const HIRE_RATE = 0.015;
const HIRE_HULLS: Hull[] = ['Hauler', 'Tanker', 'Bulk freighter'];
const BELT_PORTS: PortId[] = ['rheasilvia', 'psyche-deep', 'occator'];

export const captainJobs = (book: ContractBook | undefined) => (book?.jobs ?? []).filter((j) => !j.ship);
export const fleetJobs = (book: ContractBook | undefined) => (book?.jobs ?? []).filter((j) => !!j.ship);

/** One of the fleet's ships, as the jobs desk sees it. */
export interface FleetShip {
  id: string;
  name: string;
  hull: Class;
  dockedAt: PortId | null;
  /** Its trade route, if it has one: the stops in order, the one it is at or leaving, and when it leaves. */
  route: { stops: PortId[]; index: number; drive: number; paused: boolean; leaves: number } | null;
}

/**
 * When a ship on its route would reach `to`, flying the stops in order from
 * where it is docked, or null if the route never calls there.
 */
export function etaAlong(ship: FleetShip, to: PortId, jd: number): number | null {
  const r = ship.route;
  if (!r || r.paused || !ship.dockedAt) return null;
  let at = Math.max(jd, r.leaves);
  let here = ship.dockedAt;
  for (let k = 1; k <= r.stops.length; k++) {
    const next = r.stops[(r.index + k) % r.stops.length];
    if (next !== here) at += flightSeconds(rangeKm(here, next, at), r.drive) / DAY;
    if (next === to) return at;
    at += STOP_DAYS;
    here = next;
  }
  return null;
}

/**
 * The fleet's board at a port: a consignment for every other port with a
 * berth, slower and cheaper than a parcel, and a harbour charter for one
 * kind of hull.
 */
export function fleetBoard(port: PortId, jd: number): Offer[] {
  if (!hasBoard(port) || port === 'pallas-freehold') return [];
  const posters = POSTERS[port] ?? [];
  if (!posters.length) return [];
  const w = windowOf(jd);
  const posted = RAID_START_JD + w * BOARD_DAYS;
  const expires = posted + BOARD_DAYS;
  const roll = random(`fleet:${port}:${w}`);
  const offers: Offer[] = [];
  for (const to of PORT_IDS) {
    if (to === port || to === 'pallas-freehold') continue;
    const km = rangeKm(port, to, posted);
    offers.push({
      ...blank(port, posted, expires),
      id: `consign:${port}:${w}:${to}`,
      kind: 'consign',
      client: pick(roll, posters),
      to,
      deadline: expires + 2 * (flightSeconds(km, 1) / DAY) + 5,
      pay: round(150 + (500 * km) / AU_KM),
    });
  }
  const hulls: Hull[] = BELT_PORTS.includes(port) ? [...HIRE_HULLS, 'Prospector'] : HIRE_HULLS;
  const hull = pick(roll, hulls);
  const days = 10 + Math.floor(roll() * 16);
  offers.push({
    ...blank(port, posted, expires),
    id: `hire:${port}:${w}`,
    kind: 'hire',
    client: pick(roll, posters),
    to: port,
    deadline: expires,
    days,
    leadHull: hull,
    pay: round(days * hullPrice(hull) * HIRE_RATE),
  });
  return offers;
}

/** Why a ship of the fleet cannot take an offer, or '' if it can. */
export function cannotSend(offer: Offer, book: ContractBook, standing: Record<FactionId, number>, ship: FleetShip, jd: number) {
  if (book.seen.includes(offer.id) || book.jobs.some((j) => j.offer.id === offer.id)) return 'Already taken.';
  if (jd > offer.expires) return 'This offer has lapsed.';
  if (!isFleetWork(offer)) return 'Fly that one yourself.';
  if (ship.dockedAt !== offer.port) return `${ship.name} is not at ${PORTS[offer.port].name}.`;
  if (book.jobs.some((j) => j.ship === ship.id)) return `${ship.name} already has work.`;
  if (fleetJobs(book).length >= FLEET_JOBS) return `Your fleet can hold ${FLEET_JOBS} jobs at once.`;
  const client = FACTIONS[offer.client].name;
  const tier = standingTier(standing[offer.client]);
  if (tier === 'Hostile') return `${client} will not deal with you.`;
  if (offer.kind === 'hire') {
    if (tier === 'Wary') return `${client} only trusts you with parcels.`;
    if (ship.hull !== offer.leadHull) return `${client} wants a ${offer.leadHull!.toLowerCase()}.`;
    if (ship.route && !ship.route.paused) return `${ship.name} is running a route. Pause it first.`;
    return '';
  }
  if (!ship.route || ship.route.paused) return `${ship.name} has no route running.`;
  const eta = etaAlong(ship, offer.to, jd);
  if (eta === null) return `${ship.name}'s route does not call at ${PORTS[offer.to].name}.`;
  if (eta > offer.deadline) return `${ship.name} would reach ${PORTS[offer.to].name} too late.`;
  return '';
}
