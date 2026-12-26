import { burnOf, leg } from './legs';
import { HEAD_KG, POD_KG, magpie } from './ship';
import { DAY, type Game, type GoodsId, type PlaceId, type TownId } from './types';

// The four ports of the first release. A fifth is one more row.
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
    fuelPerTonne: 120,
    berthFee: 60,
    provisionsPerHeadDay: 2,
    sells: ['machinery', 'food'],
    wants: ['ice', 'metals', 'iron-nickel', 'pgm'],
    au: 1,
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
    fuelPerTonne: 80,
    berthFee: 40,
    provisionsPerHeadDay: 3,
    sells: ['propellant', 'metals'],
    wants: ['machinery', 'food', 'hydrate', 'basalt'],
    au: 1,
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
    fuelPerTonne: 110,
    berthFee: 50,
    provisionsPerHeadDay: 2,
    sells: ['food'],
    wants: ['machinery', 'propellant', 'ice', 'metals', 'iron-nickel'],
    au: 1.52,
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
    fuelPerTonne: 90,
    berthFee: 30,
    provisionsPerHeadDay: 4,
    sells: ['ice', 'hydrate'],
    wants: ['machinery', 'food', 'ice', 'hydrate', 'iron-nickel', 'basalt', 'pgm'],
    au: 2.77,
  },
};

export const townOn = (world: string | undefined): Town | undefined =>
  Object.values(towns).find((town) => town.world === world);
export const placeName = (town: Town, place: PlaceId) => town.names[place] ?? placeNames[place];

/** The Julian date of the game's clock, once the flight has told it. */
export const dateOf = (game: Pick<Game, 'epoch' | 'at'> | undefined, at = game?.at ?? 0) =>
  game?.epoch === undefined ? undefined : game.epoch + at / DAY;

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
  return legs[from + '>' + to] ?? legs[to + '>' + from] ?? 40;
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
const laden = { dryKg: magpie.dryKg, tankKg: magpie.tankKg, cargoKg: magpie.pods * POD_KG + 5 * HEAD_KG };
export function typicalBurn(from: TownId, to: TownId, game?: Pick<Game, 'epoch' | 'at'>, at?: number) {
  if (from === to) return 0;
  const jd = dateOf(game, at);
  if (jd !== undefined) return burnOf(leg(towns[from].world, towns[to].world, jd).deltaV, laden) / laden.tankKg;
  return burns[from + '>' + to] ?? burns[to + '>' + from] ?? 0.7;
}
