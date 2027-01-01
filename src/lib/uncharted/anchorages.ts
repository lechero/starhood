import { LOW_DRIVES } from '../flight/controls';
import type { MassProfile } from '../flight/fuel';
import { lagrangePoint, type LagrangePoint } from '../flight/lagrange';
import { burnOf, leg } from './legs';
import { have, type HullId } from './old-hulls';
import { towns, townOn } from './towns';
import type { Game, GoodsId, TownId } from './types';
import { sheet } from './upgrades';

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
}

// A camp on Jupiter's orbit sees the inner worlds come and go: which port is near changes by the year.
const everywhere = Object.keys(towns) as TownId[];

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
  },
  'sun-jupiter-l5': {
    role: 'Raft town',
    word: 'They say the Greeks water their fuel. The Greeks say it about them. I’ve checked ours.',
    fuelPerTonne: 112,
    provisionsPerHeadDay: 6,
    repair: 11,
    yard: 0,
    ports: everywhere,
  },
};

export type WayStation = Anchorage & { id: string; name: string; point: LagrangePoint };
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
export const ratesAt = (game: Game, world: string) => townOn(world) ?? stopFor(game, world);
/** The way station she lies at now. */
export const mooredAt = (game: Pick<Game, 'inPort' | 'world' | 'at' | 'oldShips'>) =>
  game.inPort ? stopFor(game, game.world) : undefined;

/** What a place on the chart is called: a balance point by its own name, a world by that of its id. */
export const spotName = (id: string) => wayStation(id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);

export interface WayOn {
  town: TownId;
  days: number;
  drive: number;
  /** What the crossing burns with full tanks, and a tenth to spare. */
  fuelKg: number;
}
/** The cheapest way on to a port, on the day, with the load she has. In a year when every port is
 * farther than her stores last, it is the quickest: short rations are better than a camp for life. */
export function wayOn(game: Game, stop: WayStation, mass: MassProfile, jd: number): WayOn | undefined {
  let best: WayOn | undefined;
  const { provisionsDays } = sheet(game);
  for (const town of stop.ports)
    for (const drive of [...LOW_DRIVES, 1]) {
      const { days, deltaV } = leg(stop.id, towns[town].world, jd, drive);
      const fuelKg = Math.ceil(burnOf(deltaV, mass, mass.tankKg, drive) * 1.1);
      if (!days || fuelKg > mass.tankKg) continue;
      const late = days > provisionsDays;
      const better = !best || (best.days > provisionsDays ? !late || days < best.days : !late && fuelKg < best.fuelKg);
      if (better) best = { town, days, drive, fuelKg };
    }
  return best;
}
/** Credits that stay in the purse for the fuel she still needs to reach a port. */
export const fuelMoney = (stop: WayStation, on: WayOn | undefined, fuelKg: number) =>
  on ? Math.ceil((Math.max(0, on.fuelKg - fuelKg) * stop.fuelPerTonne) / 1000) : 0;
