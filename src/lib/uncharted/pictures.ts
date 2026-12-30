import { magpie } from './ship';
import { placeName, towns } from './towns';
import { townIds, type PlaceId, type TownId } from './types';

// Painted approaches and rooms. The interactive town streets live
// in squares.ts. See docs/UNCHARTED-ART.md for the three sets of images.
//
// Nobody stands in a room: the keeper's portrait is shown beside it.

export interface Picture {
  /** The large picture: 1920 × 1080 of a port, 1280 × 720 of a room. */
  file: string;
  /** Half that each way: 960 × 540, or 640 × 360. */
  small: string;
  /** One sentence that says what the picture shows. */
  alt: string;
}
export type RoomId = `${TownId}-${PlaceId}`;

const picture = (folder: 'ports' | 'rooms', name: string, alt: string): Picture => ({
  file: `/uncharted/${folder}/${name}.webp`,
  small: `/uncharted/${folder}/${name}-small.webp`,
  alt,
});

/** The station from outside, with her at the arm and the world behind. */
const her = magpie.name;
const arrivals: Record<TownId, string> = {
  highport: `${her} at the docking arm of a crowded ring station over the day side of Earth, with a liner nose in at the rim`,
  shackleton:
    `${her} at the arm of a tank farm with slipways and the glow of welding behind it, tankers standing off, a lunar crater below and Earth small above`,
  'phobos-yard': `${her} at the arm of a yard whose slips and lit warehouses stand on a dark moon, with Mars filling the sky behind`,
  occator: `${her} at the arm of a long glass hall with a yellow stripe with a row of small ships at its side, and Ceres with its bright spot below`,
  ishtar: `${her} moored under a raft of gas cells and tanks that rides in a yellow sky above the clouds of Venus`,
  terminator:
    `${her} at the arm of a repair dock and tank farm with a wall of bright mirrors behind it, over the line between day and night on Mercury`,
  rheasilvia: `${her} at the arm of an ochre wheel with ore haulers around it in the southern basin of Vesta`,
  'psyche-deep': `${her} at the arm of a small hall of cargo racks seen from below, with the brown metal world of Psyche overhead`,
  'pallas-freehold': `${her} at the arm of an old relay dish with odd hulls tied up around it, over grey Pallas`,
};

/** What the port has in every room of its own. */
const own: Record<TownId, string> = {
  highport: 'a blue carpet behind a brass rope',
  shackleton: 'signs against sparks over a fire bucket',
  'phobos-yard': 'crates of tomatoes on the floor',
  occator: 'the yellow line down the floor',
  ishtar: 'baskets of green hanging in yellow light',
  terminator: 'slats across the window and bars of sun on the floor',
  rheasilvia: 'ear muffs on hooks along the wall',
  'psyche-deep': 'bars across the window and a strongbox on the floor',
  'pallas-freehold': 'walls patched with panels from other ships',
};
/** What is seen through the window. */
const outside: Record<TownId, string> = {
  highport: 'Earth',
  shackleton: 'the Moon',
  'phobos-yard': 'Mars',
  occator: 'Ceres',
  ishtar: 'the sky over Venus',
  terminator: 'Mercury',
  rheasilvia: 'Vesta',
  'psyche-deep': 'Psyche',
  'pallas-freehold': 'Pallas',
};
/** What the counter of its bar serves. */
const counters: Record<TownId, string> = {
  highport: 'a counter with taps and shelves of bottles, two booths',
  shackleton: 'a breakfast counter with eggs on the hot plate and an urn, two booths',
  'phobos-yard': 'a counter with taps and shelves of bottles, two booths',
  occator: 'two soup pots on the counter, a booth, the weapon rack by the lock',
  ishtar: 'a serving counter with hot trays and an urn, two booths',
  terminator: 'a serving counter with hot trays and an urn, two booths',
  rheasilvia: 'a serving counter with hot trays and an urn under the first Halden wedge, two booths',
  'psyche-deep': 'a serving counter with hot trays and an urn, two booths',
  'pallas-freehold': 'a counter with taps and shelves of bottles, two booths',
};

/** What stands in the room of each kind, wherever it is. */
const rooms: Record<PlaceId, (town: TownId) => string> = {
  harbour: (town) => `a counter, a departure board, a rack of ship papers and a window on the pier where ${her} lies before ${outside[town]}`,
  exchange: (town) => `a counter, a price board, pods stacked by their marks and a weighing frame, with ${outside[town]} in the window`,
  yard: () => 'a counter, a gallery window on a slip with a hull in it, a parts cage and a crane hook',
  bar: (town) => `${counters[town]} and a board of pinned notes, with ${outside[town]} in the window`,
  jobs: (town) => `a wall of postings, the clerk’s desk and benches with kit left on them, with ${outside[town]} in the window`,
  claims: (town) => `a table with the belt chart lit from below, a cabinet of deeds and assay samples in a tray, with ${outside[town]} in the window`,
};

/** The arrival view of every port. */
export const portPictures = Object.fromEntries(
  townIds.map((id) => [id, picture('ports', id, `${towns[id].name} from outside: ${arrivals[id]}.`)]),
) as Record<TownId, Picture>;

/** The painted interiors also identify which rooms the 3D study renderer must preserve. */
export const paintedRooms: Partial<Record<RoomId, string>> = {
  'highport-harbour': 'blue carpet, a traffic desk and a freighter docked above Earth',
  'highport-bar': 'a steaming cup beside the booths, amber shelves behind the taps and Earth beyond the windows',
  'highport-exchange': 'a cargo scale beside the price screens with two pods ready to trade',
  'highport-yard': 'a welding arm working on a hull beyond the helmets and engine parts',
  'highport-jobs': 'plans and notices above the desk and a flight bag left by the window',
  'shackleton-bar': 'blue-striped tanks beyond the booths and hot food steaming on the counter',
  'shackleton-exchange': 'cylinders at the weighing desk and a cargo pallet waiting in the next bay',
  'shackleton-harbour': 'a freighter above the lunar surface beyond a desk with amber traffic screens',
  'shackleton-yard': 'an arc welder at work on a hull beyond a bench with gloves and a visor',
  'shackleton-jobs': 'a row of terminals and paper notices beside a window overlooking a radio dish',
  'occator-claims': 'a glowing asteroid chart between the sample cabinet and the shelves of deeds',
};

function roomDescription(id: TownId, place: PlaceId) {
  const view = paintedRooms[`${id}-${place}`] ?? `${rooms[place](id)}, and ${own[id]}`;
  return `${placeName(towns[id], place)} at ${towns[id].name}: ${view}.`;
}

/** Every room of every port, by `<port>-<place>`. A port has a row only for the places it has. */
export const roomPictures = Object.fromEntries(
  townIds.flatMap((id) =>
    towns[id].places.map((place) => [
      `${id}-${place}`,
      picture('rooms', `${id}-${place}`, roomDescription(id, place)),
    ]),
  ),
) as Partial<Record<RoomId, Picture>>;

export const roomPicture = (town: TownId, place: PlaceId): Picture | undefined => roomPictures[`${town}-${place}`];

/** The port that wears a colour: every port has its own, so a room dressed in one can be found by it. */
export const townOfInk = (ink: string): TownId | undefined => townIds.find((id) => towns[id].ink === ink);
