// Contracts: paid work for a free captain. Escort a freighter into a port
// raiders are working, patrol a port's approaches, hunt a crew for its
// bounty, or carry a parcel against the clock. Trade is one way to earn;
// this is the other.
//
// A port's board is a function of the port, a three-day posting window and
// what is known about the raiders then, so every captain in that Sol sees
// the same jobs, and nobody can fish for a better board by reloading.
import * as v from 'valibot';

import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { Class } from '../flight/registry';
import { FACTIONS, FACTION_IDS, type FactionId, type Relations } from './factions';
import { SQUADRON_BY_ID, flightSeconds, inSentence } from './forces';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { pick, random } from './random';
import { MERCHANT_NAMES, RAID_START_JD, type Raid, squadronStrength } from './raids';
import { livingSol } from './system';

export const CONTRACT_KINDS = ['courier', 'escort', 'patrol', 'bounty'] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];

/** A board is posted every three days and stays up until the next one. */
export const BOARD_DAYS = 3;
/** Jobs a captain can hold at once. */
export const MAX_JOBS = 3;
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

/** Escorts and patrols tie up the ship: one of them at a time. */
export const bindsShip = (kind: ContractKind) => kind === 'escort' || kind === 'patrol';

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
}

export interface Job {
  offer: Offer;
  accepted: number;
  /** Escort: left with the convoy. Patrol: went on station. */
  started: number | null;
  /** Patrol: raids beaten off on your watch. */
  repelled: number;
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
  /** When the captain was on patrol where. */
  duties: { port: PortId; from: number; until: number }[];
  /** Crews the captain's hunts drove off. */
  scattered: { crew: string; at: number }[];
}

export const RESULT_LIMIT = 30;
const SEEN_LIMIT = 80;
const DUTY_LIMIT = 40;
const SCATTER_LIMIT = 20;

export const emptyBook = (): ContractBook => ({ jobs: [], results: [], seen: [], duties: [], scattered: [] });

/** The effects of a captain's work on the raids. */
export const raidEffects = (book: ContractBook | undefined, relations: Relations) => ({
  relations,
  duties: book?.duties ?? [],
  scattered: book?.scattered ?? [],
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

export const hasBoard = (port: PortId) => PORTS[port].services.includes('contracts');

// ── Boards ───────────────────────────────────────────────────────────────

const round = (credits: number, to = 50) => Math.round(credits / to) * to;
const windowOf = (jd: number) => Math.floor((jd - RAID_START_JD) / BOARD_DAYS);

/** What a board needs to know about the world when it is posted. */
export interface Intel {
  /** Crews that struck lately, by crew id, with their latest raid. */
  reported: Map<string, Raid>;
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

/** The board at a port at `jd`. Bounties are the same on every board that has them. */
export function board(port: PortId, jd: number, intel: Intel): Offer[] {
  if (!hasBoard(port)) return [];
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
    const pay = round((500 + (700 * km) / AU_KM) * (danger ? 2 : 1));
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
    const days = 4 + Math.floor(roll() * 5);
    offers.push({
      ...base,
      id: `patrol:${port}:${w}`,
      kind: 'patrol',
      client: p.client,
      to: p.site,
      deadline: expires + 1.5 * transit,
      days,
      pay: round(days * (danger ? 450 : 250)),
      bonus: 900,
      danger,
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
  return offers;
}

// ── Taking work ──────────────────────────────────────────────────────────

/** Why a captain cannot take an offer now, or '' when they can. */
export function cannotTake(
  offer: Offer,
  book: ContractBook,
  standing: Record<FactionId, number>,
  docked: PortId | null,
  jd: number,
) {
  if (book.seen.includes(offer.id) || book.jobs.some((j) => j.offer.id === offer.id)) return 'Already taken.';
  if (jd > offer.expires) return 'This offer has lapsed.';
  if (!docked) return 'Dock to sign a contract.';
  if (offer.kind !== 'bounty' && docked !== offer.port) return `Sign at ${PORTS[offer.port].name}.`;
  if (standing[offer.client] < offer.needs) return `${FACTIONS[offer.client].name} wants Trusted standing first.`;
  if (book.jobs.length >= MAX_JOBS) return `You can hold ${MAX_JOBS} jobs at once.`;
  if (bindsShip(offer.kind) && book.jobs.some((j) => bindsShip(j.offer.kind)))
    return 'An escort or a patrol already ties up your ship.';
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
  }
}

// ── Saving ───────────────────────────────────────────────────────────────

const finite = v.pipe(v.number(), v.finite());
const date = v.pipe(finite, v.minValue(2_400_000), v.maxValue(2_600_000));
const text = (max: number) => v.pipe(v.string(), v.maxLength(max));
const credits = v.pipe(finite, v.minValue(-1e7), v.maxValue(1e7));
const port = v.picklist(PORT_IDS);
const faction = v.picklist(FACTION_IDS);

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
  leadHull: v.nullable(v.picklist(['Hauler', 'Courier', 'Tanker', 'Prospector', 'Bulk freighter', 'Liner'] as const)),
  crew: text(40),
  pay: v.pipe(finite, v.minValue(0), v.maxValue(1e6)),
  bonus: v.pipe(finite, v.minValue(0), v.maxValue(1e6)),
  needs: v.pipe(finite, v.minValue(-100), v.maxValue(100)),
  danger: v.boolean(),
});

export const ContractBookSchema = v.object({
  jobs: v.pipe(
    v.array(
      v.object({
        offer: OfferSchema,
        accepted: date,
        started: v.nullable(date),
        repelled: v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(1000)),
      }),
    ),
    v.maxLength(MAX_JOBS),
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
  duties: v.pipe(v.array(v.object({ port, from: date, until: date })), v.maxLength(DUTY_LIMIT)),
  scattered: v.pipe(v.array(v.object({ crew: text(40), at: date })), v.maxLength(SCATTER_LIMIT)),
});

/** Keep the book's histories within what a save may hold. */
export function trimBook(book: ContractBook): ContractBook {
  return {
    jobs: book.jobs,
    results: book.results.slice(-RESULT_LIMIT),
    seen: book.seen.slice(-SEEN_LIMIT),
    duties: book.duties.slice(-DUTY_LIMIT),
    scattered: book.scattered.slice(-SCATTER_LIMIT),
  };
}
