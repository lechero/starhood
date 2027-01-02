import { LOW_DRIVES } from '../flight/controls';
import type { MassProfile } from '../flight/fuel';
import { beltReach } from '../flight/belt-reaches';
import { lagrangePoint, type BuoyedPoint } from '../flight/lagrange';
import { burnOf, leg } from './legs';
import { have, type HullId } from './old-hulls';
import { towns, townOn } from './towns';
import type { Game, GoodsId, TownId } from './types';
import { nearTownIds } from './far-ports';
import { storesReach } from './larder';

// The way stations at the balance points. There is no town, no exchange and no
// job board, and mooring is free. All of them sell what a ship on her way
// needs: fuel and stores. Some have a trade of their own besides: a slip
// (way-station.ts), a counter for a few goods (way-trade.ts), a laboratory
// (labs.ts), old ships for sale, or a hull works (old-ships.ts).

/** Goods by the pod: the price, how many pods every ten days, and the reason in a word. */
type Shelf = Partial<Record<GoodsId, [price: number, pods: number, why: string]>>;
export interface Dealer {
  name: string;
  /** What the dealer says of the whole lot. */
  word: string;
  /** Ships on offer at a time, the classes among them, and what they ask of the usual price. */
  ships: number;
  hulls: readonly HullId[];
  asks: number;
  /** What is brought out from the back for a captain with a company: ships a month, and the classes among them. */
  also?: { ships: number; hulls: readonly HullId[] };
  /** What lies farther back: ships of the far lanes, for a company of this rank. */
  deep?: { ships: number; hulls: readonly HullId[]; rank: number };
}

export interface Anchorage {
  /** What she finds there, in two or three words. */
  role: string;
  /** What Pip says of it on arrival. */
  word: string;
  fuelPerTonne: number;
  provisionsPerHeadDay: number;
  /** Credits for a point of hull, where there is a slip. */
  repair?: number;
  /** How far its yard goes with a refit: see `offerAt`. */
  yard: 0 | 1 | 2;
  /** The ports she can go on to from here. */
  ports: TownId[];
  sells?: Shelf;
  buys?: Shelf;
  /** What the laboratory here looks into. */
  lab?: string;
  dealer?: Dealer;
  /** What the hull works asks of the usual price. */
  works?: number;
  /** Other stations on the way to one, where the nearest port may be a year off. */
  next?: string[];
}

// A camp on Jupiter's orbit sees the inner worlds come and go: which port is near changes by the year.
const everywhere = [...nearTownIds];

const table: Record<string, Anchorage> = {
  'earth-moon-l1': {
    role: 'Filling station',
    word: 'Earth on one side, the Moon on the other, and the cheapest pump between them.',
    fuelPerTonne: 54,
    provisionsPerHeadDay: 3,
    yard: 0,
    ports: ['shackleton', 'highport'],
  },
  'earth-moon-l2': {
    role: 'Relay',
    word: 'Quiet, behind the Moon. They pass on everybody’s mail and swear they don’t read it.',
    fuelPerTonne: 72,
    provisionsPerHeadDay: 3,
    yard: 0,
    ports: ['shackleton', 'highport'],
    lab: 'the quiet sky',
    buys: {
      optics: [246, 4, 'the big mirror'],
      cells: [222, 4, 'two weeks of shadow'],
    },
  },
  'earth-moon-l3': {
    role: 'Collider',
    word: 'They send two specks round a track of 136 km until they crash. I asked who pays for the specks.',
    fuelPerTonne: 76,
    provisionsPerHeadDay: 3,
    yard: 0,
    ports: ['highport', 'shackleton'],
    lab: 'what matter is made of',
    buys: {
      optics: [262, 6, 'the detectors'],
      cells: [236, 6, 'the magnets'],
      pgm: [2_560, 2, 'targets'],
    },
  },
  'earth-moon-l4': {
    role: 'Used ships',
    word: 'Buoys, hammocks and a man who sells ships. Count your fingers after you shake his hand.',
    fuelPerTonne: 68,
    provisionsPerHeadDay: 2,
    yard: 0,
    ports: ['shackleton', 'highport'],
    dealer: {
      name: 'Honest Ozan',
      word: 'Every one of them flew here by herself, Captain. Most of the way.',
      ships: 3,
      hulls: ['mule', 'pelican', 'starling', 'mule', 'ox'],
      asks: 1.1,
      also: { ships: 1, hulls: ['whippet', 'parasol', 'whippet'] },
    },
  },
  'earth-moon-l5': {
    role: 'Shipyard',
    word: 'They build hulls here that could never land. Ours they can mend before breakfast.',
    fuelPerTonne: 74,
    provisionsPerHeadDay: 3,
    repair: 7,
    yard: 2,
    ports: ['shackleton', 'highport'],
    works: 1,
  },
  'sun-earth-l1': {
    role: 'Sun observatory',
    word: 'They watch the Sun in shifts, as if it might leave. Wear the good glasses, Captain.',
    fuelPerTonne: 70,
    provisionsPerHeadDay: 3,
    yard: 0,
    ports: ['highport', 'shackleton'],
    lab: 'the weather on the Sun',
    buys: {
      optics: [254, 6, 'the telescopes'],
      ceramics: [248, 6, 'the sunshade'],
      filters: [190, 4, 'forty people and a cat'],
    },
  },
  'sun-earth-l2': {
    role: 'Tank farm',
    word: 'It is so cold here that the fuel keeps by itself. That’s why it costs next to nothing.',
    fuelPerTonne: 46,
    provisionsPerHeadDay: 3,
    yard: 0,
    ports: ['highport', 'shackleton'],
  },
  'sun-earth-l4': {
    role: 'Old fleet',
    word: 'Four hundred ships, and not a light on. They sell them by the row, so bring a list.',
    fuelPerTonne: 84,
    provisionsPerHeadDay: 4,
    yard: 0,
    ports: everywhere,
    dealer: {
      name: 'The Receivers',
      word: 'Three lines went broke, and this is what they left. No returns, no questions, no lamps.',
      ships: 5,
      hulls: ['cathedral', 'ox', 'pelican', 'starling', 'mule', 'ox', 'cathedral'],
      asks: 0.8,
      also: { ships: 2, hulls: ['centipede', 'parasol', 'whippet', 'centipede'] },
      deep: { ships: 1, hulls: ['dormouse', 'scarab', 'samovar', 'albatross'], rank: 2 },
    },
  },
  'sun-earth-l5': {
    role: 'Hull works',
    word: 'An old hull goes in at one end, and something useful comes out at the other. I’m staying in the middle of the ship.',
    fuelPerTonne: 72,
    provisionsPerHeadDay: 3,
    repair: 6,
    yard: 2,
    ports: everywhere,
    works: 0.85,
    sells: { metals: [84, 16, 'cut from old hulls'] },
    buys: {
      machinery: [318, 8, 'the cutters wear out'],
      cells: [232, 6, 'the cranes'],
    },
  },
  'sun-venus-l4': {
    role: 'Farm',
    word: 'The Sun never sets here. The beans have given up waiting for the night, and so have I.',
    fuelPerTonne: 82,
    provisionsPerHeadDay: 1,
    yard: 0,
    ports: everywhere,
    lab: 'what grows in this light',
    sells: {
      food: [44, 24, 'picked this morning'],
      filters: [80, 8, 'woven from the stalks'],
    },
    buys: {
      ice: [236, 12, 'the roots drink'],
      hydrate: [186, 8, 'the roots drink'],
      basalt: [94, 8, 'it makes good soil'],
    },
  },
  'sun-mars-l5': {
    role: 'Yard and tanks',
    word: 'Nothing for a hundred million kilometres, and then a yard with the lights on.',
    fuelPerTonne: 66,
    provisionsPerHeadDay: 4,
    repair: 9,
    yard: 1,
    ports: everywhere,
  },
  'sun-jupiter-l4': {
    role: 'Raft town',
    word: 'Old hulls tied together. Don’t mention the other camp, Captain. Either of them.',
    fuelPerTonne: 118,
    provisionsPerHeadDay: 6,
    repair: 11,
    yard: 0,
    ports: everywhere,
    dealer: {
      name: 'Widow Achterberg',
      word: 'Far-lane ships, Captain. They come in slowly, and I am in no hurry either. Sit down.',
      ships: 1,
      hulls: ['ox', 'cathedral', 'pelican'],
      asks: 0.8,
      deep: { ships: 2, hulls: ['albatross', 'scarab'], rank: 1 },
    },
  },
  'sun-jupiter-l5': {
    role: 'Raft town',
    word: 'They say the Greeks water their fuel. The Greeks say it about them. I’ve checked ours.',
    fuelPerTonne: 112,
    provisionsPerHeadDay: 6,
    repair: 11,
    yard: 0,
    ports: everywhere,
    dealer: {
      name: 'The Night Shift',
      word: 'Whoever sleeps past their stop leaves us the ship. That is the rule here. We made it.',
      ships: 1,
      hulls: ['pelican', 'mule', 'starling'],
      asks: 0.8,
      deep: { ships: 2, hulls: ['dormouse', 'samovar'], rank: 1 },
    },
  },
  // The camps of the long belt, a sixth and a third of the way round from Ceres.
  'ahead-60': {
    role: 'Prospectors’ camp',
    word: 'Forty tents, one pump and a great many opinions. Everybody here has found something, and nobody will say where.',
    fuelPerTonne: 104,
    provisionsPerHeadDay: 6,
    repair: 10,
    yard: 0,
    ports: everywhere,
    next: ['ahead-120'],
  },
  'astern-60': {
    role: 'Company camp',
    word: 'Halden runs it like a shop floor. Wipe your boots, sign the book, and don’t photograph the fence.',
    fuelPerTonne: 92,
    provisionsPerHeadDay: 7,
    repair: 9,
    yard: 1,
    ports: everywhere,
    next: ['astern-120'],
  },
  'ahead-120': {
    role: 'Lamp and tanks',
    word: 'They make fuel out of whatever drifts by. The lamp is for us, Captain. There is nobody else to light it for.',
    fuelPerTonne: 128,
    provisionsPerHeadDay: 8,
    yard: 0,
    ports: everywhere,
    next: ['ahead-60'],
  },
  'astern-120': {
    role: 'Freehold camp',
    word: 'The last warm meal before the far side. They ask no questions, and would like the same from us.',
    fuelPerTonne: 142,
    provisionsPerHeadDay: 7,
    repair: 13,
    yard: 0,
    ports: everywhere,
    next: ['astern-60'],
  },
};

export type WayStation = Anchorage & { id: string; name: string; point: BuoyedPoint };
const stops = new Map<string, WayStation>(
  Object.entries(table).map(([id, stop]) => {
    const point = lagrangePoint(id)!;
    return [id, { ...stop, id, name: point.name, point }];
  }),
);
export const wayStations = [...stops.values()];
export const wayStation = (world: string | undefined) => (world === undefined ? undefined : stops.get(world));
/** The picture of a way station. They are renders of the models in lagrange-modules.ts and lagrange-works.ts. The wheel and the mooring field have one for themselves. */
export const wayPicture = (id: string) => '/uncharted/way/' + id + '.webp';
export const wayPictures = [...stops.keys(), 'torus', 'roadstead'].map(wayPicture);
const ours = new Map<string, WayStation>();
/** A way station with the prices it asks of us. What works for us out there makes some of them lower. */
export function stopFor(game: Pick<Game, 'at' | 'oldShips'>, world: string | undefined): WayStation | undefined {
  const stop = wayStation(world);
  if (!stop || !game.oldShips?.length) return stop;
  const [tender, garden, dock] = [have(game, 'tanker'), have(game, 'greenhouse'), have(game, 'drydock')];
  if (!tender && !garden && !dock) return stop;
  const key = [stop.id, tender, garden, dock].join();
  let mine = ours.get(key);
  if (!mine) {
    mine = {
      ...stop,
      ...(tender && { fuelPerTonne: Math.round(stop.fuelPerTonne * 0.75) }),
      ...(garden && { provisionsPerHeadDay: Math.ceil(stop.provisionsPerHeadDay / 2) }),
      ...(dock && stop.repair && { repair: Math.ceil(stop.repair / 2) }),
    };
    ours.set(key, mine);
  }
  return mine;
}
/** Where a flight from this world is paid for: at its port, or at the way station. */
export const ratesAt = (game: Game, world: string) => townOn(world) ?? stopAt(game, world);

type Berthed = Pick<Game, 'inPort' | 'world' | 'belt' | 'at' | 'oldShips'>;
/** The fuel tender a company keeps at a reach of the belt, once one has come out. */
export function tenderAt(game: Pick<Game, 'belt' | 'at'>, world: string | undefined): WayStation | undefined {
  const reach = beltReach(world), tender = reach && game.belt?.tenders[reach.id];
  if (!reach || !tender || tender.from > game.at) return;
  if (tender.ours) return {
    id: reach.id, name: reach.name, point: reach, role: 'Our depot',
    word: 'A tank, a hut and nobody in it. We sent it out ourselves, so the price is what the next tank will cost.',
    fuelPerTonne: 90, provisionsPerHeadDay: 3, yard: 0, ports: everywhere, next: ['ceres', 'ahead-60', 'astern-60'],
  };
  return {
    id: reach.id, name: reach.name, point: reach, role: 'Fuel tender',
    word: 'One tender, two people and a pack of cards. They came out on the strength of our chart.',
    fuelPerTonne: 150, provisionsPerHeadDay: 9, yard: 0, ports: everywhere, next: ['ahead-60', 'astern-60', 'ahead-120', 'astern-120'].filter((id) => id !== reach.id),
  };
}
/** Where she could fill up at a place without a port: a way station, or a tender that lies there by now. */
export const stopAt = (game: Pick<Game, 'belt' | 'at' | 'oldShips'>, world: string | undefined) => stopFor(game, world) ?? tenderAt(game, world);
/** The way station or the tender she lies at now. */
export const mooredAt = (game: Berthed) => (game.inPort ? stopAt(game, game.world) : undefined);
/** A reach of the belt with nothing in it but buoys: no fuel, no stores, nobody to ask. */
export const darkAt = (game: Pick<Game, 'belt' | 'at' | 'oldShips'>, world: string | undefined) => !!beltReach(world) && !stopAt(game, world);

/** What a place on the chart is called: a balance point by its own name, a world by that of its id. */
export const spotName = (id: string) => wayStation(id)?.name ?? beltReach(id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);

export interface WayOn {
  /** The world or the station it leads to, and its port, if it has one. */
  to: string;
  name: string;
  town?: TownId;
  days: number;
  drive: number;
  /** What the crossing burns with full tanks, and a tenth to spare. */
  fuelKg: number;
}
/** The cheapest way on to a port, on the day, with the load she has. In a year when every port is
 * farther than her stores last, it is the quickest: short rations are better than a camp for life. */
export function wayOn(game: Game, stop: WayStation, mass: MassProfile, jd: number): WayOn | undefined {
  let best: WayOn | undefined;
  const reach = storesReach(game);
  const ends = [
    ...stop.ports.map((town) => ({ to: towns[town].world, name: towns[town].name, town })),
    ...(stop.next ?? []).map((to) => ({ to, name: spotName(to) })),
  ];
  for (const end of ends)
    for (const drive of [...LOW_DRIVES, 1]) {
      const { days, deltaV } = leg(stop.id, end.to, jd, drive, mass.pace);
      const fuelKg = Math.ceil(burnOf(deltaV, mass, mass.tankKg, drive) * 1.1);
      if (!days || fuelKg > mass.tankKg) continue;
      const late = days > reach;
      const better = !best || (best.days > reach ? !late || days < best.days : !late && fuelKg < best.fuelKg);
      if (better) best = { ...end, days, drive, fuelKg };
    }
  return best;
}
/** Credits that stay in the purse for the fuel she still needs to reach a port. */
export const fuelMoney = (stop: WayStation, on: WayOn | undefined, fuelKg: number) =>
  on ? Math.ceil((Math.max(0, on.fuelKg - fuelKg) * stop.fuelPerTonne) / 1000) : 0;
