import type { Class } from '../../../lib/flight/registry';
import type { FactionId } from '../../../lib/world/factions';
import type { NearTownId, TownId } from '../../../lib/uncharted/types';

// How a port dresses its rooms: the world in the window, the owner's emblem,
// the colour of the walls and of the light, and one thing of its own. The six
// sets are built once and take all of this from here.

/** The one thing a port has in every room. */
export type Own =
  | 'carpet' // Highport: the side with the carpet
  | 'sparks' // Shackleton: a row of signs about sparks
  | 'tomatoes' // Phobos Yard: the food for the belt goes out through here
  | 'line' // Occator: the yellow line down the middle
  | 'gardens' // Ishtar: people live among gardens
  | 'shade' // Terminator: crews work in the shade behind the mirrors
  | 'noise' // Rheasilvia: the refinery never stops, so neither does the noise
  | 'locks' // Psyche Deep: small, bare and very heavily locked
  | 'patches'; // Pallas Freehold: patched with panels from forty kinds of ship

export interface Look {
  /** The world in the window, and the place on it that faces the room. */
  world: string;
  face: [lat: number, lon: number];
  /** How far off it is, in its own radii. */
  away: number;
  /** Where its edge stands in the window, in degrees above the middle of the glass, and how far right of the glass its own middle is. */
  limb: number;
  aside: number;
  /** Where the sun stands for that world, as the camera sees it. */
  sun: [number, number, number];
  /** The colour of the sky where the port has one: no star is seen through it. */
  haze?: number;
  /** Whose emblem hangs on the wall. Nobody owns Pallas Freehold: the raider crews call it home. */
  owner: FactionId;
  wall: number;
  /** The lower part of the wall. */
  dado: number;
  floor: number;
  ceiling: number;
  counter: number;
  /** The lamps overhead, the light that fills the room, and how bright the room is. */
  key: number;
  fill: number;
  level: number;
  /** What its bar puts on the counter. */
  serves: 'drinks' | 'breakfast' | 'meals' | 'soup';
  /** The hull on the slip of its yard. */
  slip: Class;
  own: Own;
}

/** These rooms are studies: the game shows painted grounds. The ports beyond the belt never had one. */
export const looks: Record<NearTownId, Look> = {
  highport: {
    world: 'earth',
    face: [3, 12],
    away: 2.15,
    limb: 2,
    aside: 7,
    sun: [0.5, 0.62, 0.6],
    owner: 'earth-accord',
    wall: 0x6f86a6,
    dado: 0x263a58,
    floor: 0x3b4658,
    ceiling: 0x2a3444,
    counter: 0x2c4a73,
    key: 0xf2f7ff,
    fill: 0x7fb4ff,
    level: 1.05,
    serves: 'drinks',
    slip: 'Courier',
    own: 'carpet',
  },
  shackleton: {
    world: 'moon',
    face: [-64, 12],
    away: 1.8,
    limb: 1.5,
    aside: 5,
    sun: [0.66, 0.5, 0.56],
    owner: 'selene',
    wall: 0xb4b9c2,
    dado: 0x6c727d,
    floor: 0x5d626c,
    ceiling: 0x3c4048,
    counter: 0x8a909b,
    key: 0xffffff,
    fill: 0xc9c2e6,
    level: 1.12,
    serves: 'breakfast',
    slip: 'Tanker',
    own: 'sparks',
  },
  'phobos-yard': {
    world: 'mars',
    face: [-10, -70],
    away: 2.77,
    limb: 4.6,
    aside: 9,
    sun: [0.45, 0.6, 0.66],
    owner: 'mars-commonwealth',
    wall: 0x9a543c,
    dado: 0x4c2a22,
    floor: 0x4a3833,
    ceiling: 0x2e2220,
    counter: 0x5e3426,
    key: 0xffd9b0,
    fill: 0xff8a5c,
    level: 1,
    serves: 'drinks',
    slip: 'Frigate',
    own: 'tomatoes',
  },
  occator: {
    world: 'ceres',
    face: [-10, 61],
    away: 1.9,
    limb: 2.5,
    aside: 4,
    sun: [0.5, 0.66, 0.56],
    owner: 'occator',
    wall: 0x3f6069,
    dado: 0x223940,
    floor: 0x2b3a40,
    ceiling: 0x1c282d,
    counter: 0x28474f,
    key: 0xdff8ff,
    fill: 0x58d6e6,
    level: 0.95,
    serves: 'soup',
    slip: 'Prospector',
    own: 'line',
  },
  ishtar: {
    world: 'venus',
    face: [10, 40],
    away: 1.07,
    limb: 1.5,
    aside: 0,
    haze: 0xf0d9a0,
    sun: [0.3, 0.8, 0.5],
    owner: 'independents',
    wall: 0xc2a257,
    dado: 0x74602c,
    floor: 0x6a5632,
    ceiling: 0x4a3c20,
    counter: 0x8a6a34,
    key: 0xffe9a8,
    fill: 0xf2c36b,
    level: 1.1,
    serves: 'meals',
    slip: 'Courier',
    own: 'gardens',
  },
  terminator: {
    world: 'mercury',
    face: [8, 30],
    away: 1.12,
    limb: 2,
    aside: 0,
    sun: [0.92, 0.3, 0.24],
    owner: 'earth-accord',
    wall: 0x45393a,
    dado: 0x2a2321,
    floor: 0x2f2826,
    ceiling: 0x1c1817,
    counter: 0x5a4234,
    key: 0xfff0cc,
    fill: 0xff8a2c,
    level: 0.92,
    serves: 'meals',
    slip: 'Hauler',
    own: 'shade',
  },
  rheasilvia: {
    world: 'vesta',
    face: [-75, 20],
    away: 1.25,
    limb: 2.4,
    aside: 3,
    sun: [0.5, 0.6, 0.62],
    owner: 'halden',
    wall: 0x7f7b62,
    dado: 0x46452f,
    floor: 0x3b3a2e,
    ceiling: 0x27271e,
    counter: 0x5c5a38,
    key: 0xfff0c8,
    fill: 0xc2b070,
    level: 1,
    serves: 'meals',
    slip: 'Prospector',
    own: 'noise',
  },
  'psyche-deep': {
    world: 'psyche',
    face: [0, 0],
    away: 1.3,
    limb: 2,
    aside: 3,
    sun: [0.6, 0.5, 0.62],
    owner: 'halden',
    wall: 0x505a69,
    dado: 0x2a313c,
    floor: 0x252a32,
    ceiling: 0x171b21,
    counter: 0x3a4452,
    key: 0xd6e4ff,
    fill: 0x8aa2c8,
    level: 0.9,
    serves: 'meals',
    slip: 'Hauler',
    own: 'locks',
  },
  'pallas-freehold': {
    world: 'pallas',
    face: [20, 10],
    away: 2.15,
    limb: 3,
    aside: 5,
    sun: [0.5, 0.62, 0.6],
    owner: 'raiders',
    wall: 0x5a4444,
    dado: 0x2e2222,
    floor: 0x2c2626,
    ceiling: 0x1d1818,
    counter: 0x4a3030,
    key: 0xffc8a6,
    fill: 0xd06a6a,
    level: 0.95,
    serves: 'drinks',
    slip: 'Cutter',
    own: 'patches',
  },
};
