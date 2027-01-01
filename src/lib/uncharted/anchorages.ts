import { LOW_DRIVES } from '../flight/controls';
import type { MassProfile } from '../flight/fuel';
import { lagrangePoint, type LagrangePoint } from '../flight/lagrange';
import { burnOf, leg } from './legs';
import { towns, townOn } from './towns';
import type { Game, TownId } from './types';
import { sheet } from './upgrades';

// The way stations at the balance points. Nobody lives there, so there is no
// town, no market and no job board, and mooring is free. What they sell is
// what a ship on her way needs: fuel, stores and, at the yards, work on the
// hull. The counter itself is in way-station.ts.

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
  },
  'earth-moon-l4': {
    role: 'Mooring field',
    word: 'Buoys, hammocks and dust. We can lie here as long as we like, and nobody sends a bill.',
    fuelPerTonne: 68,
    provisionsPerHeadDay: 2,
    yard: 0,
    ports: ['shackleton', 'highport'],
  },
  'earth-moon-l5': {
    role: 'Shipyard',
    word: 'They build hulls here that could never land. Ours they can mend before breakfast.',
    fuelPerTonne: 74,
    provisionsPerHeadDay: 3,
    repair: 7,
    yard: 2,
    ports: ['shackleton', 'highport'],
  },
  'sun-earth-l2': {
    role: 'Tank farm',
    word: 'It is so cold here that the fuel keeps by itself. That’s why it costs next to nothing.',
    fuelPerTonne: 46,
    provisionsPerHeadDay: 3,
    yard: 0,
    ports: ['highport', 'shackleton'],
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
/** The picture of a way station. They are renders of the models in lagrange-modules.ts, and the wheel has one for itself. */
export const wayPicture = (id: string) => '/uncharted/way/' + id + '.webp';
export const wayPictures = [...stops.keys(), 'torus'].map(wayPicture);
/** Where a flight from this world is paid for: at its port, or at the way station. */
export const ratesAt = (world: string) => townOn(world) ?? wayStation(world);
/** The way station she lies at now. */
export const mooredAt = (game: Pick<Game, 'inPort' | 'world'>) => (game.inPort ? wayStation(game.world) : undefined);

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
