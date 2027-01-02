import type { CometId, SkyPart } from '../flight/comets';
import type { Company, Gallery, RingBook, StarBook } from './company-types';
import type { Reservation } from './convoys';
import type { Drill, Side } from './drill-types';
import type { Trial } from './labs';
import type { OldShip } from './old-hulls';
import type { OwnerId } from './owners';
import type { Powers } from './powers-types';
import type { CraftKind } from './ship';

// What the Uncharted game keeps beside the flight: one plain object, saved
// with her. Every rule is a function from one such object to the next, so a
// reload can never pay or charge twice.

export const DAY = 86_400;
export const HOUR = 3_600;

/** The four ports of the first release: where the story plays, and where crew are hired. */
export const firstTownIds = ['highport', 'shackleton', 'phobos-yard', 'occator'] as const;
/** Every port she can call at. The ids are those of the world's own list (`src/lib/world/ports.ts`). */
export const townIds = [...firstTownIds, 'ishtar', 'terminator', 'rheasilvia', 'psyche-deep', 'pallas-freehold', 'callisto', 'titan', 'titania', 'triton', 'pluto'] as const;
/** The five that came after: none has a shipyard. */
export const furtherTownIds = ['ishtar', 'terminator', 'rheasilvia', 'psyche-deep', 'pallas-freehold'] as const satisfies readonly (typeof townIds)[number][];
export type TownId = (typeof townIds)[number];
/** The five beyond the belt, from Jupiter out. They are this game's alone: the world's own list does not have them. */
export const farTownIds = ['callisto', 'titan', 'titania', 'triton', 'pluto'] as const satisfies readonly TownId[];
export type FarTownId = (typeof farTownIds)[number];
export type NearTownId = Exclude<TownId, FarTownId>;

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
  'optics',
  'electronics',
  'ceramics',
  'filters',
  'cells',
  'ammonia',
  'tar',
  'cobalt',
  'pallasite',
  'deuterium',
  // What the plants of a base make out of what other plants made.
  'glass',
  'plastics',
  'alloy',
  'sheet',
  'bits',
  'medicine',
  'sections',
  'drones',
  // What only the worlds beyond the belt have.
  'helium3',
  'nitrogen',
  'tholin',
  'comet-ice',
  // What lies in the ground of moons. A refinery runs on methane as well.
  'ilmenite',
  'sulfur',
  'methane',
  // What a refinery leaves beside propellant, and what it presses for the fast drives.
  'oxygen',
  'reactor-fuel',
  // What comes out of black sand and of a melt of basalt.
  'titanium',
  'silicon',
] as const;
export type GoodsId = (typeof goodsIds)[number];

export const placeIds = ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'] as const;
export type PlaceId = (typeof placeIds)[number];

export const stations = ['helm', 'tactical', 'operations', 'engineer'] as const;
export const berths = ['pilot', 'prospector', 'steward', 'gunner'] as const;
export type Station = (typeof stations)[number] | (typeof berths)[number];

/** What the engineer looks after, from the bells forward. */
export const systemIds = ['drive', 'reactor', 'radiators', 'pumps', 'arm', 'air'] as const;
export type SystemId = (typeof systemIds)[number];
/** What she can build into the ship herself, in the order of her list. */
export const workIds = ['collar', 'jigs', 'crawler', 'trolley', 'store', 'loop', 'mounts'] as const;
export type WorkId = (typeof workIds)[number];
/** How far the tale of the hum has come. A part that ends in a question waits for the captain. */
export const humParts = ['heard', 'opening', 'crack', 'quiet', 'sent', 'answer', 'told'] as const;
export type HumPart = (typeof humParts)[number];

/** What can stand on her drive mounts: the pair she was built with, and the five a yard sells. */
export const engineIds = ['twins', 'lantern', 'hotfoot', 'hush', 'torch', 'bonfire'] as const;
export type EngineId = (typeof engineIds)[number];
/** Left out: she flies on the pair she was built with and has never owned another. */
export interface EngineShed {
  fitted: EngineId;
  /** Every engine that is hers, the fitted one among them. The yards keep the rest. */
  owned: EngineId[];
  /** Kilograms burned on the pod of heavy ice or helium-3 that is in the burner now. */
  burnt?: number;
  /** The captain keeps the heavy ice or the helium-3 for sale: the engine runs plain. */
  plain?: boolean;
  /** How many steps each has been worked up. Left out: as it was bought. */
  marks?: Partial<Record<EngineId, number>>;
}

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
  'computer',
  'cooling',
  'sickbay',
  'arm',
] as const;
export type LineId = (typeof lineIds)[number];
/** The fourth is one of a kind, and few lines have it: see `late` in `upgrades.ts`. */
export type Tier = 0 | 1 | 2 | 3 | 4;

export const ledgerKinds = [
  'Fare',
  'Freight',
  'Shuttle',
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
  'Escort',
  'Toll',
  'Bar',
  'Papers',
  'Science',
  'Fleet',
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
  /** When set, to is the orbital region. Only this ship can sign for delivery. */
  recipient?: string;
  /** A captain who commissioned this delivery, including jobs paid ashore. */
  issuer?: string;
  priority?: boolean;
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
  /** The captain of a docked ship who could not carry it and passed it on. */
  passedOn?: string;
  /** Put down when it is taken, and paid back with the pay. */
  bond?: number;
  /** A load too big for one ship. The pay is what is left for us when the partners have had their shares. */
  joint?: Joint;
}
/** A docked ship that flies with us on a joint contract, and what they were promised. */
export interface Partner {
  id: string;
  name: string;
  ship: string;
  pods: number;
  guns: number;
  share: number;
}
export interface Joint {
  /** The station where it was signed: the partners wait at its berths until we cast off. */
  station: string;
  /** The whole load and the whole price, for everybody together. */
  pods: number;
  price: number;
  partners: Partner[];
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
  /** Out until then: digging at a site, or on an errand. A survey is of a region, a core is of a rock. */
  away?: { site: string; since: number; until: number; pods: number; goods: GoodsId; pilot?: string; task?: Errand };
}
export const errands = ['survey', 'core'] as const;
export type Errand = (typeof errands)[number];
/** A rock her own crew found: when, whether it has been cored, and the signs on it her drones have listened at. */
export interface Find {
  id: string;
  day: number;
  cored?: boolean;
  sounded?: number[];
}
/** Her prospector drones while they stand on a rock, each on a sign. */
export interface Sounding {
  rock: string;
  spots: number[];
  since: number;
  until: number;
}
export interface Prospects {
  /** Rocks looked at so far, by region. */
  seen: Record<string, number>;
  finds: Find[];
  drones?: Sounding;
}
export const lookKinds = ['heat', 'radar', 'climb'] as const;
/** The three ways to look for a cluster: see `belt-scout.ts`. */
export type LookKind = (typeof lookKinds)[number];
/** What she knows of the long belt, and who went out on the strength of it. */
export interface BeltLog {
  /** Looks taken at each reach, by kind, and the times she only passed it. */
  looks: Record<string, Partial<Record<LookKind | 'pass', number>>>;
  /** The look that is being taken now. */
  look?: { kind: LookKind; reach: string; since: number; until: number };
  /** Clusters that are settled: on her chart, or proved to be dust. */
  found: string[];
  /** Clusters an old miner told her about. */
  tips: string[];
  /** Charts she sold: who bought, when, and for how much. */
  sold: Record<string, { to: OwnerId | 'register'; day: number; cr: number }>;
  /** Fuel tenders that go out to a reach, and the moment each is there. */
  tenders: Record<string, { owner: OwnerId; from: number; ours?: boolean; crates?: number }>;
  /** The place in the belt she cast off from, while she is under way. */
  from?: string;
}
/** What the company does about comets: who listens, and who is out after one. */
export interface CometLog {
  /** Listening posts, and the moment each is in its place. */
  posts: { part: SkyPart; from: number }[];
  chase?: Chase;
  /** How many were stopped, and how many of the crews came home with less. */
  stopped: number;
}
export const engineWays = ['steam', 'torch'] as const;
export const routeWays = ['straight', 'sun'] as const;
export const mishapIds = ['crack', 'spin', 'offer', 'pay', 'jet'] as const;
export type MishapId = (typeof mishapIds)[number];
/** A gang that is out after a comet. */
export interface Chase {
  comet: CometId;
  /** `out`: on its way there. `met`: it stands on the ice and asks what now. `haul`: the comet is being stopped. */
  step: 'out' | 'met' | 'haul';
  since: number;
  /** When this step ends. For `met` it is how long the gang waits for an answer. */
  due: number;
  /** Somebody else was there first. */
  owner?: OwnerId;
  engine?: (typeof engineWays)[number];
  route?: (typeof routeWays)[number];
  place?: string;
  /** The part of it that is boiled away by the end. */
  lost?: number;
  /** When each thing that goes wrong does so, and how long the gang waits for a word. */
  ahead?: { id: MishapId; at: number }[];
  ask?: { id: MishapId; until: number };
  spent: number;
}
/** One call at a port, from the berth to casting off. */
export interface Call {
  /** The captain used the port launch while the ship's boat was unavailable. */
  portLaunch?: boolean;
  town: TownId;
  since: number;
  berthPaid: boolean;
  rounds: number;
}
/** What can be added to an outpost: a second drill, a bigger bunker, a beacon. */
export const outpostWorks = ['drill', 'bunker', 'beacon', 'tug'] as const;
export type OutpostWork = (typeof outpostWorks)[number];
/** A drill and a bunker left on a claim. It digs while she is away, in pods. */
export interface Outpost {
  /** The second it stands and begins to dig. */
  ready: number;
  /** Whole pods in the bunker, and the second they are reckoned to. */
  pods: number;
  at: number;
  works: OutpostWork[];
  /** A cutter is posted over it until this second. */
  guardUntil?: number;
  /** The last window jumpers were drawn for. */
  seen: number;
  tug?: Tug;
  /** What the captain has told the drill, and what came of it. Left out: it digs as it always did. */
  drill?: Drill;
  /** Ore of another kind, in a rack beside the bunker. */
  side?: Side;
}
/** A tug on the ore run of an outpost, and what she sold that is not paid out yet. */
export interface Tug {
  /** The second she took up the run, and the second she leaves next. */
  since: number;
  next: number;
  /** Pods sold and credits earned since the last payday, and when that was. */
  pods: number;
  cr: number;
  paid?: number;
  /** The captain keeps the ore for now: she stays down. */
  rest?: boolean;
}
/** Jumpers bound for a claim: the warning, and the second they arrive. */
export interface Jump {
  id: string;
  site: string;
  /** The raider crew that comes. */
  crew: string;
  warned: number;
  due: number;
  /** She lay there when they came, and the meeting was opened. */
  met?: boolean;
  /** The captain has said to let them have it. */
  left?: boolean;
  /** How it ended, and the pods they took. */
  end?: 'guarded' | 'driven' | 'paid' | 'lost' | 'nothing';
  lost?: number;
}
export const roomIds = ['shaft', 'vault', 'quarters', 'dock', 'watch'] as const;
export type RoomId = (typeof roomIds)[number];
/** Rooms cut into a rock under its rig, in the order they were begun. */
export interface Base {
  rooms: { id: RoomId; since: number; ready: number }[];
  /** How many of them are open and reckoned with. */
  cut: number;
}
export interface Deed {
  site: string;
  day: number;
  /** The second it was signed, for the date on the paper. A deed from an older save has only its day. */
  at?: number;
  price: number;
  /** Pods taken out so far. */
  taken: number;
  state: 'held' | 'empty';
  /** Bought where nobody checks a paper: no registrar has a record of it. */
  loose?: boolean;
  outpost?: Outpost;
  base?: Base;
  /** Bays off the shaft, and what lies in store there. */
  gallery?: Gallery;
}
export interface Assay {
  day: number;
  low: number;
  high: number;
  /** The price went up with the news. Buy before this day to pay the old one. */
  graceUntil?: number;
}
export interface DistressRoute {
  channel: 'guard' | 'navy';
  force: string;
  ship: string;
  port: string;
  reply: number;
  arrival: number;
  chance: number;
  /** A direct call to a pair already on the lane. Absent for station radio. */
  patrol?: { wing: string; distance: number };
}
/** One saved tactical turn. The crossing clock stays held while orders are given. */
export interface Skirmish {
  patrolHit?: number;
  drift?: { offset: number; speed: number; charges: number };
  distress?: DistressRoute & { sent: number };
  escape?: 'slipped' | 'warned' | 'rescued';
  turn: number;
  elapsed: number;
  distance: number;
  hull: number;
  startedHull: number;
  droneAt?: number;
  pulseUntil?: number;
  volley: 'ready' | 'incoming' | 'spent';
  shot: boolean;
  log: string[];
}

export interface Meeting {
  early?: boolean;
  /** Nitrogen charges a hunt left in the bottle. Absent: both. */
  jets?: number;
  /** We read their plume on the way in and know who it is. */
  known?: boolean;
  skirmish?: Skirmish;
  id: string;
  raider: string;
  at: number;
  toll: number;
  /** Their hull points, guns and drive, as the card reads them. */
  hull: number;
  dropped?: number;
  /** They have come for the bunker of this claim, and she lies beside it. */
  site?: string;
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
  lead?: 'ship' | 'port';
  /** Chart key for a fleet vessel or the id of the port mentioned. */
  target?: string;
  /** A private introduction guarantees an extra margin on this buyer's bid. */
  premium?: GoodsId;
  source?: string;
  text: string;
  town: TownId;
  heard: number;
  until: number;
}
export const hailKinds = ['distress', 'urgent', 'trade'] as const;
export type HailKind = (typeof hailKinds)[number];
export interface Hail {
  from: string;
  kind: HailKind;
  at: number;
  accepted?: boolean;
}

export interface CaptainMemory {
  hailed?: { at: number; kind: HailKind; trust: number };
  rescues?: number;
  trust: number;
  pods: number;
  deliveries: number;
  tradeUntil: number;
  tradePoints: number;
  last: string;
  at: number;
}

/** Partners of a joint contract at the berths of the far end. They stay a few days, and then fly home. */
export interface Moored {
  station: string;
  since: number;
  /** When they cast off, once they have their shares. */
  until: number;
  /** The end of their run each of them flies back to, and when they dock there. */
  ships: { id: string; to: string; docks: number }[];
}
/** What the captain of a docked ship remembers of us. A stay has a number of its own, so nothing is given twice in one. */
export interface VisitorMemory {
  trust: number;
  at: number;
  /** Cargo we took over and joint contracts we brought in. */
  runs: number;
  contracts: number;
  /** The stay when we last stood them a drink, heard their news, or took over their cargo. */
  drink?: number;
  news?: number;
  relay?: number;
}

/** What Engineering has in hand: one system put right, something built, or the coupling opened up. */
export interface EngineJob {
  kind: 'service' | 'work' | 'look';
  of: SystemId | WorkId;
  since: number;
  until: number;
  /** What it took out of the bunker, given back if it is set down. */
  took?: Partial<Record<GoodsId, number>>;
}
export interface Engineering {
  /** How worn each system is, 0 to 100. Left out: as new. */
  wear: Partial<Record<SystemId, number>>;
  /** Systems that gave way and are only lashed up, until the hours are worked off. */
  lashed?: SystemId[];
  job?: EngineJob;
  built: WorkId[];
  /** `read`: the captain has heard this part of it. */
  hum?: { part: HumPart; at: number; way?: 'open' | 'sold'; read?: boolean };
  /** When she last left a berth. */
  left?: number;
  /** Pods aboard when last counted: every one that came or went was lifted by the arm. */
  pods?: number;
  /** The captain has been aft. */
  seen?: boolean;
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
  /** The sum after the first claim has been shown. */
  ended?: boolean;
  /** The last page has been read. */
  whole?: boolean;
  /** Which telling of the story the chapter numbers belong to: in the second the base is the seventh. */
  script?: number;
}
export interface Note {
  at: number;
  who?: string;
  text: string;
}

export interface ShuttleTrip {
  cradle: number;
  /** The ship's regular watch flies one boat without a specialist. */
  pilot?: string;
  since: number;
  until: number;
  kind: 'Fare' | 'Freight';
  route: string;
  load: string;
  gross: number;
  fuel: number;
  /** Older postings only saved the two names in route. */
  manifest?: Manifest;
  /** It began where the boat had just unloaded, without a stop in the cradle. */
  linked?: boolean;
  /** The boat went straight on to another load, and never came home from this one. */
  onward?: boolean;
}
/** Who and what a shuttle carries. `captain` is whoever asked for the run: a captain in orbit, one at a berth, or a station. */
export interface Manifest {
  captain: string;
  /** Out of the captain's ship, or out to her. */
  inbound: boolean;
  heads: number;
  pods: number;
  /** The two places the boat calls at, by their chart keys. A port's own runs leave them out: they go between the captain and our berth. */
  from?: string;
  to?: string;
  /** A lot flown in parts: this flight, and how many there are. The client thanks us for the last one. */
  part?: number;
  parts?: number;
}
/** A run that is booked and not yet sent. It leaves by itself as soon as a boat and a pilot are free. */
export interface PlannedRun {
  /** The posting: one daily run of a port, or one lift of an orbit. */
  slot: string;
  /** The game day whose board it stands on. */
  posted: number;
  town: TownId;
  kind: ShuttleTrip['kind'];
  route: string;
  load: string;
  gross: number;
  fuel: number;
  /** Hours there and back for a Wren with the watch at the stick. */
  hours: number;
  manifest: Manifest;
  /** The captain's order that the pods count against. */
  order?: string;
  /** Nobody keeps it for us after this second. */
  by: number;
}

/** A line of the watch strip: from this moment on, what each side was doing. */
export interface HuntMark { at: number; burning: boolean; dark: boolean; trail: number }
/** A raider on our trail, before she has us. What she knows of us is `trail`, what we know of her is `fix`. */
export interface Hunt {
  /** The encounter this becomes if she finds us. */
  meeting: Meeting;
  since: number;
  /** How far the hunt has been played, in even steps from `since`. */
  at: number;
  km: number;
  trail: number;
  fix: number;
  /** Her drive is lit: she closes, we see her, and she is blind. Otherwise she listens. */
  burning: boolean;
  turn: number;
  began: number;
  until: number;
  /** Radiators sealed. The heat goes into the bank, in percent. */
  dark: boolean;
  bank: number;
  /** The bank ran over: the radiators stay open until it has cooled. */
  locked?: boolean;
  jets: number;
  decoy?: number;
  scout?: number;
  /** Tactical works the radiators, and will act at `hand`. */
  crew?: boolean;
  hand?: number;
  fast?: boolean;
  marks: HuntMark[];
  log: { at: number; text: string }[];
}
/** How the last hunt ended when she lost us, until the captain has read it. */
export interface Shaken { id: string; at: number; raider?: string; hours: number; paid: number; how: 'lost' | 'passed' | 'tired' | 'port' }

export const equipmentIds = ['suite', 'pulse', 'drone', 'bank', 'rail', 'rack'] as const;
export type EquipmentId = (typeof equipmentIds)[number];

export interface Game {
  equipment?: Partial<Record<EquipmentId, boolean>>;
  radar?: boolean;
  lastSweep?: number;
  probe?: import('../flight/orbit-sensors').ProbeFlight;
  salvos?: number;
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
  /** Everybody aboard has had a dose at Jupiter: see `deep-space.ts`. */
  dose?: true;
  hull: number;
  hold: Lot[];
  cabins: Party[];
  jobs: Job[];
  /** First assignments already taken, so the board does not offer them again. */
  taken: string[];
  contacts?: Record<string, CaptainMemory>;
  /** Captains met in the Lounge, by their place in the timetable of `visitors.ts`. */
  visitors?: Record<string, VisitorMemory>;
  moored?: Moored;
  /** Shared by all the owner's stations. Weekly purchases are local to each port. */
  ownerTrust?: Partial<Record<OwnerId, number>>;
  procurement?: { period: number; filled: Record<string, number> };
  hail?: Hail;
  /** Pods traded against each ship's finite order book this posting period. */
  shipOrders?: { period: number; filled: Record<string, number> };
  /** Pods bought or sold at the counters of the way stations in this stretch of days, by station and goods. */
  counters?: { period: number; moved: Record<string, number> };
  /** Experiments aboard, and what the laboratories remember of us. */
  trials?: Trial[];
  science?: { done: number; prize?: boolean };
  /** Old ships bought from a dealer, in tow, in the works or at work. */
  oldShips?: OldShip[];
  /** The company, from the day it is registered. */
  company?: Company;
  /** What the powers think of the company, what it signed, and the other companies. */
  powers?: Powers;
  ring?: RingBook;
  /** What the company does about the stars. Left out: nothing yet. */
  stars?: StarBook;
  shuttle?: {
    day: number;
    served: string[];
    runs: ShuttleTrip[];
    receipts: string[];
  };
  /** Shuttle runs booked ahead, in the order they are to be flown. */
  plan?: PlannedRun[];
  /** The lifts we flew for the ships and stations of an orbit: one entry a flight. */
  lifts?: string[];
  /** While she waits in orbit for the burn of a course under way: the second it begins. */
  leaves?: number;
  convoy?: Reservation;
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
  engines?: EngineShed;
  craft: Craft[];
  bench: { queue: Work[]; stock: Partial<Record<GoodsId, number>>; patches: number; decoys: number; belts: number };
  deeds: Deed[];
  assays: Record<string, Assay>;
  /** What her own crew has found round the worlds of the belt. */
  prospects?: Prospects;
  belt?: BeltLog;
  comets?: CometLog;
  /** What we learned to make, and what is under way of it. Left out: nothing yet. */
  fab?: import('./fab-types').Fab;
  /** The engine room: what is worn, what is in hand and what has been built. Left out: nobody has wanted anything of it yet. */
  engineering?: Engineering;
  /** Jumpers warned of, and how each ended. The last dozen are kept. */
  jumps?: Jump[];
  meeting?: Meeting;
  hunt?: Hunt;
  shaken?: Shaken;
  /** Quiet running: a standing order for the whole crossing. */
  quiet?: boolean;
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
    /** Raiders who lost her on the way. */
    shaken?: number;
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
