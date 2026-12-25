import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import { ease, fillet, mirror, sides, sweep } from '../hull-kit';
import {
  bark,
  bayBed,
  block,
  cutMouth,
  decks,
  dockMouth,
  endGrain,
  gallery,
  hullNumber,
  knotted,
  mainDrive,
  metre,
  paint,
  place,
  roadway,
  shift,
  skinOf,
  splitBow,
  thruster,
  turretPad,
  wall,
  type Mouth,
  type Splinter,
} from './us-kit';
import { berthed } from './liberty';

// USSS Leviathan, the war version of Thanatos and more than twice as long.
// The body swells amidships like the asteroid the first carrier was carved
// from. In that swell lie thirty docks for destroyers, in three rows of five
// on each side, and fighter bays burn as lit seams between the slabs over and
// under them. Everything is in thousandths of the length from the bow, and
// one metre is 0.185. USSS Kali is the same hull.
const LENGTH = 5400;
const M = metre(LENGTH);
const KEEL: Vec3 = [0, 0, -1];

// Station, half beam, deck and keel, then the corners of the section, as for
// `knotted`. The sides of the swell stand upright for the docks.
const hull = [
  [30, 42, 32, -40, 24, -16, 12, 20, 14],
  [66, 68, 52, -58, 34, -24, 16, 32, 19],
  [150, 98, 79, -78, 46, -32, 26, 48, 26],
  [235, 100, 74, -86, 48, -36, 28, 44, 26],
  [320, 107, 82, -80, 50, -40, 36, 46, 25],
  [410, 127, 97, -94, 58, -44, 42, 58, 22],
  [500, 131, 99, -101, 60, -46, 44, 58, 22],
  [590, 128, 95, -97, 60, -44, 42, 54, 22],
  [690, 106, 78, -85, 50, -38, 34, 46, 25],
  [775, 96, 79, -74, 46, -32, 28, 46, 25],
  [850, 98, 83, -74, 46, -30, 26, 48, 25],
  [912, 80, 66, -62, 38, -24, 20, 38, 22],
  [946, 60, 48, -48, 28, -18, 14, 28, 16],
];
const section = knotted();
export const skin = skinOf(hull, section);

const splinters: Splinter[] = [
  {
    y: 0,
    knots: [
      [1, 34, 34, 8],
      [10, 38, 41, 4],
      [66, 44, 60, 2],
      [140, 46, 82, 20],
    ],
  },
  {
    y: 34,
    knots: [
      [10, 22, -8, -36],
      [20, 26, -3, -44],
      [76, 30, 2, -64],
      [160, 28, -8, -83],
    ],
  },
  {
    y: 60,
    knots: [
      [26, 9, 22, -4],
      [36, 15, 28, -10],
      [86, 22, 36, -14],
      [170, 36, 38, -18],
    ],
  },
];

// The bridge, as on Thanatos: a low burl on her crown.
const bridge = [
  [446, 18, 92],
  [466, 26, 103],
  [490, 31, 108],
  [545, 32, 109],
  [580, 27, 105],
  [606, 15, 93],
];
const dome = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half * 1.2, 76],
      [half, top - 8],
      [half * 0.7, top],
    ]),
    7,
    3,
  );

/** The room of each destroyer dock in metres: length, beam and height. The door is as wide and as high. */
export const dockRoom = [345, 110, 80] as const;
const [deep, wide, high] = dockRoom.map((v) => v * M);
// Five doors in each of three rows, and three of the fifteen stand open.
const rows = [
  { z: 23.5, s: 414, open: 3 },
  { z: 0, s: 406, open: 1 },
  { z: -23.5, s: 414, open: 4 },
];
const PITCH = 42;
const flat = (s: number, z: number, side: number) => wall(s, side * ease(hull, s)[1], z, [0, side, 0]);
const doors = rows.flatMap(({ z, s, open }) => [0, 1, 2, 3, 4].map((i) => ({ s: s + i * PITCH, z, open: i === open })));
const dock = ({ s, z, open }: (typeof doors)[number], side: number): Mouth => ({
  p: flat(s, z, side),
  w: wide,
  h: high,
  depth: deep,
  proud: 4.6,
  shut: !open,
  plain: true,
});

/** The fighter bays, end to end in two seams a side: stations and a share of the way round. */
const SLOT = 145 * M;
export const seams = [
  { share: 0.665, stations: [452, 482, 512] },
  { share: 0.345, stations: [512, 542] },
];
const slots = seams.flatMap(({ share, stations }) => stations.map((s) => ({ s, share })));
const slot = ({ s, share }: (typeof slots)[number], side: number): Mouth => ({
  p: skin.seat(s, share, 0, side),
  w: SLOT,
  h: 18 * M,
  depth: 62 * M,
  proud: 4.6,
  plain: true,
});

/** Her eight cannons in four pairs: station, distance from the keel line, height and way up. */
export const cannons = [
  { s: 168, y: 30, z: 87, up: 1 },
  { s: 838, y: 30, z: 90, up: 1 },
  { s: 398, y: 34, z: 103, up: 1 },
  { s: 612, y: 34, z: -102, up: -1 },
];
/** Shelves of five chain guns in three clear rows, 45 guns a side. */
export const chains: [s: number, share: number][] = [0.41, 0.5, 0.59].flatMap((share) =>
  [246, 286, 742].map((s): [number, number] => [s, share]),
);
/** Shelves of four lasers. */
export const lasers: [s: number, share: number][] = [
  [120, 0.62],
  [330, 0.72],
  [520, 0.78],
  [690, 0.7],
  [330, 0.27],
  [470, 0.24],
  [700, 0.28],
  [828, 0.37],
];
export const STEP = 4;
export const shelf = (s: number, share: number, side = 1) => skin.seat(s, share, 7.6, side);
// Lit decks: station, share, length, decks and windows to a deck.
const lit: [number, number, number, number, number][] = [
  [205, 0.6, 15, 6, 20],
  [215, 0.42, 14, 5, 18],
  [345, 0.6, 16, 7, 20],
  [356, 0.42, 15, 5, 19],
  [420, 0.74, 17, 6, 22],
  [570, 0.7, 15, 6, 20],
  [655, 0.55, 16, 7, 20],
  [660, 0.4, 14, 5, 18],
  [790, 0.62, 15, 6, 19],
  [430, 0.3, 14, 5, 18],
];
const roads: [s0: number, s1: number, share: number][] = [
  [625, 685, 0.62],
  [345, 400, 0.33],
];
// Two free beds on the keel line, as station, height and way up.
const beds = [
  [300, 83.5, 1],
  [452, -103.5, -1],
];

/** `clear` opens every dock and puts nobody in it, for guests. */
export function geometry(clear = false) {
  const b = new HullBuilder();
  sweep(b, hull, section, paint.deep, { step: 26 });
  const taken = [
    ...chains.map(([s, t]) => [s, t, 14, 4.5]),
    ...lasers.map(([s, t]) => [s, t, 12, 4.5]),
    ...lit.map(([s, t, w, n]) => [s, t, w / 2 + 2, n * 0.35 + 2.4]),
    ...roads.map(([s0, s1, t]) => [(s0 + s1) / 2, t, (s1 - s0) / 2 + 2, 3]),
    ...slots.map(({ s, share }) => [s, share, SLOT / 2 + 2.2, 4]),
  ].map(([s, share, ds, r]) => ({ s, ds, r, ...skin.round(s, share) }));
  bark(b, hull, section, {
    seed: 'leviathan',
    width: 24,
    length: 160,
    plain: true,
    over: 0.31,
    lift: [1.6, 4.4],
    clear: (s, y, z) =>
      (y > 80 && Math.abs(z) < 34 && s > 391 && s < 597) ||
      cannons.some((c) => c.up * z > 50 && Math.hypot(s - c.s, y - c.y) < 12.5) ||
      beds.some(([d, , up]) => up * z > 50 && Math.abs(s - d) < 12 && y < 10) ||
      (z > 66 && s > 442 && s < 608 && y < 34) ||
      taken.some((t) => Math.abs(s - t.s) < t.ds && Math.hypot(y - t.y, z - t.z) < t.r),
  });
  for (const side of sides) {
    for (const door of doors) cutMouth(b, dock(door, side));
    for (const bay of slots) cutMouth(b, slot(bay, side));
  }

  // The docks. Behind an open door lies a destroyer, held by three clamps.
  for (const side of sides) {
    for (const door of doors) {
      dockMouth(b, dock({ ...door, open: door.open || clear }, side));
      if (clear || !door.open) continue;
      const berth = place(door.s, side * (ease(hull, door.s)[1] - 32), door.z, [0, 0, 1], [0, side, 0]);
      berthed(b, berth, 300 * M * 0.001);
      for (const f of [-14, 2, 18])
        for (const l of sides)
          block(b, shift(berth, f, l * 8), [-1, 1], [-1.9, 1.9], [-7, 7], paint.weathered, { round: 0 });
    }
    for (const bay of slots) {
      const mouth = slot(bay, side);
      dockMouth(b, mouth);
      // The lamps that make a lit seam of it.
      block(b, shift(mouth.p, 0, 1.3, 1), [-SLOT * 0.47, SLOT * 0.47], [-0.16, 0.16], [-0.3, 0.3], paint.window, {
        round: 0,
        glow: 1.4,
      });
      // A line of fighters 16 m long, noses out, along the lit floor.
      for (let i = 0; i < (clear ? 0 : 6); i++) {
        const q = shift(mouth.p, (i - 2.5) * 4.2, -1.1, -3);
        block(b, q, [-0.4, 0.4], [-0.25, 0.35], [-1.5, 1.5], paint.pale, { round: 0, bevel: 0 });
        block(b, q, [-1.1, 1.1], [-0.1, 0.1], [-1.5, 0.2], paint.weathered, { round: 0, bevel: 0 });
      }
    }
  }

  // Slabs of armor stand between the doors, and long strips run between the rows.
  const roll = random('leviathan-docks');
  const slab = (s: number, z: number, l: number, h: number) => {
    const r = roll(),
      tint = r < 0.3 ? paint.pale : r < 0.5 ? paint.weathered : r < 0.6 ? paint.deep : paint.plate,
      lift = 1.6 + roll() * 2.4;
    for (const side of sides)
      block(b, flat(s, z, side), [-l / 2, l / 2], [-h / 2, h / 2], [-5, lift], tint, { round: 0, bevel: 0.8 });
  };
  for (const { z, s } of rows)
    for (let i = 0; i < 4; i++) slab(s + (i + 0.5) * PITCH, z, 14 - roll() * 2.5, 13 + roll() * 3);
  for (const z of [11.7, -11.7])
    for (let s = 396; s < 592;) {
      const l = s > 552 ? 592 - s : 26 + roll() * 22;
      slab(s + l / 2, z, l - 1.4, 4);
      s += l;
    }

  // The split bow, with braking jets between the slabs.
  splitBow(b, splinters);
  endGrain(b, 0, 0, 21, 48, 15, 10, 34);
  for (const side of sides) {
    endGrain(b, 9, side * 34, -22, 26, 14, 9, 19);
    thruster(b, wall(29, side * 20, -1, [1, 0, 0]), 22, 9, 4, { jets: 2, n: 7 });
  }

  // Thrusters on every side: she is bulky and moves with grace.
  thruster(b, place(104, 0, 74), 40, 26, 8, { jets: 3, rows: 2, n: 7, drop: 22 });
  thruster(b, place(884, 0, 80), 40, 34, 9, { jets: 3, rows: 2, n: 7, drop: 20 });
  thruster(b, place(210, 0, -90, KEEL), 44, 36, 9, { jets: 3, rows: 2, n: 7, drop: 20 });
  thruster(b, place(850, 0, -80, KEEL), 44, 36, 9, { jets: 3, rows: 2, n: 7, drop: 20 });
  for (const side of sides) {
    thruster(b, skin.flank(112, -10, 5, side), 40, 18, 7, { jets: 3, n: 7, drop: 14 });
    thruster(b, skin.flank(884, 0, 5, side), 44, 30, 9, { jets: 3, rows: 2, n: 7, drop: 16 });
  }

  // Five main drives in a bundle, none of them of one length, as on Thanatos.
  mainDrive(b, 1000, 0, 0, 80, 80, 84);
  for (const side of sides) mainDrive(b, 981, side * 62, -3, 54, 58, 70, { petals: 7 });
  for (const z of [52, -53]) mainDrive(b, 967, 0, z, 46, 36, 60, { petals: 6 });

  // The seats of her guns.
  for (const { s, y, z, up } of cannons)
    for (const side of sides) turretPad(b, place(s, side * y, z, [0, 0, up]), 'XL', LENGTH, { drop: 12, flare: 1.7 });
  for (const [s, z, up] of beds) bayBed(b, place(s, 0, z, [0, 0, up]), 18, 14, { rim: 1.6, drop: 14 });
  for (const side of sides) {
    for (const [s, share] of chains) gallery(b, shelf(s, share, side), 5, STEP, 4.6, { drop: 11 });
    for (const [s, share] of lasers) gallery(b, shelf(s, share, side), 4, STEP, 4.6, { drop: 11 });
    for (const [s, share, w, n, across] of lit)
      decks(b, skin.seat(s, share, 3, side), w, n * 3.5 * M, n, across, { seed: 'lit' + s, drop: 6 });
    for (const [s0, s1, share] of roads) roadway(b, skin, M, s0, s1, share, side);
  }

  // The bridge: windows under a brow, more decks behind, and her number.
  sweep(b, bridge, dome, paint.deep, { step: 14 });
  bark(b, bridge, dome, {
    seed: 'bridge',
    low: 0.2,
    width: 16,
    length: 74,
    lift: [1.1, 2.6],
    plain: true,
    over: 0.3,
    clear: (s, y) => s < 478 && y < 22,
  });
  const brow = place(464, 0, 103, [0.76, 0, 0.65], [0, 1, 0]);
  block(b, brow, [-18, 18], [-5, 5], [-8, 1.6], paint.pale, { round: 2.4, bevel: 0.8 });
  decks(b, shift(brow, 0, 0, 2.1), 31, 5 * 3.5 * M, 5, 40, { seed: 'brow', drop: 1 });
  for (const side of sides) {
    decks(b, wall(508, side * 34, 98, [0, side, 0.2]), 26, 7 * 3.5 * M, 7, 32, { seed: 'watch', drop: 8 });
    const board = skin.seat(556, 0.86, 7, side);
    block(b, board, [-13, 13], [-7, 7], [-8, 0], paint.deep, { round: 2, bevel: 1 });
    hullNumber(b, board, '04', 9.6);
  }
  return b.geometry();
}
