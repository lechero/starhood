import { Quaternion, Vector3, type BufferGeometry, type InstancedBufferAttribute } from 'three';
import { StationKit, type P } from '../station-kit';
import { HARBOR, lap, patrols } from './navy-patrol';
import { follow, route, type Plan, type Route, type Sight, type Stop } from './navy-routes';
import { blink, lamp, navyGeometry, navyLander, navyWing } from './navy-ships';
import { aboard, DOCK, EDGE, navyCrane, PAD, piers, YARD } from './navy-yard';

// Norfolk at work: fighters that fly from the Yorktown and come back to her,
// landers between the Tarawa and the quay, boats in the channels, carts on the
// piers and two cranes over the dry dock. All of it is a round that closes.

const haze = 0x929ca3,
  pale = 0xb4bdc2,
  tar = 0x1c2126,
  white = 0xf2f5f6,
  orange = 0xd9692a,
  yellow = 0xf0b72f,
  amber = 0xffb04a,
  red = 0xff3b22,
  green = 0x35e08a,
  glass = 0x9fdcf0;

// ---- The small craft ------------------------------------------------------

/** A harbor boat: a blunt orange bow, a wheelhouse and an amber lamp that flashes. */
export function navyBoat(): BufferGeometry {
  const k = new StationKit(0.5);
  k.pod(-1, 0, 0, 40, 13, 9, tar, { along: 'x', round: 0.5, bevel: 4 });
  k.box(-2, 0, 4.9, 34, 11, 1, orange);
  k.box(-5, 0, 8.4, 12, 8, 6.4, white);
  k.box(-4, 0, 10, 12.6, 8.6, 1.9, glass, 0, 1);
  k.box(-5, 0, 12.2, 13, 9, 1, haze);
  k.tube([-8, 0, 12], [-8, 0, 20], 0.5, pale, { sides: 4 });
  for (const s of [-1, 1]) k.patch(lamp(4, s * 6.2, 6, 0.6), s > 0 ? red : green, 2, true);
  k.patch(lamp(-8, 0, 20.6, 0.8), amber, blink(0.2), true);
  k.patch(lamp(18, 0, 6.4, 0.9), white, 2.2, true);
  return k.geometry();
}
/** A cart for stores, with its lamps on. */
export function navyCart(): BufferGeometry {
  const k = new StationKit(0.5);
  k.box(-2, 0, 1.7, 17, 6.6, 2.2, tar);
  k.box(-4, 0, 4, 11, 6, 2.6, yellow);
  k.box(6, 0, 4, 4.4, 6, 4, white);
  k.box(8.3, 0, 4.8, 0.4, 5, 1.6, glass, 0, 0.9);
  k.patch(lamp(9, 0, 2.4, 0.5), 0xfff0cf, 2.4, true);
  k.patch(lamp(-11, 0, 2.6, 0.4), red, 1.6, true);
  k.patch(lamp(5, 0, 6.6, 0.4), amber, blink(0.6), true);
  return k.geometry();
}

// ---- Where they go --------------------------------------------------------

const yorktown = (s: number, y: number, z = 15.15) => aboard('yorktown', s, y, z);
/** The middle of her landing lane. */
const lane = (s: number) => yorktown(s, -5 + ((s - 9) * 26.5) / 137);
/** As far south as the last turn before the lane, on the line of it. */
const before = (y: number, z: number): P => {
  const [a, b] = [lane(28), lane(94)];
  return [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y, z];
};
const [out, bow] = [yorktown(159, -8), yorktown(252, -6.2)];
/** From the lift to the catapult, off over the name of the harbor, round by the great tower, and back over her stern. */
const flight: Plan = {
  speed: 95,
  bank: 0.9,
  stops: [
    { at: yorktown(148, -24.5, 12.1), size: 0, burn: 0, wait: 18, pace: 3 },
    { at: yorktown(148, -24.5), burn: 0, wait: 1.5 },
    { at: yorktown(148, -8.1), burn: 0, turn: 14, speed: 6 },
    { at: out, burn: 0.5, wait: 7 },
    { at: bow, burn: 1.5, turn: 900, speed: 85 },
    { at: [bow[0] + ((bow[0] - out[0]) * (330 - bow[1])) / (bow[1] - out[1]), 330, 200], burn: 1.5, turn: 400 },
    { at: [-2100, 330, 250], turn: 400 },
    { at: [-2100, -2350, 260], turn: 400 },
    { at: before(-2350, 215), burn: 0.6, turn: 400, speed: 88 },
    { at: lane(28), burn: 0.4, turn: 1000, speed: 62 },
    { at: lane(94), burn: 0, wait: 3 },
    { at: lane(107), burn: 0, turn: 16, speed: 8 },
    { at: yorktown(104, -7), burn: 0, turn: 16, speed: 8 },
    { at: yorktown(78, -8), burn: 0, turn: 16, speed: 8 },
    { at: yorktown(78, -24.5), burn: 0, wait: 2, pace: 3 },
    { at: yorktown(78, -24.5, 12.1), size: 0, burn: 0, wait: 0, pace: 12 },
  ],
};

const spot = aboard('tarawa', 132, 8, 16.1),
  towards = Math.atan2(PAD[1] - spot[1], PAD[0] - spot[0]);
/** Part of the way from the deck of the Tarawa to the quay, so high. */
const over = (share: number, z: number): P => [
  spot[0] + (PAD[0] - spot[0]) * share,
  spot[1] + (PAD[1] - spot[1]) * share,
  z,
];
const ferry: Plan = {
  speed: 46,
  stops: [
    { at: spot, nose: Math.PI / 2, wait: 16 },
    { at: over(0, 235), nose: towards, turn: 50, speed: 14 },
    { at: over(0.4, 235), nose: towards },
    { at: over(0.6, 235), nose: towards },
    { at: over(1, 235), nose: towards, turn: 50, speed: 14 },
    { at: over(1, PAD[2]), nose: towards, wait: 18 },
    { at: over(1, 300), nose: towards + Math.PI, turn: 50, speed: 14 },
    { at: over(0.6, 300), nose: towards + Math.PI },
    { at: over(0.4, 300), nose: towards + Math.PI },
    { at: over(0, 300), nose: towards + Math.PI, turn: 50, speed: 14 },
  ],
};

/** Round by these corners, all of them as wide. */
const loop = (speed: number, turn: number, z: number, corners: [x: number, y: number][]): Plan => ({
  speed,
  stops: corners.map(([x, y]) => ({ at: [x, y, z], turn })),
});
const channels: Plan[] = [
  // Down one channel, round the middle pier and up the next, and back beside it.
  loop(16, 45, 10, [
    [-640, -380],
    [-640, -1310],
    [320, -1310],
    [320, -390],
    [190, -390],
    [190, -1200],
    [-520, -1200],
    [-520, -380],
  ]),
  loop(16, 25, 10, [
    [900, -400],
    [900, -1080],
    [450, -1080],
    [450, -400],
    [510, -400],
    [510, -1005],
    [820, -1005],
    [820, -400],
  ]),
  loop(14, 45, 10, [
    [-1590, -380],
    [-1590, -1420],
    [-1480, -1420],
    [-1480, -380],
  ]),
];

const QUAY = 1.1,
  PIER = -2.6;
/** Along the quay to the east, down every pier and up again on its other side, and back along the quay. */
const carts: Plan = {
  speed: 17,
  stops: [
    { at: [-YARD.half + 100, EDGE + 36, QUAY], turn: 7, speed: 8 },
    ...piers.flatMap(({ x, long, wide }): Stop[] => {
      const aside = Math.round(wide * 0.325),
        end = EDGE - long * 0.945;
      return [-1, 1].flatMap((s): Stop[] => {
        const way: Stop[] = [
          { at: [x + s * aside, EDGE + 36, QUAY], turn: 14, speed: 10 },
          { at: [x + s * aside, EDGE - 2, QUAY], turn: 50 },
          { at: [x + s * aside, EDGE - 32, PIER], turn: 50 },
          { at: [x + s * aside, end, PIER], turn: 12, speed: 8 },
        ];
        return s < 0 ? way : way.reverse();
      });
    }),
    { at: [YARD.half - 100, EDGE + 36, QUAY], turn: 7, speed: 8 },
    { at: [YARD.half - 100, EDGE + 50, QUAY], turn: 7, speed: 8 },
    { at: [-YARD.half + 100, EDGE + 50, QUAY], turn: 7, speed: 8 },
  ],
};

/** A crane goes to and fro over its own half of the dock. */
const rails = (south: number): Plan => ({
  speed: 7,
  stops: (
    [
      [-45, 14],
      [-170, 10],
      [-220, 16],
      [-100, 9],
    ] as const
  ).map(([y, wait]) => ({ at: [(DOCK.x0 + DOCK.x1) / 2, EDGE + y - south, 0], nose: 0, wait })),
});

// ---- All of them ----------------------------------------------------------

/** What a mesh of many has for each of them: her place and size, her turn, and how long her flames are. */
export interface Places {
  spot: Pick<InstancedBufferAttribute, 'setXYZW'>;
  turn: Pick<InstancedBufferAttribute, 'setXYZW'>;
  burn: Pick<InstancedBufferAttribute, 'setX'>;
}
/** Puts the n-th of a mesh where she is after so many seconds, in the frame of the band. */
export type Mover = (seconds: number, places: Places, n: number) => void;

const sight: Sight = { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 },
  // From the frame of the harbor to that of the band: a quarter turn about x.
  hung = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
/** A craft on a way of the harbor, so many seconds ahead of the clock. */
export const moves =
  (way: Route, behind: number): Mover =>
  (seconds, { spot, turn, burn }, n) => {
    const { at, turn: turned, size, burn: flame } = follow(way, seconds + behind, sight);
    turned.premultiply(hung);
    spot.setXYZW(n, HARBOR.x + at.x, HARBOR.y - at.z, HARBOR.z + at.y, size);
    turn.setXYZW(n, turned.x, turned.y, turned.z, turned.w);
    burn.setX(n, flame);
  };
const rounds = patrols.map((patrol) =>
  patrol.ships.map((ship): Mover => (seconds, { spot, turn, burn }, n) => {
    lap(patrol, ship, seconds, spot, turn, n);
    burn.setX(n, 1);
  }),
);

/** Everything that goes a way of its own in the harbor, and how many of them share it. */
export const ways = {
  flight: { route: route(flight), craft: 4, first: 64 },
  ferry: { route: route(ferry), craft: 2, first: 30 },
  channels: { route: route(channels[0]), craft: 4, first: 20 },
  basin: { route: route(channels[1]), craft: 2, first: 12 },
  west: { route: route(channels[2]), craft: 1, first: 8 },
  carts: { route: route(carts), craft: 14, first: 5 },
  north: { route: route(rails(0)), craft: 1, first: 0 },
  south: { route: route(rails(290)), craft: 1, first: 40 },
};
/** They keep the same distance, in seconds. */
const on = (...names: (keyof typeof ways)[]) =>
  names.flatMap((name) => {
    const { route, craft, first } = ways[name];
    return Array.from({ length: craft }, (_, i) => moves(route, first + (i * route.seconds) / craft));
  });

/** What moves about the harbor: a shape, and everyone who has it. */
export const squads: { name: string; build: () => BufferGeometry; movers: Mover[] }[] = [
  { name: 'Navy/patrol', build: () => navyGeometry('decatur', 'flight', '105'), movers: rounds[0] },
  { name: 'Navy/wing', build: navyWing, movers: [...rounds[1], ...on('flight')] },
  { name: 'Navy/lander', build: navyLander, movers: on('ferry') },
  { name: 'Navy/boat', build: navyBoat, movers: on('channels', 'basin', 'west') },
  { name: 'Navy/cart', build: navyCart, movers: on('carts') },
  { name: 'Navy/crane', build: navyCrane, movers: on('north', 'south') },
];
