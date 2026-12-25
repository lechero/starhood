import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import { U, fillet, mirror, sides, sweep, type P2 } from '../hull-kit';
import {
  bark,
  bayBed,
  block,
  dockMouth,
  hatch,
  hullNumber,
  knotted,
  lug,
  mainDrive,
  moored,
  on,
  paint,
  place,
  shift,
  skinOf,
  thruster,
  turretPad,
  wall,
  type Place,
} from './us-kit';

// USSS Liberty, a slim destroyer with a split bow. Her two cannons lie back
// to back between two long cheeks, one over the keel and one under it, so
// both fire at one point. The after third is cut through from side to side by
// a landing deck. She has screens in place of windows, so her lamps are few.
// Everything is in thousandths of the length, and one metre is 3.33.
const LENGTH = 300;
const KEEL: Vec3 = [0, 0, -1];

// Station, half beam, deck and keel, then the corners of the section: half
// width of the keel, height of the chine and of the belt, half width of the
// deck, and the radius of every corner. The shoulders slope at 45 degrees.
const hull = [
  [284, 84, 57, -56, 50, -30, 28, 52, 9],
  [330, 80, 60, -59, 46, -36, 33, 48, 9],
  [440, 73, 62, -61, 42, -39, 36, 44, 9],
  [570, 75, 62, -61, 42, -39, 36, 44, 9],
  [650, 81, 61, -60, 46, -40, 34, 50, 9],
  [836, 81, 61, -60, 46, -40, 34, 50, 9],
  [900, 70, 60, -58, 42, -34, 32, 44, 9],
  [946, 52, 54, -53, 34, -30, 30, 36, 9],
];
const section = knotted();
export const skin = skinOf(hull, section);

// A cheek of the bow, about its own middle: station, half width, top and bottom.
const CHEEK = 57;
const cheek = [
  [5, 17, 30, -28],
  [22, 23, 41, -39],
  [90, 28, 51, -49],
  [190, 31, 56, -55],
  [310, 31, 57, -56],
];
const cheekSection = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.62, bottom],
      [half, bottom * 0.52],
      [half, top * 0.52],
      [half * 0.62, top],
    ]),
    8,
    3,
  );

// The bridge, an armored hump without a pane of glass: station, half width and roof.
const bridge = [
  [474, 16, 62],
  [488, 25, 75],
  [512, 29, 82],
  [566, 28, 82],
  [590, 20, 66],
];
const dome = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, 52],
      [half, top - 10],
      [half - 8, top],
    ]),
    5,
    3,
  );

// The landing deck: 51 m along the ship, open to both sides and 12 m high.
const deck = { from: 647, to: 817, floor: -24, roof: 16 };
/** The beds of missile cells along her waist, by their middles. */
export const cells = [396, 516];

// Chain guns with their coolers on the four sloping edges, and one on each
// cheek near the bow and under it. The places are the tops of the pads.
export const guns = (side: number): Place[] => [
  shift(wall(56, side * (CHEEK + 26), 0, [0, side, 0]), 0, 0, 10),
  ...[330, 456].flatMap((s) => [skin.flank(s, 48, 11, side), skin.flank(s, -49, 11, side)]),
  place(152, side * CHEEK, -64, KEEL),
];
export const lasers = (side: number): Place[] => [
  place(92, side * CHEEK, 60),
  place(536, side * 14, 90),
  skin.flank(606, 48, 9, side),
  skin.flank(566, -49, 9, side),
  place(884, side * 84, 49),
  place(884, side * 84, -47, KEEL),
];

/** A far copy of her for the dock of a carrier. The place is her middle, her
 * bow looks along it, and `k` is the size of one of her thousandths there. */
export function berthed(b: HullBuilder, p: Place, k: number) {
  const { plate, pale, weathered, deep, recess } = paint;
  const part = (from: number, to: number, y: number, w: number, z: number, h: number, tint: number, cap = tint) =>
    block(b, p, [(500 - to) * k, (500 - from) * k], [(y - w) * k, (y + w) * k], [(z - h) * k, (z + h) * k], tint, {
      round: 0,
      bevel: 3 * k,
      cap,
    });
  // Few of her knots do at this size.
  const some = (knots: number[][], ...at: number[]) => at.map((i) => knots.at(i)!);
  const o = { step: 400, cap: deep };
  moored(b, p, k, some(hull, 0, 4, -1), section, plate, o);
  moored(b, p, k, some(bridge, 1, 3), dome, pale, o);
  part(0, 291, 0, 40, 0, 8, recess);
  for (const side of sides) {
    const outline = (row: number[]) => cheekSection(row).map(([y, z]): P2 => [y + side * CHEEK, z]);
    moored(b, p, k, some(cheek, 0, 2, -1), outline, side > 0 ? plate : pale, o);
    // Cannons over and under the web, thruster blocks and drives.
    part(5, 280, 0, 11, side * 26, 11, pale, weathered);
    part(950, 1000, 0, 40, side * 33, 30, deep);
    for (const s of [157, 886]) part(s - 50, s + 50, side * 90, 13, 0, 36, weathered);
    part(647, 817, side * 80, 2, -4, 20, recess);
  }
}

export function geometry() {
  const b = new HullBuilder();
  // The body and the cheeks, plated in long strips.
  sweep(b, hull, section, paint.deep, { step: 16 });
  const within = (v: number, a: number, c: number) => v > a && v < c;
  bark(b, hull, section, {
    seed: 'liberty',
    from: 288,
    to: 930,
    width: 15,
    length: 230,
    lift: [1.4, 3.4],
    clear: (s, y, z) => {
      const slope = y > 46 && Math.abs(z) > 34;
      if (slope) return [330, 456].some((d) => Math.abs(s - d) < 37) || Math.abs(s - (z > 0 ? 606 : 566)) < 14;
      if (Math.abs(z) < 42 && y > 50)
        return (
          cells.some((d) => Math.abs(s - d) < 57) || within(s, 642, 842) || (s > 590 && Math.abs(z) < 24) || s > 844
        );
      if (z < 0) return Math.hypot(s - 400, y) < 32 || within(s, 676, 806);
      return Math.hypot(s - 412, y) < 32 || (s > 470 && s < 594 && y < 31) || Math.hypot(s - 660, y) < 32;
    },
  });
  b.cutRoom(
    [(500 - (deck.from + deck.to) / 2) * U, 81 * U, ((deck.floor + deck.roof) / 2) * U],
    [1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
    (deck.to - deck.from) * U,
    (deck.roof - deck.floor) * U,
    164 * U,
  );
  landingDeck(b);

  for (const side of sides) sweep(b, cheek, cheekSection, paint.deep, { y: side * CHEEK, step: 16 });
  bark(b, cheek, cheekSection, {
    seed: 'cheek',
    y: CHEEK,
    from: 8,
    width: 13,
    length: 170,
    lift: [1.2, 3],
    clear: (s, y, z) => {
      if (Math.abs(y) < 22 && z > 0) return Math.abs(s - 222) < 32 || Math.abs(s - 92) < 13;
      if (Math.abs(y) < 22) return Math.abs(s - 152) < 37;
      return (
        y > 0 &&
        Math.abs(z) < 34 &&
        (Math.abs(s - 56) < 36 || within(s, 98, 216) || (within(s, 230, 282) && Math.abs(z) < 18))
      );
    },
  });
  bow(b);

  // Her heavy thruster blocks, one at each corner, with jets out, up and down.
  for (const side of sides)
    for (const [s, y] of [
      [157, CHEEK + 29],
      [886, 72],
    ]) {
      const p = wall(s, side * y, 0, [0, side, 0]);
      block(b, p, [-62, 62], [-41, 41], [-24, s < 500 ? 3 : 12], paint.deep, { round: 12, bevel: 5 });
      thruster(b, shift(p, 0, 0, s < 500 ? 1 : 10), 92, 58, 12, { jets: 3, rows: 2, flank: [-1, 1], n: 12 });
      // Armor over its upper and lower edges.
      for (const l of sides)
        block(
          b,
          shift(p, 0, l * 39, 0),
          [-54, 54],
          [-6, 6],
          [-18, s < 500 ? 8 : 17],
          l > 0 ? paint.pale : paint.weathered,
          {
            round: 4,
            bevel: 2,
          },
        );
    }

  // Two main drives one over the other, like the guns, and one behind each corner.
  for (const z of [33, -33]) mainDrive(b, 1000, 0, z, 84, 62, 66, { square: 0.12 });
  for (const side of sides) mainDrive(b, 978, side * 79, 0, 40, 52, 44, { square: 0.12, petals: 6 });

  // The seats of her cannons on deck and keel, and of her small guns.
  const large = (p: Place, drop = 14) => turretPad(b, p, 'M', LENGTH, { drop, flare: 1.36 });
  large(place(412, 0, 72));
  large(place(660, 0, 72));
  large(place(400, 0, -71, KEEL));
  large(place(620, 0, -71, KEEL));
  for (const side of sides) {
    large(place(222, side * CHEEK, 66));
    for (const p of guns(side)) cooled(b, p);
    for (const p of lasers(side)) turretPad(b, p, 'S', LENGTH, { drop: 14 });
    for (const s of cells) bayBed(b, skin.flank(s, -2, 3, side), 100, 64, { rim: 4, drop: 10 });
    hatch(b, skin.flank(614, -6, 3, side), 7);
    for (const s of [470, 560]) lug(b, place(s, side * 27, -64, KEEL), 24, 14, 9);
  }

  bayBed(b, place(515, 0, -72, KEEL), 46, 40, { rim: 3, drop: 14 });

  // The drop bay under the landing deck, 36 m by 18 m, with its doors shut.
  const drop = place(741, 0, -61, KEEL);
  block(b, drop, [-66, 66], [-37, 37], [-8, 3], paint.deep, { round: 8, bevel: 2 });
  dockMouth(b, { p: shift(drop, 0, 0, 4), w: 116, h: 58, depth: 3, proud: 4, shut: true });

  // The bridge: a slit for the cameras, and the tally of her kills beside it.
  sweep(b, bridge, dome, paint.deep, { step: 8 });
  bark(b, bridge, dome, {
    seed: 'bridge',
    low: 0.3,
    width: 12,
    length: 80,
    lift: [1, 2.2],
    over: 0.2,
    clear: (s, y, z) => (Math.abs(s - 536) < 12 && y > 2 && y < 27) || (z < 73 && y > 24),
  });
  const slit = place(481, 0, 71, [0.82, 0, 0.57], [0, 1, 0]);
  block(b, slit, [-17, 17], [-5, 5], [-6, 2], paint.pale, { round: 2, bevel: 0.8 });
  block(b, slit, [-14, 14], [-2.6, 2.6], [1, 2.3], paint.recess, { round: 0.8, bevel: 0 });
  for (const f of [-9, 0, 9]) camera(b, shift(slit, f, 0, 2.2), 1.9);
  for (const side of sides) {
    const board = wall(528, side * 30.5, 70.5, [0, side, 0]);
    block(b, board, [-40, 40], [-7.5, 7.5], [-6, 0], paint.deep, { round: 2, bevel: 0.8 });
    tally(b, board);
    const plate = wall(256, side * (CHEEK + 34), 0, [0, side, 0]);
    block(b, plate, [-22, 22], [-15, 15], [-8, 0], paint.deep, { round: 4, bevel: 1.4 });
    hullNumber(b, plate, '18', 20);
  }
  return b.geometry();
}

// The web between the cheeks, with a bed for a cannon above and below, ribs
// along the walls and the forward cameras on its nose.
function bow(b: HullBuilder) {
  const web = place(150, 0, 0);
  block(b, web, [-150, 141], [-40, 40], [-8, 8], paint.recess, { round: 2, bevel: 0 });
  block(b, web, [-150, 141], [-40, 40], [-8.2, -8], paint.recess, { round: 0 });
  for (const up of sides) {
    const p = place(150, 0, up * 8, [0, 0, up]);
    for (let i = 0; i < 9; i++)
      for (const l of sides)
        block(b, shift(p, 118 - i * 28, l * 27), [-2.4, 2.4], [-6, 6], [0, 26 - Math.abs(i - 5)], paint.deep, {
          round: 0,
        });
    // Clamps on the bed, between the saddles of the gun.
    for (const f of [92, 34, -70])
      block(b, shift(p, f, 0), [-5, 5], [-20, 20], [0, 2.4], paint.weathered, { round: 1 });
  }
  const nose = wall(9, 0, 0, [1, 0, 0]);
  block(b, nose, [-26, 26], [-9, 9], [-6, 3], paint.plate, { round: 3, bevel: 1.6, cap: paint.pale });
  for (const f of [-14, 14]) camera(b, shift(nose, f, 0, 3), 4);
  block(b, nose, [-3, 3], [-1.2, 1.2], [2.8, 3.6], paint.dock, { round: 0, glow: 1.6 });
  // The ends of the cheeks: a thick plate, a braking jet behind it and a lamp.
  for (const side of sides) {
    const end = wall(5, side * CHEEK, 1, [1, 0, 0]);
    block(b, end, [-14, 14], [-25, 25], [-3, 3], paint.plate, { round: 6, bevel: 2, cap: paint.deep });
    for (const l of sides)
      block(b, shift(end, 0, l * 15, 3), [-9, 9], [-5, 5], [-1, 1.4], paint.weathered, { round: 2 });
    block(b, shift(end, 0, 0, 3), [-7, 7], [-1.4, 1.4], [-0.4, 2], paint.dock, { round: 0, glow: 1.6 });
  }
}

// A round lens in a pale ring.
function camera(b: HullBuilder, p: Place, r: number) {
  block(b, p, [-r, r], [-r, r], [-1, r * 0.4], paint.pale, { round: r * 0.8, bevel: r * 0.1 });
  block(b, p, [-r * 0.6, r * 0.6], [-r * 0.6, r * 0.6], [0, r * 0.5], paint.drive, {
    round: r * 0.5,
    bevel: 0,
    glow: 0.5,
  });
}

// The drive's own blue, turned down: the coolant between the fins.
const COOLANT = 0x34546e;
// A chain gun fires 8,000 rounds a minute, so her seat stands between two
// stacks of fins with coolant between them and a vent at either end.
function cooled(b: HullBuilder, p: Place) {
  block(b, p, [-35, 35], [-13, 13], [-16, -6], paint.deep, { round: 4, bevel: 2 });
  turretPad(b, p, 'S', LENGTH, { drop: 8 });
  for (const end of sides) {
    for (let i = 0; i < 4; i++) {
      const f = end * (13.5 + i * 4.6);
      block(b, p, [f - 0.7, f + 0.7], [-11.5, 11.5], [-7, -0.8 - i * 0.4], i % 2 ? paint.plate : paint.pale, {
        round: 0,
        bevel: 0.4,
      });
      if (i < 3)
        block(b, shift(p, end * (15.8 + i * 4.6), 0), [-0.8, 0.8], [-9, 9], [-7, -5], COOLANT, { round: 0, glow: 0.6 });
    }
    block(b, shift(p, end * 31.6, 0, -6), [-2, 2], [-8, 8], [-1, 1.6], paint.weathered, {
      round: 0.8,
      cap: paint.recess,
    });
  }
}

// 223 corvettes, 118 frigates, 52 destroyers and 7 cruisers, from the bottom up.
function tally(b: HullBuilder, p: Place) {
  let l = -6;
  for (const [count, rows, h] of [
    [223, 4, 1],
    [118, 2, 1.3],
    [52, 1, 1.7],
    [7, 1, 2.4],
  ]) {
    const n = Math.ceil(count / rows),
      pitch = Math.min(74 / n, h * 1.5);
    for (let i = 0; i < count; i++) {
      const f = -37 + ((i % n) + 0.5) * pitch,
        y = l + Math.floor(i / n) * (h + 0.4),
        w = pitch * 0.3;
      b.quad(
        on(p, f - w, y, 0.12),
        on(p, f + w, y, 0.12),
        on(p, f + w, y + h, 0.12),
        on(p, f - w, y + h, 0.12),
        paint.marking,
        0.2,
      );
    }
    l += rows * (h + 0.4) + 0.3;
  }
}

// The landing deck. A shuttle stands on either side with her nose forward, a
// gangway leads from her to the lit door in the bulkhead, and the pads behind
// them are free.
function landingDeck(b: HullBuilder) {
  const { from, to, floor, roof } = deck,
    s = (from + to) / 2,
    [x, y] = [(to - from) / 2, 82];
  const base = place(s, 0, floor),
    top = place(s, 0, roof, KEEL),
    h = roof - floor;
  b.quad(on(base, -x, -y, 0), on(base, x, -y, 0), on(base, x, y, 0), on(base, -x, y, 0), paint.plate, 0.34);
  b.quad(on(top, -x, -y, 0), on(top, x, -y, 0), on(top, x, y, 0), on(top, -x, y, 0), paint.deep, 0.1);
  for (const end of sides)
    b.quad(
      on(base, end * x, -y, 0),
      on(base, end * x, y, 0),
      on(base, end * x, y, h),
      on(base, end * x, -y, h),
      paint.plate,
      0.26,
    );
  for (const f of [-60, -20, 20, 60]) {
    block(b, shift(top, f, 0), [-1.4, 1.4], [-66, 66], [0, 1.6], paint.dock, { round: 0, glow: 1.5 });
    block(b, shift(top, f + 8, 0), [-2, 2], [-80, 80], [0, 4], paint.plate, { round: 0 });
  }
  // The columns on the keel line, and the lit door behind the gangways.
  for (const f of [-82, -30, 30])
    block(b, shift(base, f, 0), [-3, 3], [-4, 4], [0, h], paint.pale, { round: 1.4, bevel: 0 });
  const door = shift(base, x, 0);
  block(b, door, [-2.4, 0], [-11, 11], [0, 15], paint.pale, { round: 0, bevel: 0 });
  block(b, door, [-2.9, -2], [-7, 7], [0.4, 11], paint.window, { round: 0, bevel: 0, glow: 0.9 });
  for (const side of sides) {
    // The frame of the opening stands over the plates beside it.
    const lip = wall(s, side * 81, (floor + roof) / 2, [0, side, 0]);
    for (const l of sides) {
      block(
        b,
        lip,
        [-x - 9, x + 9],
        l > 0 ? [h / 2 - 0.5, h / 2 + 9] : [-h / 2 - 9, 0.5 - h / 2],
        [-7, l > 0 ? 7 : 5],
        paint.pale,
        { round: 2.4, bevel: 1.6 },
      );
      block(b, lip, l > 0 ? [x - 0.5, x + 9] : [-x - 9, 0.5 - x], [-h / 2, h / 2], [-7, 6], paint.plate, {
        round: 2,
        bevel: 1.6,
      });
    }
    for (let i = 0; i < 7; i++)
      block(b, shift(lip, (i - 3) * 27, -h / 2 - 4, 5), [-3, 3], [-0.8, 0.8], [-0.4, 0.5], paint.dock, {
        round: 0,
        glow: 1.5,
      });
    shuttle(b, shift(base, 34, side * 45, 5));
    // The gangway, with its rails.
    const way = shift(base, 80, side * 26);
    block(b, way, [-5, 5], [-18, 18], [0, 4], paint.pale, { round: 0, cap: paint.weathered });
    for (const f of [-4.6, 4.6]) block(b, way, [f - 0.4, f + 0.4], [-18, 18], [4, 7.6], paint.marking, { round: 0 });
    // The free pad: a painted square with a lamp at each corner.
    const pad = shift(base, -52, side * 43, 0.15);
    for (const end of sides) {
      b.quad(
        on(pad, end * 27, -27, 0),
        on(pad, end * 29, -27, 0),
        on(pad, end * 29, 27, 0),
        on(pad, end * 27, 27, 0),
        paint.marking,
        0.5,
      );
      b.quad(
        on(pad, -27, end * 27, 0),
        on(pad, 27, end * 27, 0),
        on(pad, 27, end * 25, 0),
        on(pad, -27, end * 25, 0),
        paint.marking,
        0.5,
      );
      for (const l of sides)
        block(b, shift(pad, end * 28, l * 26), [-1.2, 1.2], [-1.2, 1.2], [0, 1], paint.dock, { round: 0, glow: 1.6 });
    }
  }
}

// A drop shuttle of 24 m by 11 m by 7 m on her skids, nose forward.
function shuttle(b: HullBuilder, p: Place) {
  const body = [
    [40, 5, 3, 9],
    [32, 10, 1, 14],
    [14, 13, 0, 18],
    [-30, 13, 0, 18],
    [-40, 10, 3, 16],
  ].map(([f, w, z0, z1]) =>
    fillet(
      [
        [-w, z0],
        [w, z0],
        [w * 0.94, z1 * 0.7],
        [w * 0.6, z1],
        [-w * 0.6, z1],
        [-w * 0.94, z1 * 0.7],
      ],
      1.6,
      1,
    ).map(([l, u]) => on(p, f, l, u)),
  );
  b.skin(body, paint.weathered, paint.deep);
  block(b, p, [23, 33], [-6, 6], [8, 15.2], paint.recess, { round: 1.5, bevel: 1 });
  for (const side of sides) {
    // The engine pods on stub wings, and the skids.
    block(b, shift(p, -16, side * 15.6, 6), [-15, 14], [-3, 3], [0, 8], paint.plate, { round: 2, bevel: 1.4 });
    block(b, shift(p, -32, side * 15.6, 7), [-1.4, 0], [-2.2, 2.2], [0, 5], paint.drive, { round: 0, glow: 0.9 });
    block(b, shift(p, 0, side * 8, -5), [-26, 24], [-1, 1], [0, 5.4], paint.pale, { round: 0 });
  }
}
