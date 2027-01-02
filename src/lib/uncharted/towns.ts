import { burnOf, leg } from './legs';
import { HEAD_KG, POD_KG, magpie } from './ship';
import { DAY, type Game, type GoodsId, type PlaceId, type TownId } from './types';

// The four ports of the first release, and five more from Mercury to Psyche.
// Each is one row: what it has, what it charges, who keeps its counters.
//
// Two names for one place, decided: the flight side calls its stations round
// Earth Meridian 01 to 08, and the world calls its port there Highport. On
// /uncharted the town belongs to the world. From any berth at that world the
// shuttle takes you across, and the town screen says so.

export type KeeperId =
  | 'odile-brandt'
  | 'tin-aguiar'
  | 'halvard-nkemelu'
  | 'petra-ilves'
  | 'babajide-stroud'
  | 'iris-kowalczyk'
  | 'lucan-mbeki'
  | 'rosalind-achterberg'
  | 'emeka-solheim'
  | 'yusra-halloran'
  | 'old-benedikt'
  | 'anselm-rao'
  | 'zdenka-aurelio'
  | 'coralie-nwosu'
  | 'tavish-oduya'
  | 'ragna-whitlow'
  | 'cormac-adeyemi'
  | 'philippa-renko'
  | 'ottoline-greaves'
  | 'dragan-moyo'
  | 'leopold-asante'
  | 'bronagh-idowu'
  | 'hesper-vallance'
  | 'little-anatol'
  | 'ysolde-ferreira'
  | 'quillon-mbatha'
  | 'nan-kettleby'
  | 'ephraim-dunmore'
  | 'broker'
  | 'agent';

export interface Keeper {
  id: KeeperId;
  name: string;
  role: string;
  /** One line on who they are. */
  about: string;
}
export const keepers: Record<KeeperId, Keeper> = {
  'odile-brandt': { id: 'odile-brandt', name: 'Odile Brandt', role: 'Harbour master', about: 'Runs the piers of Highport by the minute and has never once raised her voice.' },
  'tin-aguiar': { id: 'tin-aguiar', name: 'Mateus "Tin" Aguiar', role: 'Barkeeper', about: 'Pours for liner crews and listens to all of them.' },
  'halvard-nkemelu': { id: 'halvard-nkemelu', name: 'Halvard Nkemelu', role: 'Yard master', about: 'Has a slip free for anybody who pays before the work starts.' },
  'petra-ilves': { id: 'petra-ilves', name: 'Petra Ilves', role: 'Harbour master', about: 'Counts tankers in and out and knows what every one of them weighs.' },
  'babajide-stroud': { id: 'babajide-stroud', name: 'Babajide Stroud', role: 'Canteen cook', about: 'Makes the best breakfast in Sol and hears who is hiring over it.' },
  'iris-kowalczyk': { id: 'iris-kowalczyk', name: 'Iris Kowalczyk', role: 'Yard master', about: 'Built hulls like yours and still likes them.' },
  'lucan-mbeki': { id: 'lucan-mbeki', name: 'Lucan Mbeki', role: 'Harbour master', about: 'A retired commander. He gives the time first and the answer second.' },
  'rosalind-achterberg': { id: 'rosalind-achterberg', name: 'Rosalind Achterberg', role: 'Barkeeper', about: 'Knows which crews are navy leavers and which only say so.' },
  'emeka-solheim': { id: 'emeka-solheim', name: 'Emeka Solheim', role: 'Yard master', about: 'Fits navy parts for the navy and good parts for everybody else.' },
  'yusra-halloran': { id: 'yusra-halloran', name: 'Yusra Halloran', role: 'Harbour master', about: 'Keeps the long hall in order and the yellow line painted.' },
  'old-benedikt': { id: 'old-benedikt', name: 'Old Benedikt', role: 'Soup counter', about: 'Answers every question with another one, and a bowl.' },
  'anselm-rao': { id: 'anselm-rao', name: 'Anselm Rao', role: 'Registrar of claims', about: 'Never says a site is good. He says what the paper says.' },
  'zdenka-aurelio': { id: 'zdenka-aurelio', name: 'Zdenka Aurelio', role: 'Mooring master', about: 'Reads the wind before she reads your papers, and trusts the wind more.' },
  'coralie-nwosu': { id: 'coralie-nwosu', name: 'Coralie Nwosu', role: 'Galley cook', about: 'Feeds the whole raft from one stove and hears every vote before it is cast.' },
  'tavish-oduya': { id: 'tavish-oduya', name: 'Tavish Oduya', role: 'Market steward', about: 'Keeps the co-op’s prices. Every one was voted on, and he will say by whom.' },
  'ragna-whitlow': { id: 'ragna-whitlow', name: 'Ragna Whitlow', role: 'Harbour master', about: 'Keeps to the night side and has not stood in sunlight for six years, by choice.' },
  'cormac-adeyemi': { id: 'cormac-adeyemi', name: 'Cormac Adeyemi', role: 'Dock foreman', about: 'Mends hulls between furnace shifts and measures everything in heats.' },
  'philippa-renko': { id: 'philippa-renko', name: 'Philippa Renko', role: 'Canteen keeper', about: 'Runs the canteen for three shifts and knows which of them is behind.' },
  'ottoline-greaves': { id: 'ottoline-greaves', name: 'Ottoline Greaves', role: 'Harbour clerk', about: 'Halden’s clerk at the works. Stamps everything twice, once for the company.' },
  'dragan-moyo': { id: 'dragan-moyo', name: 'Dragan Moyo', role: 'Canteen cook', about: 'Cooks nine hundred portions a day and will not say which shift is his favourite.' },
  'leopold-asante': { id: 'leopold-asante', name: 'Leopold Asante', role: 'Registrar of the deep belt', about: 'A Halden man who files against Halden whenever the survey says so.' },
  'bronagh-idowu': { id: 'bronagh-idowu', name: 'Bronagh Idowu', role: 'Harbour master', about: 'Counts ships in at the shaft head, and counts again when one is late.' },
  'hesper-vallance': { id: 'hesper-vallance', name: 'Hesper Vallance', role: 'Weighmaster', about: 'Trusts the scale and nothing else on Psyche.' },
  'little-anatol': { id: 'little-anatol', name: 'Little Anatol', role: 'Canteen keeper', about: 'Two metres tall. Serves the last hot meal on the lane.' },
  'ysolde-ferreira': { id: 'ysolde-ferreira', name: 'Ysolde Ferreira', role: 'Berth keeper', about: 'Keeps the berth book of a port with no flag. Paid up is the only paper she reads.' },
  'quillon-mbatha': { id: 'quillon-mbatha', name: 'Quillon Mbatha', role: 'Floor dealer', about: 'Has never asked where a pod came from and will not start with yours.' },
  'nan-kettleby': { id: 'nan-kettleby', name: 'Nan Kettleby', role: 'Barkeeper', about: 'Pours for raider crews and freighter crews at one counter, a table apart.' },
  'ephraim-dunmore': { id: 'ephraim-dunmore', name: 'Ephraim Dunmore', role: 'Deed seller', about: 'Sells deeds from a folding table. The seal is real. He does not say whose it was.' },
  broker: { id: 'broker', name: 'The broker', role: 'Broker', about: 'A clerk in the grey of the exchange.' },
  agent: { id: 'agent', name: 'The shipping agent', role: 'Shipping agent', about: 'A clerk in the blue of the shipping office.' },
};

export interface Town {
  id: TownId;
  name: string;
  /** The body she must lie at for the town to be in reach. */
  world: string;
  worldName: string;
  owner: string;
  /** One sentence for the arrival screen. */
  line: string;
  /** The colour of the owner's emblem. */
  ink: string;
  yard: 0 | 1 | 2 | 3;
  places: PlaceId[];
  /** What each place is called here. */
  names: Partial<Record<PlaceId, string>>;
  keepers: Record<PlaceId, KeeperId | undefined>;
  fuelPerTonne: number;
  berthFee: number;
  provisionsPerHeadDay: number;
  /** Goods the exchange sells, and goods it buys. */
  sells: GoodsId[];
  wants: GoodsId[];
  /** How far from the Sun, for the patrol line: no raider inside 1.9 AU. */
  au: number;
  /** The ports its job board posts for. */
  lanes: TownId[];
  /** Ports further out: the board has one more posting, for one of them. */
  far?: TownId[];
  /** Pods that move a price here by a third. A steady buyer takes more. Left out: 48. */
  depth?: number;
  /** Its claims office: the rings its cabinet holds (left out: all three), and whether anybody checks the paper. */
  cabinet?: { rings?: ('ground' | 'drift' | 'deep')[]; unchecked?: boolean };
}

const base = ['harbour', 'exchange', 'yard', 'bar', 'jobs'] as const satisfies readonly PlaceId[];
export const placeNames: Record<PlaceId, string> = {
  harbour: 'Harbour office',
  exchange: 'Exchange',
  yard: 'Shipyard',
  bar: 'Bar',
  jobs: 'Job board',
  claims: 'Claims office',
};

export const towns: Record<TownId, Town> = {
  highport: {
    id: 'highport',
    name: 'Highport',
    world: 'earth',
    worldName: 'Earth',
    owner: 'Earth Accord',
    line: 'The crowded ring over the day side of Earth, where everything is dear except the food.',
    ink: '#6fb3ff',
    yard: 3,
    places: [...base],
    names: {},
    keepers: { harbour: 'odile-brandt', exchange: 'broker', yard: 'halvard-nkemelu', bar: 'tin-aguiar', jobs: 'agent', claims: undefined },
    fuelPerTonne: 90,
    berthFee: 60,
    provisionsPerHeadDay: 2,
    sells: ['machinery', 'food', 'optics', 'electronics'],
    wants: ['ice', 'metals', 'iron-nickel', 'pgm', 'filters', 'ceramics', 'tar', 'cobalt', 'pallasite', 'deuterium', 'sheet', 'sections', 'alloy', 'plastics', 'nitrogen', 'tholin', 'comet-ice'],
    au: 1,
    lanes: ['shackleton', 'phobos-yard', 'occator'],
    far: ['ishtar', 'terminator'],
  },
  shackleton: {
    id: 'shackleton',
    name: 'Shackleton Port',
    world: 'moon',
    worldName: 'the Moon',
    owner: 'Selene Combine',
    line: 'The Moon’s harbour: fuel made in the dark at one end, hulls made in the light at the other.',
    ink: '#d9dde6',
    yard: 2,
    places: [...base],
    names: { bar: 'Canteen' },
    keepers: { harbour: 'petra-ilves', exchange: 'broker', yard: 'iris-kowalczyk', bar: 'babajide-stroud', jobs: 'agent', claims: undefined },
    fuelPerTonne: 60,
    berthFee: 40,
    provisionsPerHeadDay: 3,
    sells: ['propellant', 'metals', 'cells'],
    wants: ['machinery', 'food', 'hydrate', 'basalt', 'optics', 'electronics', 'filters', 'ammonia', 'cobalt', 'deuterium', 'sheet', 'bits', 'sections', 'drones', 'glass', 'nitrogen', 'comet-ice'],
    au: 1,
    lanes: ['highport', 'phobos-yard', 'occator'],
    far: ['ishtar', 'terminator'],
  },
  'phobos-yard': {
    id: 'phobos-yard',
    name: 'Phobos Yard',
    world: 'mars',
    worldName: 'Mars',
    owner: 'Mars Commonwealth',
    line: 'Slips and warehouses on a dark moon, with Mars filling the sky and the food for the belt going out.',
    ink: '#ff8a5c',
    yard: 3,
    places: [...base],
    names: {},
    keepers: { harbour: 'lucan-mbeki', exchange: 'broker', yard: 'emeka-solheim', bar: 'rosalind-achterberg', jobs: 'agent', claims: undefined },
    fuelPerTonne: 83,
    berthFee: 50,
    provisionsPerHeadDay: 2,
    sells: ['food', 'filters'],
    wants: ['machinery', 'propellant', 'ice', 'metals', 'iron-nickel', 'cells', 'ceramics', 'optics', 'electronics', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'sheet', 'medicine', 'sections', 'drones', 'glass', 'plastics', 'nitrogen', 'tholin'],
    au: 1.52,
    lanes: ['highport', 'shackleton', 'occator'],
    far: ['ishtar', 'rheasilvia'],
  },
  occator: {
    id: 'occator',
    name: 'Occator Exchange',
    world: 'ceres',
    worldName: 'Ceres',
    owner: 'Occator Water Company',
    line: 'A long hall over the bright spot of Ceres. Cheap fuel, and every meal came a long way.',
    ink: '#8be4ff',
    yard: 1,
    places: [...base, 'claims'],
    names: { exchange: 'Exchange hall', yard: 'Outfitter', bar: 'Soup counter' },
    // The outfitter is a cage beside the harbour office, and she keeps its key.
    keepers: { harbour: 'yusra-halloran', exchange: 'broker', yard: 'yusra-halloran', bar: 'old-benedikt', jobs: 'agent', claims: 'anselm-rao' },
    fuelPerTonne: 68,
    berthFee: 30,
    provisionsPerHeadDay: 4,
    sells: ['ice', 'hydrate'],
    wants: ['machinery', 'food', 'ice', 'hydrate', 'iron-nickel', 'basalt', 'pgm', 'optics', 'electronics', 'cells', 'filters', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'sheet', 'bits', 'medicine', 'drones', 'glass', 'plastics', 'alloy', 'nitrogen', 'tholin', 'comet-ice'],
    au: 2.77,
    lanes: ['highport', 'shackleton', 'phobos-yard'],
    far: ['rheasilvia', 'psyche-deep', 'pallas-freehold'],
    cabinet: {},
  },
  // ── Five more, from Mercury to Psyche. None has a shipyard: three can mend a hull. ──
  ishtar: {
    id: 'ishtar',
    name: 'Ishtar Aerostat',
    world: 'venus',
    worldName: 'Venus',
    owner: 'Independents',
    line: 'A raft of gas cells riding above the clouds of Venus. The co-op sells what it distils and flies nobody’s flag.',
    ink: '#f2c36b',
    yard: 0,
    places: ['harbour', 'exchange', 'bar', 'jobs'],
    names: { harbour: 'Mooring office', exchange: 'Co-op market', bar: 'Galley' },
    keepers: { harbour: 'zdenka-aurelio', exchange: 'tavish-oduya', yard: undefined, bar: 'coralie-nwosu', jobs: 'agent', claims: undefined },
    fuelPerTonne: 64,
    berthFee: 20,
    provisionsPerHeadDay: 3,
    sells: ['propellant', 'filters', 'plastics'],
    wants: ['machinery', 'food', 'ice', 'metals', 'ceramics', 'optics', 'electronics', 'ammonia', 'tar', 'sheet', 'medicine', 'sections', 'glass', 'tholin', 'comet-ice'],
    au: 0.72,
    lanes: ['highport', 'shackleton', 'phobos-yard', 'terminator'],
  },
  terminator: {
    id: 'terminator',
    name: 'Terminator Foundry',
    world: 'mercury',
    worldName: 'Mercury',
    owner: 'Earth Accord',
    line: 'A smelter that walks the line between day and night on Mercury. It buys ore by the pod and has never had enough.',
    ink: '#ffb347',
    yard: 0,
    places: ['harbour', 'exchange', 'yard', 'bar', 'jobs'],
    names: { exchange: 'Ore desk', yard: 'Repair dock', bar: 'Shift canteen' },
    keepers: { harbour: 'ragna-whitlow', exchange: 'broker', yard: 'cormac-adeyemi', bar: 'philippa-renko', jobs: 'agent', claims: undefined },
    fuelPerTonne: 98,
    berthFee: 45,
    provisionsPerHeadDay: 4,
    sells: ['metals', 'ceramics', 'optics'],
    wants: ['iron-nickel', 'hydrate', 'basalt', 'pgm', 'food', 'ice', 'machinery', 'electronics', 'cells', 'filters', 'tar', 'cobalt', 'pallasite', 'deuterium', 'bits', 'drones', 'alloy', 'nitrogen', 'comet-ice'],
    au: 0.39,
    lanes: ['highport', 'shackleton', 'ishtar'],
    depth: 144,
  },
  rheasilvia: {
    id: 'rheasilvia',
    name: 'Rheasilvia Works',
    world: 'vesta',
    worldName: 'Vesta',
    owner: 'Halden Ore',
    line: 'Halden’s mines and refinery in the great southern basin of Vesta. Three shifts, one canteen, and the registrar of the deep belt.',
    ink: '#c9a06b',
    yard: 0,
    places: ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'],
    names: { exchange: 'Company store', yard: 'Repair shed', bar: 'Canteen' },
    // The shed is the company's, and so is she.
    keepers: { harbour: 'ottoline-greaves', exchange: 'broker', yard: 'ottoline-greaves', bar: 'dragan-moyo', jobs: 'agent', claims: 'leopold-asante' },
    fuelPerTonne: 75,
    berthFee: 40,
    provisionsPerHeadDay: 4,
    sells: ['metals', 'basalt', 'ceramics', 'glass'],
    wants: ['food', 'machinery', 'ice', 'propellant', 'iron-nickel', 'basalt', 'pgm', 'electronics', 'cells', 'filters', 'tar', 'cobalt', 'pallasite', 'sheet', 'bits', 'medicine', 'drones', 'plastics', 'nitrogen', 'tholin'],
    au: 2.36,
    lanes: ['occator', 'phobos-yard', 'psyche-deep', 'pallas-freehold'],
    cabinet: { rings: ['deep'] },
  },
  'psyche-deep': {
    id: 'psyche-deep',
    name: 'Psyche Deep',
    world: 'psyche',
    worldName: 'Psyche',
    owner: 'Halden Ore',
    line: 'A Halden shaft town on a world of metal. Fuel, a market, and more raiders on the lane than anywhere in Sol.',
    ink: '#b8c4d6',
    yard: 0,
    places: ['harbour', 'exchange', 'bar', 'jobs'],
    names: { exchange: 'Weigh house', bar: 'Shaft-head canteen', jobs: 'Notice wall' },
    keepers: { harbour: 'bronagh-idowu', exchange: 'hesper-vallance', yard: undefined, bar: 'little-anatol', jobs: 'agent', claims: undefined },
    fuelPerTonne: 105,
    berthFee: 35,
    provisionsPerHeadDay: 5,
    sells: ['iron-nickel', 'cells', 'alloy'],
    wants: ['food', 'machinery', 'ice', 'propellant', 'iron-nickel', 'pgm', 'optics', 'electronics', 'filters', 'cobalt', 'tar', 'sheet', 'bits', 'medicine', 'drones', 'glass', 'plastics', 'nitrogen', 'tholin'],
    au: 2.92,
    lanes: ['occator', 'phobos-yard', 'rheasilvia', 'pallas-freehold'],
  },
  'pallas-freehold': {
    id: 'pallas-freehold',
    name: 'Pallas Freehold',
    world: 'pallas',
    worldName: 'Pallas',
    owner: 'Nobody',
    line: 'Nobody’s port. The raider crews call it home, and nobody on its market floor asks for papers.',
    ink: '#d06a6a',
    yard: 0,
    places: ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'],
    names: { exchange: 'The floor', yard: 'Breakers’ dock', jobs: 'The wall', claims: 'Deed table' },
    keepers: { harbour: 'ysolde-ferreira', exchange: 'quillon-mbatha', yard: 'ysolde-ferreira', bar: 'nan-kettleby', jobs: 'agent', claims: 'ephraim-dunmore' },
    fuelPerTonne: 94,
    berthFee: 25,
    provisionsPerHeadDay: 5,
    // The black market: dearer to buy, better to sell, and no paper asked for.
    sells: ['machinery', 'food', 'propellant', 'optics'],
    wants: ['ice', 'hydrate', 'iron-nickel', 'basalt', 'pgm', 'metals', 'electronics', 'cells', 'ceramics', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'bits', 'medicine', 'sections', 'drones', 'glass', 'plastics', 'alloy', 'nitrogen', 'tholin', 'comet-ice'],
    au: 2.77,
    lanes: ['occator', 'rheasilvia', 'psyche-deep'],
    cabinet: { unchecked: true },
  },
};

export const townOn = (world: string | undefined): Town | undefined =>
  Object.values(towns).find((town) => town.world === world);
export const placeName = (town: Town, place: PlaceId) => town.names[place] ?? placeNames[place];

/** The Julian date of the game's clock, once the flight has told it. */
export const dateOf = (game: Pick<Game, 'epoch' | 'at'> | undefined, at = game?.at ?? 0) =>
  game?.epoch === undefined ? undefined : game.epoch + at / DAY;

/** 26 December 2026: the date the tables below were read on, and the one a crossing is reckoned for when the game's date is not known. */
export const USUAL_JD = 2_461_400.5;
/** Days a crossing takes near the end of 2026, when the date is not known. */
const legs: Record<string, number> = {
  'highport>shackleton': 1.1,
  'highport>phobos-yard': 26,
  'shackleton>phobos-yard': 26,
  'phobos-yard>occator': 34,
  'highport>occator': 45,
  'shackleton>occator': 45,
};
/**
 * Days a careful crossing takes at 1 g, for the figures a posting shows
 * before the planner is asked. With the game it is the crossing on the
 * game's date, which the planner will agree with. Without, a usual one.
 */
export function typicalDays(from: TownId, to: TownId, game?: Pick<Game, 'epoch' | 'at'>, at?: number) {
  if (from === to) return 0;
  const jd = dateOf(game, at);
  if (jd !== undefined) return leg(towns[from].world, towns[to].world, jd).days;
  return legs[from + '>' + to] ?? legs[to + '>' + from] ?? leg(towns[from].world, towns[to].world, USUAL_JD).days;
}
/** The share of a full tank such a crossing burns, loaded, at 1 g. */
const burns: Record<string, number> = {
  'highport>shackleton': 0.08,
  'highport>phobos-yard': 0.62,
  'shackleton>phobos-yard': 0.62,
  'phobos-yard>occator': 0.72,
  'highport>occator': 0.68,
  'shackleton>occator': 0.68,
};
/** Her class as she left the builder, with a full hold and her four officers: the ship a posting reckons with. */
export const classLoad = { dryKg: magpie.dryKg, tankKg: magpie.tankKg, cargoKg: magpie.pods * POD_KG + 5 * HEAD_KG };
export function typicalBurn(from: TownId, to: TownId, game?: Pick<Game, 'epoch' | 'at'>, at?: number) {
  if (from === to) return 0;
  const jd = dateOf(game, at);
  if (jd !== undefined) return burnOf(leg(towns[from].world, towns[to].world, jd).deltaV, classLoad) / classLoad.tankKg;
  return burns[from + '>' + to] ?? burns[to + '>' + from] ?? burnOf(leg(towns[from].world, towns[to].world, USUAL_JD).deltaV, classLoad) / classLoad.tankKg;
}
