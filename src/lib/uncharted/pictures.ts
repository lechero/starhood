import { dressOf, roomOf } from './port-kit';
import { moonTowns } from './moon-office';
import { magpie } from './ship';
import { placeName, towns } from './towns';
import { townIds, type PlaceId, type TownId } from './types';

// The nine arrival views are stills from the flight scene. Ashore the
// 46 counters share the 17 painted interiors, by dress and service.
// The keeper's portrait is shown beside the room.
export interface Picture {
  /** The large picture: 1920 × 1080 of a port, 1280 × 720 of a room. */
  file: string;
  /** Half that each way: 960 × 540, or 640 × 360. */
  small: string;
  /** One sentence that says what the picture shows. */
  alt: string;
}
export type RoomId = `${TownId}-${PlaceId}`;

const arrival = (name: string, alt: string): Picture => ({
  file: `/uncharted/ports/${name}.webp`,
  small: `/uncharted/ports/${name}-small.webp`,
  alt,
});

/** The station from outside, with her at the arm and the world behind. */
const her = magpie.name;
const arrivals: Record<TownId, string> = {
  highport: `${her} at the docking arm of a crowded wheel station over the day side of Earth, with a liner nose in at the rim, and the Ring going by behind it with one of its great towers, the gray harbor of the Navy and a stretch that is still bare frames`,
  shackleton:
    `${her} at the arm of a tank farm with slipways and the glow of welding behind it, tankers standing off, the grey limb of the Moon below and Earth small above`,
  'phobos-yard': `${her} at the arm of a yard whose slips and lit warehouses stand on a dark moon, with Mars filling the sky behind`,
  occator: `${her} at the arm of a long hall of cargo racks with a row of small ships at its side, and Ceres with its bright spot below`,
  ishtar: `${her} moored under a raft of gas cells and tanks that rides in a yellow sky above the clouds of Venus`,
  terminator:
    `${her} at the arm of a repair dock and tank farm with a wall of bright mirrors behind it, over the line between day and night on Mercury`,
  rheasilvia: `${her} at the arm of a ring station with ore haulers about it, over the cratered southern basin of Vesta`,
  'psyche-deep': `${her} at the arm of a small hall of cargo racks seen from below, with the brown metal world of Psyche overhead`,
  'pallas-freehold': `${her} at the arm of an old relay dish with odd hulls tied up around it, over grey Pallas`,
  callisto: `${her} at the arm of a station under a thick roof of ice, over the ringed crater of Callisto, with Jupiter and two of its moons beyond`,
  titan: `${her} at the arm of a harbour with a ferry slip and round tanks, above the orange haze of Titan, with Saturn and its rings behind`,
  titania: `${her} at the arm of a long mast with tanks at both ends, over the canyons of Titania, with pale Uranus on its side and its thin rings upright`,
  triton: `${her} at the arm of a long open dock with a long ship in it, over the pink ice of Triton and its dark geysers, with blue Neptune beyond`,
  pluto: `${her} at the arm of a small lamp house on a mast, over the pale heart of Pluto, with Charon beyond and the Sun no more than a bright star`,
};

const rooms: Record<PlaceId, string> = {
  harbour: 'a departure board above the harbour counter and ship papers',
  exchange: 'a weighing frame at the counter between stacks of cargo pods',
  yard: 'a hull on the slip behind the counter, with a crane hook above it',
  bar: 'a warm galley counter and seats for the off-duty shift',
  jobs: 'a desk in front of a wall of pinned notices, with benches either side',
  claims: 'a glowing chart table, a cabinet of deeds and samples of ore',
};

/** The arrival view of every port. */
export const portPictures = Object.fromEntries(
  townIds.map((id) => [id, arrival(id, `${towns[id].name} from outside: ${arrivals[id]}.`)]),
) as Record<TownId, Picture>;

/** Every room of every port, by `<port>-<place>`. A port has a row only for the places it has. */
export const roomPictures = Object.fromEntries(
  townIds.flatMap((id) =>
    towns[id].places.map((place) => [
      `${id}-${place}`,
      { ...roomOf(dressOf[id], place), alt: `${placeName(towns[id], place)} at ${towns[id].name}: ${rooms[place]}.` },
    ]),
  ),
) as Partial<Record<RoomId, Picture>>;
// The ground office of a port by a moon is not among its places before there is a company. It has the chart table of the works.
const groundRooms = new Map<TownId, Picture>(moonTowns.map((id) => [id, { ...roomOf(dressOf[id] === 'core' ? 'works' : dressOf[id], 'claims'), alt: `${placeName(towns[id], 'claims')} at ${towns[id].name}: ${rooms.claims}.` }]));

export const roomPicture = (town: TownId, place: PlaceId): Picture | undefined => roomPictures[`${town}-${place}`] ?? (place === 'claims' ? groundRooms.get(town) : undefined);

/** The port that wears a colour: every port has its own, so a room dressed in one can be found by it. */
export const townOfInk = (ink: string): TownId | undefined => townIds.find((id) => towns[id].ink === ink);
