import type { FuelBook } from './fuel-types';
import type { Cradle } from './fab-types';
import type { HullId } from './old-hulls';
import type { GoodsId, TownId } from './types';

// What the save keeps of the company: its account, its ships on lines, the
// galleries of its bases and the order book of the Ring. Only shapes here, so
// that `types.ts` can name them without a circle. The rules are in
// `company.ts`, `lines.ts`, `bays.ts` and `ring-orders.ts`.

export type Stock = Partial<Record<GoodsId, number>>;

// ── Lines ──────────────────────────────────────────────────────────────

/** A stop that is chosen when she sails: the port that pays most for the days it takes. */
export const BEST = 'best';
/** What she loads at a stop, in this order, as far as it fits. */
export const loadKinds = ['needs', 'ring', 'makes', 'trade'] as const;
export type Load = (typeof loadKinds)[number] | GoodsId;
export interface Stop {
  /** A port, a claim of ours, or `BEST`. */
  at: string;
  loads: Load[];
  /** Only at Highport: the Ring gets what it still wants before the exchange does. */
  ring?: boolean;
}
export interface Cargo {
  goods: GoodsId;
  pods: number;
  /** What the company paid for it. */
  cost: number;
  /** The base it is meant for. Nobody sells it on the way. */
  for?: string;
  /** The port it was bought at, which does not get it back. */
  from?: string;
  /** It hangs in the net of a tug, and not in her hold. */
  net?: boolean;
}
/** Who is aboard a liner, and what each of them pays at the end of the trip. */
export interface Guests { n: number; fare: number }
export interface Line {
  /** The old ship that flies it. */
  ship: string;
  stops: Stop[];
  /** The stop she is bound for, where that turned out to be, and when she gets there. */
  next: number;
  to: string;
  due: number;
  /** Where she came from, and when she cast off. */
  from: string;
  left: number;
  cargo: Cargo[];
  guests?: Guests;
  /** What this trip costs. Her crew and the fuel are paid when she comes in. A ship with a still flies on so many pods of her ice. `spared` is what fuel of our own would have cost, and `t` the tonnes of it that came out of a tank. */
  bill?: { wages: number; fuel: number; ice?: number; spared?: number; t?: number };
  since: number;
  /** Times round the loop, what this one has brought in so far, and when it began. */
  loops: number;
  sum: number;
  began: number;
  /** The last whole loop. */
  last?: { cr: number; days: number };
  /** A cutter flies with her: nobody raids her. */
  escort?: boolean;
  /** She stays at the next stop until she is called. */
  rest?: boolean;
  /** She lies still because of that. */
  laid?: boolean;
  /** She waits here for the rest of her convoy: since when, and when she is ready. */
  muster?: { since: number; ready: number };
}

// ── Convoys ────────────────────────────────────────────────────────────

export const guardIds = ['cutter', 'patrol'] as const;
export type Guard = (typeof guardIds)[number];
/** What a convoy does when raiders come and nobody tells it otherwise. */
export const standings = ['pay', 'run', 'fight'] as const;
export type Standing = (typeof standings)[number];
export interface ConvoyRaid {
  id: string;
  /** Who it is, with how many ships, and what they want. */
  crew: string;
  ships: number;
  toll: number;
  /** When they come alongside, and until when they wait for a word. */
  at: number;
  until: number;
  asked?: boolean;
}
/** Ships of ours that fly one loop together. */
export interface Convoy {
  id: string;
  name: string;
  /** The one in front first. */
  ships: string[];
  guard?: Guard;
  standing: Standing;
  /** The captain in front decides, and asks nobody. */
  trust?: boolean;
  since: number;
  /** Windfall leads them on this leg: until when they wait for her, and when she is there. */
  ours?: { until: number; arrival?: number };
  /** They have gathered, and cast off together from then on. */
  formed?: boolean;
  /** The leg they are on. */
  lane?: { from: string; to: string; left: number; due: number };
  raid?: ConvoyRaid;
  /** Nobody tries them again before this moment. */
  shy?: number;
  /** Legs flown together, raids that took nothing, and pods that were lost. */
  legs: number;
  held: number;
  lost: number;
}

// ── Bases ──────────────────────────────────────────────────────────────

export const bayIds = ['sun', 'reactor', 'habitat', 'greenhouse', 'drill', 'still', 'smelter', 'kiln', 'workshop', 'slip', 'glassworks', 'cracker', 'furnace', 'sheetmill', 'toolshop', 'vats', 'frameshop', 'droneshop', 'massdriver', 'deepbore', 'refinery', 'tankfarm', 'separator', 'crystals', 'chipworks'] as const;
export type BayId = (typeof bayIds)[number];
export interface Bay {
  id: BayId;
  since: number;
  /** When it is cut. Left out while its parts are still on their way. */
  ready?: number;
  /** The share of a full day it ran yesterday. */
  ran?: number;
  /** It stands still until it is told to go on. */
  rest?: boolean;
  /** How often it was enlarged. Left out: as it was first cut. */
  level?: 1 | 2;
  /** It is to be enlarged, and when that is done. Without a day the parts are still on their way. */
  more?: { ready?: number };
  /** What a mass driver is aimed at. Left out: the port, which buys what comes in. */
  aim?: 'ships';
  /** What it threw yesterday, and what the port paid for it. */
  threw?: { pods: number; cr: number };
  /** A refinery that presses fuel pellets, and makes no propellant. */
  press?: boolean;
  /** What a tank farm asks of ships that are not ours. Left out: a fair price. */
  fee?: (typeof farmFees)[number];
}
/** Cheap brings more ships, dear leaves more for each tonne, and shut keeps all of it for our own. */
export const farmFees = ['cheap', 'dear', 'shut'] as const;
/** What keeps a base from a full day's work. */
export const wants = ['power', 'people', 'food', 'filters', 'cells'] as const;
export type Want = (typeof wants)[number];
export interface Gallery {
  bays: Bay[];
  store: Stock;
  /** What was short yesterday. */
  short?: Want[];
  /** A ship on the slip, and when she is done. One without a class is an Ox. */
  hull?: { name: string; ready: number; hull?: HullId; light?: boolean };
  /** The class the slip builds next, if it is not an Ox. */
  keel?: HullId;
  name?: string;
  /** What the base lays down for somebody else. */
  cradle?: Cradle;
  /** The slip builds in titanium. */
  light?: boolean;
}

// ── The company ────────────────────────────────────────────────────────

export const sums = ['sold', 'fares', 'tugs', 'hire', 'docking', 'ring', 'contracts', 'bought', 'wages', 'fuel', 'yard', 'lost', 'pumps', 'tanks', 'tolls', 'spared'] as const;
export type Sum = (typeof sums)[number];
export interface Week extends Partial<Record<Sum, number>> {
  n: number;
}
export interface News {
  at: number;
  text: string;
  /** What to open for it: a ship or a base. */
  about?: string;
}
export interface Company {
  name: string;
  since: number;
  account: number;
  /** Whole days of the clock that are reckoned. */
  day: number;
  lines: Line[];
  /** The newest last, a dozen kept. */
  weeks: Week[];
  news: News[];
  /** For each port a liner of ours has called at, when its departure hall would have been empty. */
  halls?: Partial<Record<TownId, number>>;
  /** Pods of our own make that were sold, and people who moved in. */
  made: number;
  /** The fuel business: our tanks at the ports, and what we promised to bring. */
  fuel?: FuelBook;
  convoys?: Convoy[];
}
/** What the Ring has had of the stage that is open. */
export interface RingBook {
  stage: number;
  given: Stock;
  pods: number;
}

// ── The stars ──────────────────────────────────────────────────────────

/** Where a mirror of the Far Glass can hang. */
export const mirrorSites = ['home', 'belt', 'deep'] as const;
export type MirrorSite = (typeof mirrorSites)[number];
export const probeKinds = ['needle', 'kite'] as const;
export type ProbeKind = (typeof probeKinds)[number];
export const airs = ['none', 'thick', 'air'] as const;
export const waters = ['dry', 'ice', 'sea'] as const;
/** What we found out about a star. */
export interface StarFile {
  /** The planet we looked at closely, by its place in the list of `planetsAt`. */
  planet?: number;
  air?: (typeof airs)[number];
  water?: (typeof waters)[number];
  /** Told to everybody, or kept. And what it is called since. */
  told?: 'all' | 'own';
  name?: string;
}
/** What is being built at Highport, one thing at a time. */
export type StarJob = { given: Stock } & ({ kind: 'mirror'; at: MirrorSite } | { kind: 'probe'; probe: ProbeKind; star: string } | { kind: 'keel'; name: string });
export interface StarBook {
  /** The mirrors, and when each is in its place. */
  mirrors: { at: MirrorSite; ready: number }[];
  job?: StarJob;
  /** Where the glass is pointed, and until when. With a planet it looks at that one alone. */
  look?: { star: string; planet?: number; since: number; until: number };
  known: Record<string, StarFile>;
  probe?: { kind: ProbeKind; star: string; since: number };
  keel?: { name: string; since: number };
}
