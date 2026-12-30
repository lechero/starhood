import { designFor, designs, facilitiesFor, facilityKey, type Design, type Port } from '../flight/ship-stations';
import { keepers, towns, type KeeperId } from './towns';
import { pick, roll, type PlaceId, type TownId } from './types';

type World = 'earth' | 'moon';
type Service = Exclude<PlaceId, 'claims'>;
export type Bay = Service | 'airlock';
export interface StationFloor {
  number: number;
  rooms: Bay[];
  /** A lone bay can sit on either side of the lift. */
  right: boolean;
}

export interface StationScene {
  key: string;
  name: string;
  world: World;
  role: string;
  vista: string;
  floors: StationFloor[];
}

const home = { earth: towns.highport, moon: towns.shackleton };
const layoutVersion = 'orbital-decks-1';
const specialty: Partial<Record<Design, Service>> = {
  shipyard: 'yard', drydock: 'yard', foundry: 'yard', terminal: 'exchange',
  logistics: 'jobs', rescue: 'harbour', depot: 'harbour', habitat: 'bar',
};

/** Build once from the flight registry. No random state is stored in a save.
 * Each row is a continuous passage to the common lift. On taller stations
 * the narrower decks occupy the two ends of the shaft. */
export function composeStation(port: Port, count?: number): StationScene {
  const world = port.id;
  if (world !== 'earth' && world !== 'moon') throw new Error('No station kit for ' + world);
  const key = facilityKey(port);
  const seed = [layoutVersion, key];
  const design = designFor(port);
  const primary = specialty[design];
  const rooms: Bay[] = home[world].places.filter((p): p is Service => p !== 'claims');
  rooms.push('airlock');
  // Shuffle only this berth. Put the specialist at the shuttle entrance on
  // some stations and leave the other facilities free to use either side.
  for (let i = rooms.length - 1; i > 0; i--) {
    const j = Math.floor(roll(...seed, 'shuffle', i) * (i + 1));
    [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
  }
  const n = count ?? pick([3, 3, 4], ...seed, 'height');
  if (!Number.isInteger(n) || n < 1 || n > rooms.length) throw new RangeError('Each deck needs at least one room');
  const sizes = Array<number>(n).fill(Math.floor(rooms.length / n));
  const start = Math.floor((n - rooms.length % n) / 2);
  for (let i = 0; i < rooms.length % n; i++) sizes[start + i]++;
  if (primary && roll(...seed, 'entrance') < 0.5) {
    const lock = rooms.indexOf('airlock');
    // Find a berth on an occupied deck so the pair never straddles the lift.
    const pairs = sizes.flatMap((size, row) => size > 1 ? [sizes.slice(0, row).reduce((a, b) => a + b, 0)] : []);
    if (pairs.length) {
      const first = pick(pairs, ...seed, 'pier');
      const side = pick([0, 1], ...seed, 'lock');
      [rooms[first + side], rooms[lock]] = ['airlock', rooms[first + side]];
      const other = first + 1 - side;
      const service = rooms.indexOf(primary);
      [rooms[other], rooms[service]] = [primary, rooms[other]];
    }
  }
  const floors = sizes.map((size, i) => ({
    number: n - i,
    rooms: rooms.splice(0, size),
    right: size === 1 && roll(...seed, 'side', i) < 0.5,
  }));
  const light = pick(['day', 'dusk', 'night'], ...seed, 'orbit');
  return {
    key, name: port.name, role: designs[design].name, world, floors,
    vista: '/uncharted/stations/' + world + '-' + light,
  };
}

export const stations = (['earth', 'moon'] as const).flatMap((world) =>
  facilitiesFor(world).map((port) => composeStation(port)),
);
const byKey = new Map(stations.map((station) => [station.key, station]));

type Location = { berth?: Port; passage?: { state: 'underway' | 'keeping'; to: string } };

/** A support site is a rendezvous. A plotted destination is never a berth. */
export function stationAt(town: TownId, location: Location) {
  const key = location.berth ? facilityKey(location.berth) : location.passage?.state === 'keeping' ? location.passage.to : undefined;
  const station = key && byKey.get(key);
  return station && station.world === towns[town].world ? station : undefined;
}

export const moduleArt = (world: World, bay: Bay) => '/uncharted/modules/' + world + '-' + bay + '.webp';

export interface Contact {
  name: string;
  background: string;
  portrait: string;
}

export interface Conversation extends Contact {
  speaker: KeeperId;
}

/** The two layers can also be supplied independently by a ship contact. */
export function conversation(station: StationScene, place: PlaceId, answered = false): Conversation | undefined {
  const speaker = home[station.world].keepers[place];
  if (!speaker || place === 'claims') return;
  const room = place !== 'harbour' && !station.key.endsWith('/0') && roll(layoutVersion, station.key, place, 'interior') < 0.35 ? 'hub' : station.world;
  const pose = speaker === 'tin-aguiar' && answered ? 'tin-aguiar-toast' : speaker;
  return {
    speaker,
    name: keepers[speaker].name,
    portrait: '/uncharted/speakers/' + pose + '.webp',
    background: '/uncharted/interiors/' + room + '-' + place + '.webp',
  };
}
