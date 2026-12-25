import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import { ease, fillet, mirror, sides, sweep } from '../hull-kit';
import {
  bark,
  bayBed,
  block,
  cutMouth,
  decks,
  dockMouth,
  gallery,
  hatch,
  hullNumber,
  mainDrive,
  metre,
  on,
  paint,
  place,
  shift,
  skinOf,
  thruster,
  turretPad,
  wall,
  type Mouth,
  type Place,
} from './us-kit';
import { berthed } from './valor';

// USSS Thanatos, a carrier like a piece of driftwood 2,400 m long. Broad slabs
// of armor follow a grain over a body that swells into burls, one under each
// of her four great cannons. Ten docks for whole frigates open between the
// slabs. Everything is in thousandths of the length from the bow, and one
// metre is 0.417. The small things carry her size: windows on decks 3.5 m
// apart, shelves of 8 m guns, and roads behind glass with 9 m buses on them.
const LENGTH = 2400;
const M = metre(LENGTH);
const KEEL: Vec3 = [0, 0, -1];

// Station, half beam, deck and keel, then the corners of the section: half
// width of the keel, height of the chine and of the belt, half width of the
// deck, and the radius of every corner. No two of them swell at one station.
const hull = [
  [34, 44, 34, -40, 24, -16, 12, 20, 15],
  [70, 66, 52, -58, 34, -22, 16, 32, 20],
  [160, 101, 82, -74, 42, -28, 24, 46, 25],
  [235, 112, 91, -78, 46, -30, 27, 50, 27],
  [335, 90, 70, -95, 50, -34, 24, 40, 25],
  [440, 121, 76, -86, 50, -32, 30, 50, 28],
  [540, 108, 92, -72, 46, -28, 28, 46, 26],
  [645, 126, 88, -76, 54, -32, 30, 54, 28],
  [705, 118, 91, -82, 52, -32, 30, 52, 28],
  [790, 90, 66, -95, 50, -32, 24, 38, 25],
  [868, 94, 72, -78, 42, -28, 24, 42, 25],
  [912, 80, 64, -64, 38, -24, 20, 38, 22],
  [944, 60, 48, -50, 28, -18, 14, 28, 16],
];
const section = ([, half, top, bottom, keel, chine, belt, deck, round]: number[]) =>
  fillet(
    mirror([
      [keel, bottom],
      [half, chine],
      [half, belt],
      [deck, top],
    ]),
    round,
    3,
  );
export const skin = skinOf(hull, section);

// Her end is split like a log: one slab above and two below, none of them of
// one length. Station, half width, top and bottom.
const splinters = [
  {
    y: 0,
    knots: [
      [0, 30, 38, 10],
      [12, 34, 46, 6],
      [70, 40, 62, 4],
      [150, 44, 82, 20],
    ],
  },
  {
    y: 30,
    knots: [
      [13, 20, -10, -40],
      [24, 24, -5, -48],
      [80, 28, 0, -66],
      [170, 28, -8, -84],
    ],
  },
  {
    y: 56,
    knots: [
      [30, 9, 24, -4],
      [42, 14, 30, -10],
      [90, 21, 38, -14],
      [170, 36, 40, -18],
    ],
  },
];
const splinter = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.8, bottom],
      [half, bottom + (top - bottom) * 0.3],
      [half, top - (top - bottom) * 0.3],
      [half * 0.8, top],
    ]),
    6,
    2,
  );

// The bridge lies in a low burl on her crown: station, half width and roof.
const bridge = [
  [430, 20, 82],
  [452, 30, 97],
  [480, 36, 104],
  [540, 38, 106],
  [585, 32, 101],
  [612, 18, 90],
];
const dome = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half * 1.2, 70],
      [half, top - 9],
      [half * 0.7, top],
    ]),
    8,
    3,
  );

/** The room of each frigate dock in metres: length, beam and height. The door is as wide and as high. */
export const dockRoom = [190, 60, 50] as const;
const [deep, wide, high] = dockRoom.map((v) => v * M);
// Five docks a side. Three of the ten stand open.
const docks = [372, 452, 532, 612, 692];
const open = (s: number, side: number) => (side > 0 ? s === 452 || s === 612 : s === 532);
const flat = (s: number, z: number, side: number) => wall(s, side * ease(hull, s)[1], z, [0, side, 0]);
const dock = (s: number, side: number): Mouth => ({
  p: flat(s, 0, side),
  w: wide,
  h: high,
  depth: deep,
  proud: 6,
  shut: !open(s, side),
});
// The two fighter bays: slots 145 m long and 16 m high.
const slot = (side: number): Mouth => ({
  p: flat(238, 0, side),
  w: 145 * M,
  h: 16 * M,
  depth: 62 * M,
  proud: 6,
});

// What stands on her port side and is mirrored, as a station and a share of
// the way round from the keel to the crown.
export const cannons = [
  { s: 250, z: 101, up: 1 },
  { s: 700, z: 101, up: 1 },
  { s: 335, z: -104, up: -1 },
  { s: 785, z: -104, up: -1 },
];
export const mounts: [s: number, share: number][] = [
  [176, 0.75],
  [398, 0.8],
  [640, 0.78],
  [150, 0.24],
  [470, 0.2],
  [650, 0.22],
];
/** Shelves of four guns: chain guns, then lasers. */
export const shelves: [s: number, share: number][] = [
  [120, 0.6],
  [310, 0.66],
  [500, 0.66],
  [570, 0.3],
  [830, 0.6],
  [250, 0.32],
  [390, 0.3],
  [560, 0.72],
  [760, 0.66],
];
export const PITCH = 7;
// Two free beds on the keel line, 72 m by 50 m, as station, height and way up.
const beds = [
  [372, 79, 1],
  [560, -81, -1],
];
export const pad = (s: number, share: number, side = 1) => skin.seat(s, share, 10, side);
export const shelf = (s: number, share: number, side = 1) => skin.seat(s, share, 8.5, side);
// Lit decks: station, share, length, decks and windows to a deck.
const lit: [number, number, number, number, number][] = [
  [205, 0.62, 26, 5, 15],
  [340, 0.61, 22, 6, 13],
  [420, 0.38, 28, 4, 17],
  [452, 0.62, 30, 5, 18],
  [600, 0.61, 24, 6, 14],
  [655, 0.37, 30, 5, 18],
  [745, 0.4, 24, 6, 14],
  [780, 0.55, 28, 5, 16],
  [860, 0.42, 20, 5, 12],
];
// Roads: from station to station, and a share of the way round.
const roads = [
  [650, 720, 0.63],
  [500, 566, 0.38],
];

export function geometry() {
  const b = new HullBuilder();
  sweep(b, hull, section, paint.deep, { step: 18 });
  const taken = [
    ...mounts.map(([s, t]) => [s, t, 11, 11]),
    ...shelves.map(([s, t]) => [s, t, 19, 6]),
    ...lit.map(([s, t, w, rows]) => [s, t, w / 2 + 2, rows * 0.75 + 3]),
    ...roads.map(([s0, s1, t]) => [(s0 + s1) / 2, t, (s1 - s0) / 2 + 2, 5]),
  ].map(([s, share, ds, r]) => ({ s, ds, r, ...skin.round(s, share) }));
  bark(b, hull, section, {
    seed: 'thanatos',
    width: 27,
    length: 175,
    plain: true,
    over: 0.6,
    lift: [1.6, 4.8],
    clear: (s, y, z) =>
      (Math.abs(z) < 14 && docks.some((d) => Math.abs(s - d) < 16)) ||
      (Math.abs(z) < 5 && Math.abs(s - 238) < 33) ||
      cannons.some((c) => c.up * z > 50 && Math.hypot(s - c.s, y) < 21) ||
      beds.some(([d, , up]) => up * z > 40 && Math.abs(s - d) < 20 && y < 15) ||
      (z > 60 && s > 426 && s < 614 && y < 40) ||
      taken.some((t) => Math.abs(s - t.s) < t.ds && Math.hypot(y - t.y, z - t.z) < t.r),
  });
  for (const side of sides) {
    for (const s of docks) cutMouth(b, dock(s, side));
    cutMouth(b, slot(side));
  }

  // The docks, with a frigate at her berth behind every open door, and three
  // clamps on her back.
  for (const side of sides) {
    for (const s of docks) {
      const mouth = dock(s, side);
      dockMouth(b, mouth);
      if (!open(s, side)) continue;
      const berth = place(s, side * (ease(hull, s)[1] - 41), -1, [0, 0, 1], [0, side, 0]);
      berthed(b, berth, 160 * M * 0.001);
      for (const f of [-20, 0, 20])
        for (const l of sides)
          block(b, shift(berth, f, l * 9, 0), [-1.6, 1.6], [-2.4, 2.4], [-9, 9], paint.weathered, { round: 0 });
    }
    dockMouth(b, slot(side));
    for (let i = 0; i < 7; i++) fighter(b, on(slot(side).p, (i - 3) * 8, -2.6, -5), side);
  }

  // The split end, with four braking jets between the slabs.
  for (const { y, knots } of splinters)
    for (const side of y ? sides : [1]) sweep(b, knots, splinter, paint.deep, { y: side * y, step: 24 });
  for (const { y, knots } of splinters)
    bark(b, knots, splinter, {
      seed: 'end' + y,
      y,
      from: knots[0][0] + 1,
      width: 20,
      length: 62,
      plain: true,
      over: 0.2,
    });
  // Their end grain: watch rooms above, sensor slots below.
  const grain = (s: number, y: number, z: number, w: number, h: number, rows: number) => {
    const p = wall(s, y, z, [1, 0, 0]);
    block(b, p, [-w / 2 - 3, w / 2 + 3], [-h / 2 - 3, h / 2 + 3], [-3, 0], paint.weathered, { round: 4, bevel: 1.4 });
    decks(b, p, w, h, rows, Math.round(w / 1.6), { seed: 'grain' + s, drop: 0 });
  };
  grain(0, 0, 24, 42, 14, 7);
  for (const side of sides) grain(12, side * 30, -25, 22, 12, 5);
  for (const side of sides) thruster(b, wall(33, side * 17, -1, [1, 0, 0]), 22, 9, 4, { jets: 2, n: 10 });

  // Thrusters on every side. She stops like a small ship.
  thruster(b, place(118, 0, 80), 46, 34, 9, { jets: 3, rows: 2, n: 10, drop: 24 });
  thruster(b, place(864, 0, 78), 46, 40, 10, { jets: 3, rows: 2, n: 10, drop: 20 });
  thruster(b, place(222, 0, -88, KEEL), 50, 40, 9, { jets: 3, rows: 2, n: 10, drop: 20 });
  thruster(b, place(890, 0, -80, KEEL), 46, 40, 10, { jets: 3, rows: 2, n: 10, drop: 24 });
  for (const side of sides) {
    thruster(b, skin.flank(108, -8, 5, side), 40, 18, 7, { jets: 3, n: 10, drop: 14 });
    thruster(b, skin.flank(884, 0, 5, side), 44, 30, 9, { jets: 3, rows: 2, n: 10, drop: 16 });
  }

  // Five main drives in a bundle, none of them of one length.
  mainDrive(b, 1000, 0, 0, 84, 84, 84);
  for (const side of sides) mainDrive(b, 978, side * 63, -4, 54, 58, 70);
  for (const z of [54, -56]) mainDrive(b, 966, 0, z, 44, 34, 60, { petals: 6 });

  // The seats of her guns.
  for (const { s, z, up } of cannons) {
    const p = place(s, 0, z, [0, 0, up]);
    turretPad(b, p, 'XL', LENGTH, { drop: 16 });
    // A walkway round the ring, with a lamp at every eighth of it.
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * (Math.PI / 4);
      block(
        b,
        shift(p, 18.6 * Math.cos(a), 18.6 * Math.sin(a), -1.6),
        [-0.6, 0.6],
        [-0.6, 0.6],
        [-1, 0.8],
        paint.dock,
        {
          round: 0,
          glow: 1.5,
        },
      );
    }
  }
  for (const [s, z, up] of beds) bayBed(b, place(s, 0, z, [0, 0, up]), 30, 21, { rim: 2, drop: 14 });
  for (const side of sides) {
    for (const [s, share] of mounts) turretPad(b, pad(s, share, side), 'M', LENGTH, { drop: 14, flare: 2 });
    for (const [s, share] of shelves) gallery(b, shelf(s, share, side), 4, PITCH, 7, { drop: 12 });
    for (const [s, share, w, rows, n] of lit)
      decks(b, skin.seat(s, share, 3, side), w, rows * 1.5, rows, n, { seed: 'lit' + s, drop: 6 });
    for (const [s0, s1, share] of roads) road(b, s0, s1, share, side);
    // Airlocks for the envoys' shuttles.
    for (const s of [290, 730]) hatch(b, skin.flank(s, 4, 6, side), 2.6);
  }

  // The bridge: two rows of windows under a brow, and more decks behind.
  sweep(b, bridge, dome, paint.deep, { step: 14 });
  bark(b, bridge, dome, {
    seed: 'bridge',
    low: 0.2,
    width: 17,
    length: 74,
    lift: [1.2, 3],
    plain: true,
    over: 0.3,
    clear: (s, y) => s < 468 && y < 27,
  });
  const brow = place(452, 0, 96, [0.8, 0, 0.6], [0, 1, 0]);
  block(b, brow, [-22, 22], [-7, 7], [-9, 2], paint.pale, { round: 3, bevel: 1 });
  decks(b, shift(brow, 0, 0, 2.6), 36, 6, 3, 24, { seed: 'brow', drop: 1 });
  for (const side of sides) {
    decks(b, wall(500, side * 41, 94, [0, side, 0.2]), 34, 6, 4, 20, { seed: 'watch', drop: 8 });
    const board = skin.seat(560, 0.84, 7, side);
    block(b, board, [-15, 15], [-8, 8], [-8, 0], paint.deep, { round: 2, bevel: 1 });
    hullNumber(b, board, '01', 11);
  }
  return b.geometry();
}

// A fighter of 16 m on the launch line, nose out: a body and two wings.
function fighter(b: HullBuilder, o: Vec3, side: number) {
  const p: Place = { o, f: [0, side, 0], l: [-side, 0, 0], u: [0, 0, 1] };
  block(b, p, [-3.3, 3.3], [-0.7, 0.7], [0, 1.5], paint.pale, { round: 0, bevel: 0.4 });
  b.quad(on(p, 1, 0, 0.7), on(p, -3, 3, 0.7), on(p, -3, -3, 0.7), on(p, 1, 0, 0.7), paint.weathered);
}

// A road behind glass that follows the flank, with lamps along it, a frame
// every 15 m and a bus or two under way.
function road(b: HullBuilder, s0: number, s1: number, share: number, side: number) {
  const n = Math.round((s1 - s0) / 6),
    pitch = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const p = skin.seat(s0 + (i + 0.5) * pitch, share, 3, side),
      f = pitch / 2 + 0.2;
    block(b, p, [-f, f], [-2.6, 2.6], [-6, 0], paint.recess, { round: 0 });
    // The road bed, the lamps over it and the frame of the glass.
    b.quad(on(p, -f, -1.6, 0.1), on(p, f, -1.6, 0.1), on(p, f, 1.6, 0.1), on(p, -f, 1.6, 0.1), paint.window, 0.32);
    block(b, p, [-f, f], [1.1, 1.5], [0, 0.5], paint.window, { round: 0, glow: 1.4 });
    for (const l of sides) block(b, p, [-f, f], l > 0 ? [1.7, 2.9] : [-2.9, -1.7], [-3, 1.6], paint.pale, { round: 0 });
    block(b, p, [f - 0.7, f], [-1.8, 1.8], [0, 1.3], paint.deep, { round: 0 });
    if (i % 5 === 2) block(b, p, [-1.9, 1.9], [-1.6, -0.3], [0, 1], paint.marking, { round: 0, glow: 0.3 });
  }
}
