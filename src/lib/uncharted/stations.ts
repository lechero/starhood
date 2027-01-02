import { designFor, designs, facilitiesFor, facilityKey, type Design, type Port } from '../flight/ship-stations';
import { dressOf, figureOf, groundOf } from './port-kit';
import { ownerAt, type StationOwner } from './owners';
import { roomPicture } from './pictures';
import { townOn, towns, type KeeperId } from './towns';
import { pick, roll, townIds, type PlaceId, type TownId } from './types';

/** The owner's office and the captains' lounge belong to the individual station. The painted
 * storefronts and their keyboard shortcuts belong to the town. */
export type StationDoor = 'office' | 'lounge';
export type Door = PlaceId | StationDoor;
export const isStationDoor = (door: string | undefined): door is StationDoor => door === 'office' || door === 'lounge';
export const LOUNGE = 'Lounge';
export type Bay = Door | 'airlock';
export interface StationFloor {
  number: number;
  rooms: Bay[];
  /** A lone bay can sit on either side of the lift. */
  right: boolean;
}

export interface StationScene {
  key: string;
  name: string;
  town: TownId;
  world: string;
  role: string;
  owner: StationOwner;
  vista: { file: string; small: string };
  floors: StationFloor[];
}

const layoutVersion = 'orbital-decks-1';
const specialty: Partial<Record<Design, PlaceId>> = {
  shipyard: 'yard', drydock: 'yard', foundry: 'yard', terminal: 'exchange',
  logistics: 'jobs', rescue: 'harbour', depot: 'harbour', habitat: 'bar',
};

/** Build once from the flight registry. No random state is stored in a save.
 * Each row is a continuous passage to the common lift. On taller stations
 * the narrower decks occupy the two ends of the shaft. */
export function composeStation(port: Port, count?: number): StationScene {
  const world = port.id;
  const town = townOn(world);
  if (!town) throw new Error('No station kit for ' + world);
  const key = facilityKey(port);
  const seed = [layoutVersion, key];
  const design = designFor(port);
  const primary = specialty[design];
  const rooms: Bay[] = [...town.places, 'office', 'lounge', 'airlock'];
  // Shuffle only this berth. Put the specialist at the shuttle entrance on
  // some stations and leave the other facilities free to use either side.
  for (let i = rooms.length - 1; i > 0; i--) {
    const j = Math.floor(roll(...seed, 'shuffle', i) * (i + 1));
    [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
  }
  const n = count ?? Math.max(Math.ceil(rooms.length / 2), pick([3, 3, 4], ...seed, 'height'));
  if (!Number.isInteger(n) || n < 1 || n > rooms.length) throw new RangeError('Each deck needs at least one room');
  const sizes = Array<number>(n).fill(Math.floor(rooms.length / n));
  const start = Math.floor((n - rooms.length % n) / 2);
  for (let i = 0; i < rooms.length % n; i++) sizes[start + i]++;
  if (primary && rooms.includes(primary) && roll(...seed, 'entrance') < 0.5) {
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
  const sky = '/uncharted/stations/' + world + '-' + pick(['day', 'dusk', 'night'], ...seed, 'orbit');
  const ground = groundOf(town.id, 'wide');
  return {
    key, name: port.name, role: designs[design].name, town: town.id, world, floors, owner: ownerAt(town.id, port),
    vista: world === 'earth' || world === 'moon'
      ? { file: sky + '.webp', small: sky + '-small.webp' }
      : { file: ground.file, small: ground.small },
  };
}

export const stations = townIds.flatMap((id) =>
  facilitiesFor(towns[id].world).map((port) => composeStation(port)),
);
const byKey = new Map(stations.map((station) => [station.key, station]));

type Location = { berth?: Port; passage?: { state: 'underway' | 'keeping'; to: string } };

/** A support site is a rendezvous. A plotted destination is never a berth. */
export function stationAt(town: TownId, location: Location) {
  const key = location.berth ? facilityKey(location.berth) : location.passage?.state === 'keeping' ? location.passage.to : undefined;
  const station = key && byKey.get(key);
  return station && station.town === town ? station : undefined;
}

/** The copy of a speaker or a pod at the size of a pod (scripts/uncharted-phone-pictures.ts). */
export const smallOf = (file: string) => file.replace('.webp', '-small.webp');
/** The four transparent rooms from Station studies, option B. The other pods are drawn inline. */
export const podArt: Partial<Record<Door, string>> = {
  office: '/uncharted/pods/B-authority-small.webp',
  exchange: '/uncharted/pods/B-shop-small.webp',
  yard: '/uncharted/pods/B-shipyard-small.webp',
  bar: '/uncharted/pods/B-bar-small.webp',
};

/** Port, industrial and belt cabins share the same connectors. */
export function moduleArt(station: StationScene, bay: Bay): string {
  const dress = dressOf[station.town];
  if (bay === 'office') {
    if (!towns[station.town].places.includes('claims')) return '/uncharted/modules/belt-claims.webp';
    // Use the other kit’s desk so it remains distinct from both the job board and claims.
    return moduleArt(station, 'jobs').includes('moon-') ? '/uncharted/modules/earth-jobs.webp' : '/uncharted/modules/moon-jobs.webp';
  }
  // The bar of the same station, which the deck plan turns round and lights in
  // violet. The largest stations have no room left in their budget for one more.
  if (bay === 'lounge') return moduleArt(station, 'bar');
  if (bay === 'claims') return '/uncharted/modules/belt-claims.webp';
  const kit = station.world === 'moon' || dress === 'works' ? 'moon'
    : dress === 'frontier' ? pick(['earth', 'moon'], station.key, bay) : 'earth';
  return '/uncharted/modules/' + kit + '-' + bay + '.webp';
}

export const representative = (owner: StationOwner) => owner.kind === 'government' ? 'harbour' : 'exchange';

export interface Conversation {
  speaker: KeeperId;
  background?: string;
  portrait: string;
  standing: boolean;
}

/** Keep the same host whichever way the player entered the room. Beyond
 * Earth and the Moon use the local room painting and the doorway figure. */
export function conversation(station: StationScene, door: Door, answered = false): Conversation | undefined {
  // In the lounge whoever is in port does the talking.
  if (door === 'lounge') return;
  const place = door === 'office' ? representative(station.owner) : door;
  const speaker = towns[station.town].keepers[place];
  if (!speaker) return;
  const local = station.world === 'earth' || station.world === 'moon';
  const standing = !local && speaker !== 'broker' && speaker !== 'agent';
  const room = place !== 'harbour' && !station.key.endsWith('/0') && roll(layoutVersion, station.key, place, 'interior') < 0.35 ? 'hub' : station.world;
  const pose = speaker === 'tin-aguiar' && answered ? 'tin-aguiar-toast' : speaker;
  return {
    speaker, standing,
    portrait: standing ? figureOf(speaker).file : '/uncharted/speakers/' + pose + '.webp',
    background: door === 'claims' && local ? roomPicture(station.town, 'claims')?.file : door === 'office' ? '/uncharted/interiors/hub-exchange.webp'
      : local ? '/uncharted/interiors/' + room + '-' + place + '.webp' : undefined,
  };
}

/** Everything outside the street kit used by pods, deck plans or conversations. */
export function stationFiles() {
  // Each pod, and the large picture it is made from.
  const files = new Set(Object.values(podArt).flatMap((file) => [file, file.replace('-small', '')]));
  for (const station of stations) {
    files.add(station.vista.file);
    files.add(station.vista.small);
    for (const bay of station.floors.flatMap((f) => f.rooms)) {
      files.add(moduleArt(station, bay));
      if (bay === 'airlock' || bay === 'lounge') continue;
      const contact = conversation(station, bay)!;
      if (contact.background) files.add(contact.background);
      files.add(contact.portrait);
      if (!contact.standing) files.add(smallOf(contact.portrait));
      files.add(conversation(station, bay, true)!.portrait);
    }
  }
  return [...files].filter((file) => /^\/uncharted\/(stations|modules|interiors|speakers|pods)\//.test(file));
}
