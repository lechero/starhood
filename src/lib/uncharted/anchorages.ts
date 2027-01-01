import { LOW_DRIVES } from '../flight/controls';
import type { MassProfile } from '../flight/fuel';
import { beltReach } from '../flight/belt-reaches';
import { lagrangePoint, type BuoyedPoint } from '../flight/lagrange';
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
  /** Other stations on the way to one, where the nearest port may be a year off. */
  next?: string[];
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
/** The picture of a way station. They are renders of the models in lagrange-modules.ts, and the wheel has one for itself. */
export const wayPicture = (id: string) => '/uncharted/way/' + id + '.webp';
export const wayPictures = [...stops.keys(), 'torus'].map(wayPicture);
/** Where a flight from this world is paid for: at its port, or at the way station. */
export const ratesAt = (world: string) => townOn(world) ?? wayStation(world);

type Berthed = Pick<Game, 'inPort' | 'world' | 'belt' | 'at'>;
/** The fuel tender a company keeps at a reach of the belt, once one has come out. */
export function tenderAt(game: Pick<Game, 'belt' | 'at'>, world: string | undefined): WayStation | undefined {
  const reach = beltReach(world), tender = reach && game.belt?.tenders[reach.id];
  if (!reach || !tender || tender.from > game.at) return;
  return {
    id: reach.id, name: reach.name, point: reach, role: 'Fuel tender',
    word: 'One tender, two people and a pack of cards. They came out on the strength of our chart.',
    fuelPerTonne: 150, provisionsPerHeadDay: 9, yard: 0, ports: everywhere, next: ['ahead-60', 'astern-60', 'ahead-120', 'astern-120'].filter((id) => id !== reach.id),
  };
}
/** Where she could fill up at a place without a port: a way station, or a tender that lies there by now. */
export const stopAt = (game: Pick<Game, 'belt' | 'at'>, world: string | undefined) => wayStation(world) ?? tenderAt(game, world);
/** The way station or the tender she lies at now. */
export const mooredAt = (game: Berthed) => (game.inPort ? stopAt(game, game.world) : undefined);
/** A reach of the belt with nothing in it but buoys: no fuel, no stores, nobody to ask. */
export const darkAt = (game: Pick<Game, 'belt' | 'at'>, world: string | undefined) => !!beltReach(world) && !stopAt(game, world);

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
  const { provisionsDays } = sheet(game);
  const ends = [
    ...stop.ports.map((town) => ({ to: towns[town].world, name: towns[town].name, town })),
    ...(stop.next ?? []).map((to) => ({ to, name: spotName(to) })),
  ];
  for (const end of ends)
    for (const drive of [...LOW_DRIVES, 1]) {
      const { days, deltaV } = leg(stop.id, end.to, jd, drive);
      const fuelKg = Math.ceil(burnOf(deltaV, mass, mass.tankKg, drive) * 1.1);
      if (!days || fuelKg > mass.tankKg) continue;
      const late = days > provisionsDays;
      const better = !best || (best.days > provisionsDays ? !late || days < best.days : !late && fuelKg < best.fuelKg);
      if (better) best = { ...end, days, drive, fuelKg };
    }
  return best;
}
/** Credits that stay in the purse for the fuel she still needs to reach a port. */
export const fuelMoney = (stop: WayStation, on: WayOn | undefined, fuelKg: number) =>
  on ? Math.ceil((Math.max(0, on.fuelKg - fuelKg) * stop.fuelPerTonne) / 1000) : 0;
