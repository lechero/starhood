import type { CraftKind } from './ship';

// What the Uncharted game keeps beside the flight: one plain object, saved
// with her. Every rule is a function from one such object to the next, so a
// reload can never pay or charge twice.

export const DAY = 86_400;
export const HOUR = 3_600;

export const townIds = ['highport', 'shackleton', 'phobos-yard', 'occator'] as const;
export type TownId = (typeof townIds)[number];

export const goodsIds = [
  'machinery',
  'food',
  'propellant',
  'ice',
  'metals',
  'hydrate',
  'iron-nickel',
  'basalt',
  'pgm',
] as const;
export type GoodsId = (typeof goodsIds)[number];

export const placeIds = ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'] as const;
export type PlaceId = (typeof placeIds)[number];

export const stations = ['helm', 'tactical', 'operations', 'engineer'] as const;
export const berths = ['pilot', 'prospector', 'steward', 'gunner'] as const;
export type Station = (typeof stations)[number] | (typeof berths)[number];

export const lineIds = [
  'drive',
  'tanks',
  'provisions',
  'frame',
  'mounts',
  'reactor',
  'hold',
  'cabins',
  'cradles',
  'lines',
  'tooling',
  'bunker',
] as const;
export type LineId = (typeof lineIds)[number];
export type Tier = 0 | 1 | 2 | 3;

export const ledgerKinds = [
  'Fare',
  'Freight',
  'Trade',
  'Ore',
  'Fuel',
  'Provisions',
  'Wages',
  'Berth',
  'Repair',
  'Refit',
  'Craft',
  'Claim',
  'Toll',
  'Bar',
  'Papers',
] as const;
export type LedgerKind = (typeof ledgerKinds)[number];
export interface Row {
  at: number;
  kind: LedgerKind;
  text: string;
  amount: number;
}

export const fareIds = ['survey', 'clerk', 'miners', 'family', 'officer', 'nameless', 'engineers'] as const;
export type FareId = (typeof fareIds)[number];

/** Goods in the hold. A lot that belongs to a job is not hers to sell. */
export interface Lot {
  goods: GoodsId;
  pods: number;
  job?: string;
  /** What she paid for the lot, for the line that says what a sale made. */
  cost?: number;
}
export interface Party {
  job: string;
  kind: FareId;
  heads: number;
}

export interface Offer {
  id: string;
  title: string;
  client: string;
  from: TownId;
  to: TownId;
  pay: number;
  /** Days allowed from the day it is taken. */
  days: number;
  goods?: GoodsId;
  pods: number;
  party?: FareId;
  heads: number;
  /** Paid when it is taken, and taken off the pay. */
  advance?: number;
  /** One of the first assignments: on the board until it is taken. */
  first?: boolean;
}
export interface Job extends Offer {
  taken: number;
  loaded: boolean;
  /** What happened on the way that a party may mind. */
  fought?: boolean;
  called?: boolean;
}

export interface Mate {
  id: string;
  name: string;
  station: Station;
  skill: number;
  wage: number;
  /** What they have done toward the next point of skill. */
  work: number;
}
export interface Craft {
  kind: CraftKind;
  name: string;
  pack?: 'drill';
  /** Out at a site until then, digging. */
  away?: { site: string; since: number; until: number; pods: number; goods: GoodsId };
}
/** One call at a port, from the berth to casting off. */
export interface Call {
  town: TownId;
  since: number;
  berthPaid: boolean;
  rounds: number;
}
export interface Deed {
  site: string;
  day: number;
  price: number;
  /** Pods taken out so far. */
  taken: number;
  state: 'held' | 'empty';
}
export interface Assay {
  day: number;
  low: number;
  high: number;
  /** The price went up with the news. Buy before this day to pay the old one. */
  graceUntil?: number;
}
export interface Meeting {
  id: string;
  raider: string;
  at: number;
  toll: number;
  /** Their hull points, guns and drive, as the card reads them. */
  hull: number;
  dropped?: number;
}
export interface Work {
  item: string;
  count: number;
  until: number;
}
export type RumourKind = 'price' | 'job' | 'claim' | 'raider' | 'crew';
export interface Rumour {
  id: string;
  kind: RumourKind;
  text: string;
  town: TownId;
  heard: number;
  until: number;
}
export interface StoryState {
  chapter: number;
  /** Orders met, by id. */
  done: string[];
  began: number;
  /** The chapter whose card has been read. */
  read: number;
  /** Purse when the story began, for the ending card. */
  purse: number;
  /** The ending card has been shown. */
  ended?: boolean;
}
export interface Note {
  at: number;
  who?: string;
  text: string;
}

export interface Game {
  v: 1;
  seed: number;
  name: string;
  renamed: number;
  /** The voyage clock the running costs are settled to, in seconds. */
  at: number;
  /** The Julian date when that clock read nothing: what turns the clock into a date on the chart. */
  epoch?: number;
  purse: number;
  /** Wages earned and not yet paid. */
  owed: number;
  ledger: Row[];
  /** Provisions aboard, in days for one head. */
  provisions: number;
  short: boolean;
  hull: number;
  hold: Lot[];
  cabins: Party[];
  jobs: Job[];
  /** First assignments already taken, so the board does not offer them again. */
  taken: string[];
  call?: Call;
  /** Work that keeps her at the berth: loading, a repair, a refit. */
  busy?: { until: number; what: string };
  /** What each exchange asked on the day she last saw it. */
  seen: Partial<Record<TownId, { day: number; prices: Partial<Record<GoodsId, number>> }>>;
  /** Pods she has sold (plus) or bought (minus) at a port, and when: it moves the price. */
  glut: Partial<Record<TownId, Partial<Record<GoodsId, { pods: number; at: number }>>>>;
  crew: Mate[];
  /** Hires she let go, by the port where they went ashore. */
  ashore: Partial<Record<TownId, string[]>>;
  upgrades: Partial<Record<LineId, Tier>>;
  craft: Craft[];
  bench: { queue: Work[]; stock: Partial<Record<GoodsId, number>>; patches: number; decoys: number; belts: number };
  deeds: Deed[];
  assays: Record<string, Assay>;
  meeting?: Meeting;
  /** She was brought to 10 hull points on this crossing: a tug brings her in, and the fee is booked at the berth. */
  towed?: boolean;
  /** Hours of mending owed at the next berth for what broke under way. */
  mend?: number;
  /** The last day a meeting was drawn for, and how many there have been. */
  raids: { day: number; met: number; au?: number };
  story: StoryState | null;
  rumours: Rumour[];
  log: Note[];
  tally: {
    crossings: number;
    deals: number;
    meetings: number;
    mended: number;
    made: number;
    dug: number;
    oreSold: number;
    shuttleRuns: number;
    refits: number;
    visited: TownId[];
    ashore: number;
    places: PlaceId[];
    /** Times she has left a berth. */
    casts: number;
    /** Worlds without a town where she has lain. */
    far: string[];
  };
  /** A signal on the way that waits for an answer. */
  signal?: { id: string; at: number };
  /** Favours owed to her, by who owes them. */
  favours: string[];
  /** Where the deck last said she was, and what was in her tank. */
  world?: string;
  inPort?: boolean;
  fuel?: number;
}

/** What an action answers: the game after it and a word about it, or why not. */
export type Did = { game: Game; say?: string } | { no: string };
export const did = (game: Game, say?: string): Did => ({ game, say });
export const no = (reason: string): Did => ({ no: reason });
export const refused = (d: Did): d is { no: string } => 'no' in d;

/** A number between 0 and 1 that is the same for the same words, always. */
export function roll(...parts: (string | number)[]) {
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export const pick = <T>(list: readonly T[], ...seed: (string | number)[]): T =>
  list[Math.floor(roll(...seed) * list.length)];
export const dayOf = (at: number) => Math.floor(at / DAY);
export const cr = (n: number) => Math.round(n).toLocaleString('en-US') + ' cr';
/** A count of days in words: 1 day, 27 days. */
export const daysOf = (n: number) => n + (n === 1 ? ' day' : ' days');
