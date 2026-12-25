import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, ball, bell, both, ease, fillet, finish, mirror, ring, slab, spot, sweep, tube, turned, U, type P2, type P3 } from '../parts';
import { gallery, panel, skinned, slanted } from '../kit-bosphuraq';
import {
  array,
  block,
  blue,
  capsules,
  cells,
  chalk,
  ciws,
  clad,
  core,
  cradle,
  daylight,
  deck,
  door,
  drive,
  gunhouse,
  haze,
  inscribe,
  navy,
  panes,
  rail,
  royal,
  rungs,
  screen,
  shade,
  signal,
  slate,
  slateBlue,
  steel,
  strakes,
  strokes,
  tower,
  void_,
  wall,
  white,
  type Storey,
  type Wall,
} from '../kit-human';

// UNS Courageous, the first warship humanity drew for itself. Her designers
// went back to what they knew: a raked stem, a flared bow, an armoured belt,
// guns on the centre line, a tower amidships and a flight deck aft.

// Station, half width at the deck, at the knuckle, at the chine and at the
// keel, then the heights of the deck, the knuckle, the chine and the keel.
const hull = [
  [0, 2.4, 1.6, 0.9, 0.5, 48, 43, 39, 35],
  [6, 5.6, 3.6, 1.6, 0.8, 48, 40, 30, 23],
  [22, 14, 8, 3, 1.4, 47, 35, 14, 0],
  [48, 25, 15, 6, 3, 45.4, 30, -2, -21],
  [85, 36, 25, 12, 6, 43.2, 26, -14, -41],
  [135, 46, 38, 23, 13, 40.6, 22, -24, -55],
  [205, 54, 50, 38, 23, 38, 18, -30, -61],
  [300, 60, 60, 52, 33, 35.6, 15, -33, -63],
  [430, 63, 66, 60, 39, 34, 14, -34, -63],
  [740, 63, 67, 61, 40, 34, 14, -34, -63],
  [800, 56, 60, 54, 35, 33, 13, -34, -61],
  [850, 38, 40, 38, 25, 32, 11, -34, -57],
  [952, 34, 36, 34, 22, 31, 10, -33, -54],
];
const frame = ([, d, k, c, f, top, knuckle, chine, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [f, bottom],
      [c, chine],
      [k, knuckle],
      [d, top],
    ]),
    1.6,
    2,
  );
const side = skinned(hull, frame, 2);
const topOf = (s: number) => ease(hull, s)[5],
  beam = (s: number) => ease(hull, s)[1];

// One of the four drive nacelles, about its own middle: station, half width
// and half height. They stand at the corners of a square stern.
const nacelle = [
  [786, 9, 7],
  [806, 17, 15],
  [830, 22, 20],
  [968, 22, 20],
  [980, 20.5, 18.5],
];
const berths: P2[] = [
  [40, 9.5],
  [40, -36.5],
];
const metres = 640,
  m = 1000 / metres;

function build(open: boolean) {
  const b = new HullBuilder(),
    muzzles: Vec3[] = [];

  sweep(b, hull, frame, navy, { step: 40, cap: shade });

  // ---- The sides. An armoured belt under white upper plates, with a dark
  // trench between them for pipes, lamps and guns.
  strakes(b, side, [10, 84, 160, 278, 394, 472, 550, 628, 706, 776], [2.16, 2.93], white, { lift: 1.6, lean: 4, step: 26 });
  strakes(b, side, [26, 92, 168], [1.12, 1.88], chalk, { lift: 1.4, lean: 9, step: 22 });
  strakes(b, side, [172, 264, 356, 448, 540, 632, 700, 776], [1.14, 1.86], chalk, { lift: 4.2, lean: 9, gap: 3 });
  // On the belt lie blocks of armour, fourteen metres long, that a yard can
  // change one at a time. A few are newer than the rest.
  [[1.2, 1.38], [1.42, 1.6], [1.64, 1.81]].forEach((u, row) =>
    strakes(b, side, Array.from({ length: 22 }, (_, i) => 290 + row * 5 + i * 22.6), u as P2, (i) => ((i * 7 + row * 5) % 11 === 0 ? haze : (i * 3 + row) % 7 === 2 ? white : chalk), { lift: 5.4, gap: 1.6, lean: 3 }),
  );
  strakes(b, side, [120, 240, 360, 480, 600, 700, 776], [0.98, 1.08], blue, { lift: 2.4, gap: 1.4, lean: 1.5 });
  strakes(b, side, [96, 190, 284, 378, 472, 566, 660, 770], [0.5, 0.92], (i) => (i % 3 === 1 ? steel : haze), { lift: 1.8, lean: 8, gap: 3 });
  strakes(b, side, [120, 214, 300, 402, 490, 590, 684, 790], [0.1, 0.46], (i) => (i % 3 === 2 ? haze : steel), { lift: 1.4, lean: -6, gap: 3 });
  both((s) => {
    // The slash behind the bow, one broad stripe and one narrow.
    for (const [at, end] of [[214, 262], [270, 282]]) {
      panel(b, side, [at, end], [1.14, 1.86], s, blue, { lift: 4.8, fore: slanted(-34), aft: slanted(-34), cols: 2, rim: royal });
      panel(b, side, [at - 40, end - 40], [2.16, 2.93], s, blue, { lift: 2.2, fore: slanted(-24), aft: slanted(-24), cols: 2, rim: royal });
    }
    // Broadside missile hatches in the upper plates, and vents between them.
    for (let i = 0; i < 14; i++) {
      const at = 452 + i * 20.5 + Math.floor(i / 4) * 12;
      panel(b, side, [at, at + 15], [2.32, 2.8], s, chalk, { lift: 2.8, rim: shade, cols: 1, step: 40 });
      panel(b, side, [at + 2, at + 4.5], [2.4, 2.72], s, i % 4 ? blue : signal, { lift: 3.1, cols: 1, step: 40 });
    }
    // Thrusters to turn her, fore and aft: a dark tunnel in a white ring.
    for (const [at, u] of [[116, 0.72], [130, 0.72], [144, 0.72], [752, 2.55], [764, 2.55]] as P2[]) {
      const w = (u < 1 ? 1 / 40 : 1 / 21) * 3.9,
        o = (q: number, l: number) => Array.from({ length: 12 }, (_, i) => side(at + 3.9 * q * Math.cos((i * Math.PI) / 6), u + w * q * Math.sin((i * Math.PI) / 6), s, l));
      b.shell([o(1.25, 0.6), o(1.2, 2.8), o(0.95, 2.8), o(0.8, 2), o(0, 2)], (j) => (j < 2 ? white : j < 3 ? steel : void_));
      b.quad(side(at - 0.5, u - w * 0.8, s, 2.4), side(at + 0.5, u - w * 0.8, s, 2.4), side(at + 0.5, u + w * 0.8, s, 2.4), side(at - 0.5, u + w * 0.8, s, 2.4), haze);
    }
    // Doors in the side with a step under them, where a boat comes alongside.
    for (const at of [246, 442, 600, 724]) {
      const on: Wall = (x, h, l = 0) => side(at + (s > 0 ? x : -x), 2.14 + h / 21, s, 2 + l);
      door(b, on, 0, 1.5, [m, m]);
      slate(b, on, [-3, 3], [0, 0.8], 2.6, steel, { rim: shade });
    }
    // Vents and covers in the lower plates.
    for (let i = 0; i < 11; i++) {
      const at = 220 + i * 50 + (i % 3) * 6;
      if (i % 2) for (let k = 0; k < 4; k++) panel(b, side, [at + k * 3, at + k * 3 + 1.8], [0.62, 0.8], s, shade, { lift: 2.1, cols: 1, step: 40 });
      else {
        panel(b, side, [at, at + 9], [0.6, 0.78], s, chalk, { lift: 2.6, rim: shade, cols: 1, step: 40 });
        panel(b, side, [at + 2, at + 3.4], [0.64, 0.74], s, steel, { lift: 3, cols: 1, step: 40 });
      }
    }
    // The bilge keel: a long low fin that also sheds heat.
    for (let i = 0; i < 9; i++) {
      const at = 316 + i * 44,
        foot = (d: number, u: number) => side(at + d, u, s, 0.5),
        tip = (d: number) => side(at + d, 0.97, s, 7.5);
      b.quad(foot(2, 0.94), foot(41, 0.94), tip(37), tip(8), i % 3 === 1 ? blue : steel);
      b.quad(foot(2, 1), foot(41, 1), tip(37), tip(8), steel);
      b.quad(foot(2, 0.94), foot(2, 1), tip(8), tip(8), haze);
    }
    // Pipes and boxes in the trench.
    for (const [u, r] of [[1.94, 1.5], [2.03, 1.1]])
      tube(b, [200, 330, 460, 590, 700, 780].map((at): P3 => {
        const [, y, z] = side(at, u, s, 0.6);
        return [at, y / U, z / U];
      }), r, u < 2 ? steel : haze, { n: 5 });
    for (let i = 0; i < 23; i++) {
      const at = 236 + i * 23.4 + (i % 3) * 3,
        [x, y, z] = side(at, 2.0, s, 0.4);
      b.box(x, y, z, (5 + (i % 4) * 2.4) * U, 2.2 * U, (4 + (i % 3)) * U, i % 5 === 2 ? chalk : steel);
    }
  });
  // Her number on the bow, her name behind the slash.
  inscribe(b, side, '301', [96, 158], 1.24, 1 / 60, royal, { height: 27, lift: 2.6, weight: 5 });
  inscribe(b, side, 'COURAGEOUS', [286, 384], 2.4, 1 / 23, royal, { height: 10.5, lift: 2.5, weight: 1.8 });
  // One line of small ports, broken by frames.
  gallery(b, side, [180, 770], 2.07, 0.035, 4.4, { band: 0, tint: daylight, lift: 1.4, skip: 4 });
  gallery(b, side, [226, 756], 0.86, 0.045, 5.2, { band: 0, tint: daylight, lift: 1.7, skip: 3 });
  // Marks for the pilots of tugs, up the stem and at the stern.
  both((s) => {
    for (const at of [88, 784]) for (let i = 0; i < 9; i++) b.quad(side(at, 1.2 + i * 0.075, s, 2), side(at + (i % 2 ? 2 : 3.6), 1.2 + i * 0.075, s, 2), side(at + (i % 2 ? 2 : 3.6), 1.22 + i * 0.075, s, 2), side(at, 1.22 + i * 0.075, s, 2), at < 100 ? royal : white);
  });

  // Stem bar, hawse plates and the sensor bulb at the forefoot.
  tube(b, [[2.4, 0, 46], [4, 0, 26], [22, 0, 0], [48, 0, -21], [85, 0, -41], [120, 0, -52]], [2, 2.6, 2.6, 2.4], chalk, { n: 6 });
  // The forward sensors look out through slits in the bow plating.
  both((s) => {
    for (const [at, u] of [[64, 0.42], [74, 0.6], [86, 0.78]]) {
      panel(b, side, [at - 5, at + 25], [u - 0.07, u + 0.08], s, shade, { lift: 0.8, fore: slanted(-4), aft: slanted(-4), cols: 1 });
      panel(b, side, [at - 2, at + 21], [u - 0.03, u + 0.03], s, screen, { lift: 1.2, glow: 1.2, fore: slanted(-2), aft: slanted(-2), cols: 1 });
    }
  });

  // ---- The weather deck.
  for (const [s0, s1] of [[14, 74], [77, 150], [153, 240], [243, 330], [333, 410], [650, 740]])
    both((s) => panel(b, side, [s0, s1], [3.1, 3.5], s, deck, { lift: 0.7, rim: shade, step: 30, cols: 1 }));
  // A breakwater, two capstans and a row of cleats on the forecastle.
  for (const s of [1, -1]) {
    b.quad(spot([112, 0, 42]), spot([134, s * 34, 41]), spot([136, s * 34, 44.6]), spot([114, 0, 46.4]), white);
    b.quad(spot([116, 0, 42]), spot([138, s * 34, 41]), spot([136, s * 34, 44.6]), spot([114, 0, 46.4]), chalk);
    turned(b, s * 9, 47.5, [[52, 0.5], [54, 3.2], [60, 3.2], [62, 0.5]], steel, { n: 10 });
    b.lathe(...spot([84, s * 10, 43]), [[1.8, 0], [1.8, 0.7], [1.1, 0.9], [1.1, 1.8], [1.7, 2], [1.7, 2.4], [0, 2.5]], haze, 0, 'z', 10);
    for (let i = 0; i < 12; i++) {
      const at = i < 5 ? 40 + i * 24 : 640 + (i - 5) * 42;
      b.box(...spot([at, s * (beam(at) - 4), topOf(at) + 1.6]), 2, 0.7, 1.1, steel);
    }
  }
  slab(b, 68, 80, 0, 12, 43, 46.4, chalk, { round: 1, bevel: 1.2 });
  // Rails, hatches, vents and lockers. Nobody needs a rail out here, and
  // nobody at the yard would leave it off.
  const on: Wall = (x, h, l = 0) => spot([x, h, topOf(x) + l]);
  both((s) => {
    for (const [s0, s1] of [[24, 250], [300, 424], [648, 706]]) {
      const n = Math.round((s1 - s0) / 9);
      rail(b, Array.from({ length: n + 1 }, (_, i) => on(s0 + ((s1 - s0) * i) / n, s * (beam(s0 + ((s1 - s0) * i) / n) - 1.6), 0.4)), 1.9);
    }
    for (const [at, y, w] of [[100, 9, 5], [168, 27, 7], [254, 30, 7], [282, 50, 5], [350, 52, 5], [404, 52, 5], [690, 46, 7]]) {
      const [y0, y1] = [s * y - w / 2, s * y + w / 2];
      slate(b, on, [at, at + w], [y0, y1], 1.8, chalk, { rim: shade });
      slate(b, on, [at + 0.8, at + w - 0.8], [y0 + 0.8, y1 - 0.8], 2.3, haze, { rim: steel });
      b.quad(on(at + w + 0.6, s * y - 0.6, 1), on(at + w + 1.6, s * y - 0.6, 1), on(at + w + 1.6, s * y + 0.6, 1), on(at + w + 0.6, s * y + 0.6, 1), daylight, 1.5);
    }
    for (const [at, y] of [[156, 14], [182, 38], [270, 42], [334, 50], [414, 48], [664, 41], [702, 41]]) {
      b.lathe(...on(at, s * y), [[1, 0], [1, 1.1], [1.7, 1.2], [1.7, 1.9], [0.9, 2.4], [0, 2.4]].map(([q, h]) => [q * 0.6, h * 0.8]), haze, 0, 'z', 8);
    }
    for (const [at, y, l] of [[238, 47, 12], [386, 47, 9], [672, 50, 10]]) for (let i = 0; i < 3; i++) slate(b, on, [at + i * (l + 1.4), at + i * (l + 1.4) + l], [s * y - 1.8, s * y + 1.8], 3, i % 2 ? white : chalk, { rim: shade });
    // A dashed line shows the way aft, clear of the guns.
    for (let i = 0; i < 11; i++) b.quad(on(158 + i * 8.6, s * 33, 1), on(163 + i * 8.6, s * 33.4, 1), on(163 + i * 8.6, s * 34.2, 1), on(158 + i * 8.6, s * 33.8, 1), white);
  });
  // The anchor chain, from the capstans to the stem.
  both((s) => {
    for (let i = 0; i < 7; i++) b.quad(on(29 + i * 3.4, s * (4.6 + i * 0.6), 1), on(31.4 + i * 3.4, s * (5 + i * 0.6), 1), on(31.4 + i * 3.4, s * (6 + i * 0.6), 1), on(29 + i * 3.4, s * (5.6 + i * 0.6), 1), steel);
  });

  // The three twin turrets. The second fires over the first, and the third
  // looks aft over the flight deck.
  muzzles.push(...gunhouse(b, 212, topOf(212) + 1, 25, 1, 2.9));
  tower(b, [{ z: 33, s0: 268, s1: 432, w: 84, bow: 24, rake: 26 }, { z: 46, s0: 270, s1: 432, w: 78, bow: 22, rake: 24 }], white, deck);
  tower(b, [{ z: 45, s0: 282, s1: 366, w: 66, bow: 20, rake: 20, stern: 18 }, { z: 57, s0: 286, s1: 362, w: 60, bow: 18, rake: 18, stern: 16 }], chalk, steel);
  muzzles.push(...gunhouse(b, 324, 58, 25, 1, 2.9));
  // The house below the second turret holds her magazine: thick plates, one
  // door a side, and no ports.
  const magazine: Storey[] = [{ z: 33, s0: 268, s1: 432, w: 84, bow: 24, rake: 26 }, { z: 46, s0: 270, s1: 432, w: 78, bow: 22, rake: 24 }];
  const barbette: Storey[] = [{ z: 45, s0: 282, s1: 366, w: 66, bow: 20, rake: 20, stern: 18 }, { z: 57, s0: 286, s1: 362, w: 60, bow: 18, rake: 18, stern: 16 }];
  for (const f of [0, 1, 2, 6, 7]) {
    const [low, high] = [wall(magazine[0], magazine[1], f), wall(barbette[0], barbette[1], f)],
      long = f === 2 || f === 6,
      n = long ? 6 : 2;
    for (let i = 0; i < n; i++) {
      slate(b, low, [(i + 0.04) / n, (i + 0.96) / n], [0.22, 0.86], 1.4, i % 3 === 1 ? white : chalk, { rim: shade });
      if (long && i % 2) for (let k = 0; k < 4; k++) slate(b, low, [(i + 0.3 + k * 0.12) / n, (i + 0.36 + k * 0.12) / n], [0.36, 0.72], 2, steel);
      if (i < 3) slate(b, high, [(i + 0.05) / (long ? 3 : 2), (i + 0.95) / (long ? 3 : 2)], [0.16, 0.86], 1.4, i % 2 ? chalk : white, { rim: shade });
    }
    if (long) {
      const x = f === 2 ? 0.42 : 0.58;
      door(b, (p, h, l = 0) => low(p, h, l + 1.4), x, 0.24, [m / 138, m / 14]);
      rungs(b, (p, h, l = 0) => low(p, h, l + 1.4), f === 2 ? 0.75 : 0.25, [0.1, 0.95], 0.014, 6);
    }
  }
  gunhouse(b, 762, 60, 23, -1, 2.7);

  // ---- Missile cells: two blocks before the tower and one behind it.
  cells(b, [370, 428], 66, 46, 6, 10, open);
  cells(b, [642, 706], 66, 34, 7, 10, open);

  // ---- The tower: an armoured deckhouse, the conning tower, the bridge and
  // a mast with four radar faces.
  const house: Storey[] = [
    { z: 33, s0: 430, s1: 640, w: 104, bow: 22, rake: 24, stern: 10 },
    { z: 52, s0: 436, s1: 638, w: 92, bow: 20, rake: 22, stern: 9 },
  ];
  tower(b, house, white, deck);
  for (const f of [2, 6]) {
    const on = wall(house[0], house[1], f);
    // Plates on the wall, and between them a boat bay with its lamps on.
    for (const [a, d, paint] of [[0.01, 0.13, chalk], [0.145, 0.3, white], [0.62, 0.8, white], [0.815, 0.99, chalk]] as const) slate(b, on, [a, d], [0.08, 0.9], 1.8, paint, { rim: shade });
    slate(b, on, [0.33, 0.59], [0.06, 0.92], 2.2, haze, { rim: shade });
    slate(b, on, [0.345, 0.575], [0.13, 0.84], 2.5, void_);
    panes(b, (p, h, l = 0) => on(p, h, l + 2.3), [0.355, 0.565], [0.76, 0.8], 8, daylight, { glow: 1.8 });
    // Two boats on their cradles: a covered one and an open one.
    for (const [x, tint] of [[0.4, signal], [0.515, white]]) {
      const [bx, by, bz] = on(f === 2 ? x : 1 - x, 0.4, 4.4),
        [bs, side] = [(200 - bx) / U, Math.sign(by)];
      turned(b, by / U, bz / U, [[bs - 9, 0.3], [bs - 7.4, 1.6], [bs - 3, 2.5], [bs + 6, 2.6], [bs + 8, 2.3], [bs + 8, 0]], tint, { n: 10 });
      slab(b, bs - 2, bs + 5, by / U, 3, bz / U + 1.6, bz / U + 3.9, tint === white ? navy : white, { round: 0.6, bevel: 0.6 });
      b.box(bx + 2.1 * U, by, bz + 3 * U, 0.1, 2 * U, 0.9 * U, screen, 1.2);
      for (const d of [-4, 4.4]) b.box(...spot([bs + d, by / U - side, bz / U - 2.6]), 0.4, 4 * U, 1.6 * U, steel);
    }
    for (let i = 0; i < 5; i++) slate(b, on, [0.635 + i * 0.031, 0.652 + i * 0.031], [0.22, 0.76], 2.4, steel, { rim: shade });
    panes(b, (p, h, l = 0) => on(p, h, l + 1.7), [0.16, 0.285], [0.6, 0.7], 6, daylight, { band: shade });
  }
  for (const f of [0, 1, 7]) slate(b, wall(house[0], house[1], f), [0.08, 0.92], [0.12, 0.86], 1.6, chalk, { rim: shade });
  // Doors to the deck, a second line of ports, and rungs to the roof.
  for (const f of [2, 6]) {
    const on = wall(house[0], house[1], f),
      x = (v: number) => (f === 2 ? v : 1 - v),
      out: Wall = (p, h, l = 0) => on(p, h, l + 1.8);
    for (const v of [0.07, 0.86]) door(b, out, x(v), 0.12, [m / 174, m / 19]);
    panes(b, out, f === 2 ? [0.64, 0.79] : [0.21, 0.36], [0.82, 0.87], 7, daylight, { skip: 4 });
    rungs(b, out, x(0.965), [0.1, 0.9], 0.008, 9);
    for (const v of [0.145, 0.3, 0.62, 0.8]) slate(b, on, [x(v) - 0.004, x(v) + 0.004], [0.02, 0.98], 2.6, chalk);
  }
  const roof: Wall = (s, y, l = 0) => spot([s, y, 52 + l]);
  both((s) => {
    rail(b, [[460, 45], [500, 45], [540, 45], [580, 45], [628, 45]].flatMap(([at, y], i, all) => (all[i + 1] ? [0, 1, 2, 3].map((k) => roof(at + ((all[i + 1][0] - at) * k) / 4, s * y)) : [roof(at, s * y)])), 1.9);
    for (const [at, y, l, w, h, tint] of [[580, 36, 12, 5, 3.4, chalk], [598, 37, 9, 6, 2.6, white], [611, 36, 6, 6, 4, haze], [548, 40, 14, 3.4, 3, chalk]]) slate(b, roof, [at, at + l], [s * y - w / 2, s * y + w / 2], h, tint, { rim: shade });
    // Searchlights on short posts.
    for (const at of [470, 556]) {
      tube(b, [[at, s * 42, 52], [at, s * 42, 56]], 0.6, steel, { n: 5 });
      turned(b, s * 42, 57, [[at - 1.8, 1.7], [at + 1.2, 1.7], [at + 2, 0.8]], haze, { n: 8, cap: screen, glow: 0 });
      b.box(...spot([at - 2, s * 42, 57]), 0.1, 1, 1, core, 2);
    }
  });
  const upper: Storey[] = [
    { z: 51, s0: 446, s1: 570, w: 72, bow: 18, rake: 22, stern: 12 },
    { z: 78, s0: 460, s1: 562, w: 54, bow: 14, rake: 18, stern: 10 },
  ];
  tower(b, upper, chalk, deck);
  for (const f of [0, 1, 7]) {
    const on = wall(upper[0], upper[1], f);
    slate(b, on, [0.07, 0.93], [0.06, 0.4], 1.5, white, { rim: shade });
    slate(b, on, [0.07, 0.93], [0.44, 0.64], 1.5, chalk, { rim: shade });
    slate(b, on, [0.07, 0.93], [0.68, 0.94], 1.5, white, { rim: shade });
    panes(b, (p, h, l = 0) => on(p, h, l + 1.6), [0.14, 0.86], [0.51, 0.57], 6, daylight, { skip: f ? 4 : 0 });
    if (f) rungs(b, (p, h, l = 0) => on(p, h, l + 1.5), f === 1 ? 0.84 : 0.16, [0.08, 0.92], 0.07, 12);
  }
  for (const f of [2, 6]) {
    const on = wall(upper[0], upper[1], f);
    slate(b, on, [0.02, 0.34], [0.06, 0.94], 1.5, white, { rim: shade });
    slate(b, on, [0.38, 0.98], [0.06, 0.46], 1.5, white, { rim: shade });
    slate(b, on, [0.38, 0.98], [0.76, 0.94], 1.5, blue, { rim: shade });
    panes(b, on, [0.4, 0.96], [0.55, 0.66], 12, daylight, { band: shade, skip: 6 });
    panes(b, (p, h, l = 0) => on(p, h, l + 1.6), [0.44, 0.92], [0.3, 0.35], 14, daylight, { skip: 3 });
    door(b, (p, h, l = 0) => on(p, h, l + 1.6), f === 2 ? 0.18 : 0.82, 0.08, [m / 80, m / 28]);
  }
  // The bridge leans out over the guns: one slit of armoured glass all round.
  const conn: Storey[] = [
    { z: 77, s0: 462, s1: 548, w: 48, bow: 14, rake: 18, stern: 9 },
    { z: 88, s0: 454, s1: 550, w: 58, bow: 17, rake: 21, stern: 10 },
    { z: 97, s0: 460, s1: 549, w: 54, bow: 16, rake: 20, stern: 10 },
    { z: 102, s0: 474, s1: 544, w: 44, bow: 13, rake: 16, stern: 8 },
  ];
  tower(b, conn, white, steel);
  for (const f of [0, 1, 7]) panes(b, wall(conn[1], conn[2], f), [0.03, 0.97], [0.36, 0.7], f ? 4 : 5, screen, { band: void_, fill: 0.88 });
  for (const f of [2, 6]) panes(b, wall(conn[1], conn[2], f), [0.02, 0.6], [0.36, 0.7], 7, screen, { band: void_, fill: 0.88 });
  slate(b, wall(conn[2], conn[3], 0), [0.1, 0.9], [0.1, 0.9], 1, blue, { rim: royal });
  both((s) => {
    // Bridge wings, each with a director and a strut.
    slab(b, 478, 508, s * 35, 22, 84, 87, chalk, { round: 0.8, bevel: 1 });
    slab(b, 478, 508, s * 45.5, 2, 84, 90.5, white, { round: 0.4, bevel: 0.4 });
    slab(b, 477, 479.5, s * 35, 22, 84, 90.5, white, { round: 0.4, bevel: 0.4 });
    ball(b, 494, s * 39, 91, 4, steel, { n: 10 });
    tube(b, [[494, s * 39, 91], [487, s * 39, 92]], 2, screen, { n: 8, glow: 0.9 });
    for (const at of [486, 501]) tube(b, [[at, s * 30, 70], [at, s * 43, 85]], 1.2, haze, { n: 6 });
    b.box(...spot([478.6, s * 45, 88]), 0.3, 1.2, 1.2, s > 0 ? signal : 0x4dff9a, 1.8);
    rail(b, [[482, 46.4], [490, 46.4], [498, 46.4], [507, 46.4]].map(([at, y]) => spot([at, s * y, 90.5])), 1.2);
    // Two dishes for talking, on the shoulder behind the bridge.
    turned(b, s * 24, 110, [[540, 0.6], [541, 3], [543.4, 4.6], [544, 4.4], [542.6, 0]], white, { n: 12 });
    tube(b, [[543, s * 24, 110], [547, s * 22, 100]], 0.8, steel, { n: 5 });
  });
  const mast: Storey[] = [
    { z: 101, s0: 480, s1: 548, w: 38, bow: 10, rake: 10, stern: 10 },
    { z: 138, s0: 502, s1: 542, w: 21, bow: 6, rake: 6, stern: 6 },
  ];
  tower(b, mast, haze, steel);
  for (const f of [0, 2, 4, 6]) {
    const on = wall(mast[0], mast[1], f);
    slate(b, on, [0.02, 0.98], [0.04, 0.9], 1, white, { rim: shade });
    array(b, (p, h, l = 0) => on(p, h, l + 1.1), 0.5, 0.5, f % 4 ? 0.52 : 0.98, 0.5, steel, chalk);
  }
  tower(b, [{ z: 137, s0: 507, s1: 540, w: 17, bow: 5, stern: 5 }, { z: 148, s0: 513, s1: 538, w: 12, bow: 4, stern: 4 }], blue, chalk);
  tube(b, [[526, 0, 146], [530, 0, 172], [533, 0, 194]], [2.4, 1.4, 0.4], chalk, { n: 7 });
  for (const [z, w] of [[156, 22], [167, 14]]) {
    tube(b, [[529, -w, z - 1], [528, 0, z + 1], [529, w, z - 1]], [0.7, 1.3, 0.7], chalk, { n: 5 });
    both((s) => tube(b, [[529, s * w, z - 1], [529, s * w, z + 6]], 0.6, steel, { n: 5 }));
  }
  ball(b, 533, 0, 194, 1.6, signal, { n: 8, glow: 1.6 });
  // A lookout platform round the mast, whips, and the bars of the small radar.
  tower(b, [{ z: 136.4, s0: 498, s1: 545, w: 27, bow: 8, stern: 7 }, { z: 138, s0: 498, s1: 545, w: 27, bow: 8, stern: 7 }], chalk, steel);
  rail(b, [[498, -5.5], [498, 5.5], [506, 13.5], [522, 13.5], [538, 13.5], [545, 6.5], [545, -6.5], [538, -13.5], [522, -13.5], [506, -13.5], [498, -5.5]].map(([s, y]) => spot([s, y, 138])), 1.9);
  for (const [s, y, h] of [[542, 9, 172], [542, -9, 166], [500, 3, 158]]) tube(b, [[s, y, 138], [s + 1.4, y * 1.1, h]], [0.4, 0.14], steel, { n: 4 });
  tube(b, [[516, 0, 147], [516, 0, 152]], 0.9, steel, { n: 6 });
  b.box(...spot([516, 0, 153.6]), 0.7, 9, 1, white);
  b.box(...spot([515, 0, 153.6]), 0.1, 8.6, 0.7, slateBlue);
  for (const f of [0, 2, 4, 6]) panes(b, (p, h, l = 0) => wall(mast[0], mast[1], f)(p, h, l + 1.2), [0.2, 0.8], [0.12, 0.15], 5, daylight);
  both((s) => {
    ball(b, 529, s * 22, 162, 1.3, s > 0 ? signal : 0x4dff9a, { n: 8, glow: 1.6 });
    b.lathe(...spot([560, s * 15, 77]), [[2.2, 0], [2.2, 1.4], [3.4, 2.6], [3.8, 4.4], [3.1, 6.2], [1.6, 7.3], [0, 7.6]], white, 0, 'z', 14);
  });

  // The radiator block, raked, where a ship at sea would have her funnel.
  const stack: Storey[] = [
    { z: 51, s0: 572, s1: 632, w: 62, bow: 12, rake: 12, stern: 12 },
    { z: 86, s0: 588, s1: 638, w: 48, bow: 10, rake: 10, stern: 10 },
    { z: 90, s0: 593, s1: 636, w: 40, bow: 9, rake: 9, stern: 9 },
  ];
  tower(b, stack, haze, void_);
  for (const f of [2, 6]) {
    const on = wall(stack[0], stack[1], f);
    slate(b, on, [0.0, 1.0], [0.04, 0.16], 1.6, white, { rim: shade });
    slate(b, on, [0.0, 1.0], [0.88, 0.98], 1.6, blue, { rim: royal });
    for (let i = 0; i < 6; i++) {
      slate(b, on, [0.04, 0.96], [0.22 + i * 0.108, 0.28 + i * 0.108], 2.2, chalk, { rim: shade });
      slate(b, on, [0.06, 0.94], [0.285 + i * 0.108, 0.32 + i * 0.108], 0.3, drive, { glow: 0.5 });
    }
  }
  for (const f of [0, 4]) for (let i = 0; i < 5; i++) slate(b, wall(stack[0], stack[1], f), [0.08, 0.92], [0.12 + i * 0.16, 0.22 + i * 0.16], 1.4, chalk, { rim: shade });
  for (let i = 0; i < 5; i++) slab(b, 599 + i * 7.4, 602 + i * 7.4, 0, 30, 89, 93, steel, { round: 0.6, bevel: 0.6 });

  // The hangar, with the third turret on its roof and its door to the deck.
  const shed: Storey[] = [
    { z: 32, s0: 714, s1: 814, w: 100, bow: 18, rake: 16, stern: 5 },
    { z: 58, s0: 720, s1: 812, w: 88, bow: 16, rake: 14, stern: 5 },
  ];
  tower(b, shed, white, deck);
  const gate = wall(shed[0], shed[1], 4);
  slate(b, gate, [0.12, 0.88], [0.14, 0.9], 0.9, chalk, { rim: haze });
  slate(b, gate, [0.15, 0.85], [0.16, 0.86], 1.2, void_);
  for (let i = 0; i < 4; i++) slate(b, gate, [0.16, 0.84], [0.6 + i * 0.062, 0.645 + i * 0.062], 2 - i * 0.1, haze, { rim: steel });
  panes(b, (p, h, l = 0) => gate(p, h, l + 1.1), [0.18, 0.82], [0.54, 0.575], 9, daylight, { glow: 1.9 });
  for (const f of [2, 6]) {
    const on = wall(shed[0], shed[1], f);
    slate(b, on, [0.02, 0.98], [0.82, 0.96], 1.6, blue, { rim: royal });
    for (let i = 0; i < 4; i++) slate(b, on, [0.03 + i * 0.242, 0.25 + i * 0.242], [0.08, 0.5], 1.6, i % 2 ? white : chalk, { rim: shade });
    panes(b, on, [0.05, 0.95], [0.6, 0.7], 11, daylight, { band: shade, skip: 5 });
  }

  // The flight deck: a landing circle, side lines, her number and edge lamps.
  slab(b, 802, 966, 0, 112, 30, 35, steel, { round: 1.4, bevel: 1.4, cap: haze });
  const flat = 35.25;
  const mark = (line: P2[], w: number) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i], line[i + 1]],
        d = Math.hypot(q[0] - p[0], q[1] - p[1]),
        [ny, ns] = [((q[0] - p[0]) / d) * w * 0.5, (-(q[1] - p[1]) / d) * w * 0.5];
      b.quad(spot([p[0] + ns, p[1] + ny, flat]), spot([q[0] + ns, q[1] + ny, flat]), spot([q[0] - ns, q[1] - ny, flat]), spot([p[0] - ns, p[1] - ny, flat]), white);
    }
  };
  mark(Array.from({ length: 33 }, (_, i): P2 => [880 + 34 * Math.cos((i * Math.PI) / 16), 34 * Math.sin((i * Math.PI) / 16)]), 2.4);
  mark([[880, -14], [880, 14]], 3.4);
  mark([[866, 0], [894, 0]], 3.4);
  strokes(b, '301', (p, h, l) => spot([957 - h, 19 - p, 35 + l * 0.3]), white, { width: 10, height: 15, weight: 2.6 });
  both((s) => {
    mark([[822, s * 50], [960, s * 50]], 1.6);
    for (let i = 0; i < 14; i++) b.box(...spot([826 + i * 10.2, s * 54, 35.4]), 0.8, 0.5, 0.5, i % 3 ? drive : daylight, 1.8);
  });

  // Rings to lash a dropship to, the edge of the lift, a crane folded flat, and
  // the cabin of the officer who waves them in.
  const pad: Wall = (x, h, l = 0) => spot([x, h, flat + l]);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) if (Math.hypot(830 + i * 22 - 880, k * 26 - 39) > 40) slate(b, pad, [830 + i * 22, 831.4 + i * 22], [k * 26 - 39.7, k * 26 - 38.3], 0.3, shade);
  for (const [s0, s1, y0, y1] of [[814, 846, -21, -20.2], [814, 846, 20.2, 21], [845.2, 846, -21, 21]]) slate(b, pad, [s0, s1], [y0, y1], 0.2, signal);
  for (let i = 0; i < 9; i++) b.quad(pad(848, -20 + i * 4.6, 0.1), pad(850.4, -20 + i * 4.6, 0.1), pad(850.4, -17.6 + i * 4.6, 0.1), pad(848, -17.6 + i * 4.6, 0.1), i % 2 ? white : signal);
  both((s) => {
    // Nets hang out over the edge, on arms.
    for (let i = 0; i < 9; i++) b.quad(spot([824 + i * 15.4, s * 56, 34]), spot([837 + i * 15.4, s * 56, 34]), spot([837 + i * 15.4, s * 60, 35]), spot([824 + i * 15.4, s * 60, 35]), i % 3 === 1 ? haze : slateBlue);
    tube(b, [[818, s * 48, 37], [852, s * 48, 37]], 1.2, signal, { n: 6 });
    slate(b, pad, [814, 820], [s * 48 - 3, s * 48 + 3], 3.6, haze, { rim: shade });
  });
  const cabin: Storey[] = [{ z: 57, s0: 790, s1: 811, w: 30, bow: 4, stern: 5 }, { z: 66, s0: 791, s1: 812, w: 28, bow: 4, stern: 5 }];
  tower(b, cabin, chalk, white);
  for (const f of [2, 3, 4, 5, 6]) panes(b, wall(cabin[0], cabin[1], f), [0.06, 0.94], [0.46, 0.8], f % 2 ? 2 : 6, screen, { band: void_ });

  // ---- Along the rails: life capsules, close-in guns and masers.
  both((s) => {
    capsules(b, 462, 4, 8, s * 41, 52, 2.4);
    capsules(b, 646, 7, 8.4, s * 54, 34.6, 2.4);
    ciws(b, 436, s * 47, 35, 5);
    ciws(b, 630, s * 40, 52.6, 4.8, -1);
    ciws(b, 262, s * 46, 37, 5);
    ciws(b, 806, s * 38, 58.6, 4.6, -1);
    ciws(b, 566, s * 36, 52.6, 4.8);
    // Masers in the belt, in casemates: a ball in a ring, with its own hood.
    for (const at of [420, 560, 694]) {
      const y = Math.abs(side(at, 2, s, 2)[1] / U);
      const box: Wall = (x, h, l = 0) => spot([at + x, s * (y + (l < 0 ? -7 : l)), h]);
      slate(b, box, [-17, 21], [3, 26], 3, chalk, { rim: shade });
      slate(b, box, [-14, 18], [5.6, 20], 4, white, { rim: haze });
      slate(b, box, [-11, 15], [21, 24], 4.4, blue, { rim: royal });
      for (let i = 0; i < 4; i++) slate(b, box, [10 + i * 2, 11.2 + i * 2], [8, 17], 4.4, steel);
      const o = (q: number, l: number) => Array.from({ length: 14 }, (_, i) => box(q * Math.cos((i * Math.PI) / 7), 12.6 + q * Math.sin((i * Math.PI) / 7), l));
      b.shell([o(7.4, 4), o(7, 5.4), o(5.6, 5.4), o(5.4, 4.4)], (j) => (j < 1 ? steel : j < 2 ? chalk : shade));
      ball(b, at, s * (y + 4), 12.6, 5, haze, { n: 10 });
      turned(b, s * (y + 6), 12.6, [[at - 3, 2.4], [at - 8, 2.4], [at - 8, 1.7], [at - 15, 1.5], [at - 15, 2], [at - 18, 2], [at - 18, 1.2], [at - 17, 0]], steel, { n: 8 });
      b.box(...spot([at - 17.4, s * (y + 6), 12.6]), 0.1, 0.6, 0.6, screen, 2);
    }
  });

  // ---- The underside. In space it is a side like any other, so it carries
  // its own armour, cells and guns, and the collar for the star carriers.
  const below = (l: Storey): Storey => ({ ...l, z: -l.z });
  const keel: Storey[] = [
    { z: 60, s0: 296, s1: 690, w: 74, bow: 26, rake: 40, stern: 24 },
    { z: 74, s0: 316, s1: 676, w: 62, bow: 22, rake: 34, stern: 20 },
  ].map(below);
  tower(b, keel, haze, steel);
  for (const f of [2, 6])
    for (let i = 0; i < 6; i++) slate(b, wall(keel[0], keel[1], f), [0.02 + i * 0.163, 0.16 + i * 0.163], [0.12, 0.88], 1.5, i % 2 ? white : chalk, { rim: shade });
  // The collar sits in the very middle, on a deck of its own.
  cradle(b, 500, -74, metres);
  // Ahead of it hangs the sensor gondola. Whoever sits here sees the planet.
  const pod: Storey[] = [
    { z: 73, s0: 338, s1: 440, w: 46, bow: 14, rake: 22, stern: 10 },
    { z: 85, s0: 350, s1: 434, w: 36, bow: 11, rake: 18, stern: 8 },
    { z: 92, s0: 360, s1: 430, w: 27, bow: 9, rake: 14, stern: 7 },
  ].map(below);
  tower(b, pod, white, blue);
  for (const f of [0, 1, 7]) panes(b, wall(pod[0], pod[1], f), [0.06, 0.94], [0.44, 0.8], f ? 5 : 5, screen, { band: void_ });
  for (const f of [2, 6]) {
    const on = wall(pod[0], pod[1], f);
    panes(b, on, f === 2 ? [0.02, 0.62] : [0.38, 0.98], [0.44, 0.8], 13, screen, { band: void_ });
    slate(b, on, f === 2 ? [0.7, 0.96] : [0.04, 0.3], [0.14, 0.86], 1, chalk, { rim: shade });
  }
  // Its floor carries a search radar that looks straight down.
  array(b, (x, h, l = 0) => spot([378 + x * 36, (h - 0.5) * 24, -92 - l]), 0.5, 0.5, 0.86, 0.86, steel, chalk);
  const under: Wall = (x, h, l = 0) => spot([x, h, -74 - l]);
  // Fore and aft of the keel block the bottom is plated too.
  strakes(b, side, [84, 134, 184, 236, 290], [-0.44, 0.06], (i) => (i % 2 ? steel : haze), { lift: 1.2, lean: 6, gap: 3 });
  both((s) => {
    for (const [at, u, paint] of [[150, -0.24, chalk], [196, -0.3, haze], [246, -0.2, chalk], [724, -0.24, chalk], [776, -0.3, haze], [822, -0.2, chalk]] as const) {
      panel(b, side, [at, at + 14], [u - 0.09, u + 0.09], s, paint, { lift: 2, rim: shade, cols: 1, step: 40 });
      panel(b, side, [at + 3, at + 8], [u - 0.05, u + 0.05], s, steel, { lift: 2.5, cols: 1, step: 40 });
      panel(b, side, [at + 16, at + 17.4], [u - 0.03, u + 0.03], s, daylight, { lift: 1.6, glow: 1.5, cols: 1, step: 40 });
    }
  });
  strakes(b, side, [700, 760, 815, 850], [-0.44, 0.06], (i) => (i % 2 ? steel : haze), { lift: 1.2, lean: -6, gap: 3 });
  both((s) => {
    const y = (a: number, c: number): P2 => (s > 0 ? [a, c] : [-c, -a]);
    // Cargo doors behind the collar, two pairs, with a lamp at each corner.
    for (const s0 of [552, 594]) {
      slate(b, under, [s0, s0 + 38], y(1, 25), 1.2, haze, { rim: shade });
      slate(b, under, [s0 + 2, s0 + 36], y(1.6, 23), 2, chalk, { rim: shade });
      for (let i = 0; i < 3; i++) slate(b, under, [s0 + 5 + i * 10.4, s0 + 13 + i * 10.4], y(5, 20), 2.6, white, { rim: haze });
      for (let i = 0; i < 6; i++) slate(b, under, [s0 + 3 + i * 5.6, s0 + 5.6 + i * 5.6], y(2, 3.6), 2.4, i % 2 ? signal : white);
      for (const at of [s0 + 0.4, s0 + 36.4]) slate(b, under, [at, at + 1.4], y(24, 26), 2, daylight, { glow: 1.6 });
    }
    // Heat leaves through a grille at the end of the keel.
    for (let i = 0; i < 7; i++) slate(b, under, [638 + i * 4.4, 641 + i * 4.4], y(3, 25), 2, i % 2 ? steel : haze, { rim: shade });
    // Covers over the tanks beside the collar.
    for (const s0 of [446, 541]) slate(b, under, [s0, s0 + 8], y(6, 26), 1.4, chalk, { rim: shade });
    slate(b, under, [316, 332], y(3, 20), 1.4, white, { rim: shade });
    // The same close-in guns as on deck, hung upside down.
    ciws(b, 262, s * 15, -60.6, 5, 1, -1);
    ciws(b, 716, s * 24, -61.6, 5, -1, -1);
    ciws(b, 324, s * 24, -71, 4.4, 1, -1);
    // Doors and rungs on the flank of the keel, and lamps along its foot.
    const flank = wall(keel[0], keel[1], s > 0 ? 2 : 6),
      x = (v: number) => (s > 0 ? v : 1 - v);
    for (let i = 0; i < 20; i++) if (i % 5 !== 3) slate(b, flank, [x(0.03 + i * 0.049) - 0.002, x(0.03 + i * 0.049) + 0.002], [0.02, 0.08], 1, daylight, { glow: 1.5 });
    for (let i = 0; i < 6; i++) {
      const v = 0.09 + i * 0.163;
      if (i % 3 === 1) for (let k = 0; k < 4; k++) slate(b, flank, [x(v - 0.03 + k * 0.018) - 0.005, x(v - 0.03 + k * 0.018) + 0.005], [0.26, 0.74], 2.2, steel, { rim: shade });
      else slate(b, flank, [x(v) - 0.03, x(v) + 0.03], [0.28, 0.72], 2.2, i % 3 ? haze : chalk, { rim: shade });
    }
  });

  // ---- The square stern: four drive nacelles at the corners of the hull.
  for (const s of [1, -1])
    for (const [y, z] of berths) {
      const box = (at: number, w: number, h: number, cut: number) => ring(at, block(w, h, cut), s * y, z);
      clad(b, nacelle.map(([at, w, h]) => box(at, w, h, 5)), haze, shade);
      const wrap = (from: number, to: number, paint: number, grow: number) => {
        const [, w, h] = ease(nacelle, (from + to) / 2);
        clad(b, [[from, -0.4], [from + 1.4, grow], [to - 1.4, grow], [to, -0.4]].map(([at, g]) => box(at, w + g, h + g, 6)), paint);
      };
      wrap(832, 866, white, 1.8);
      wrap(870, 884, blue, 1.8);
      wrap(888, 922, white, 1.8);
      wrap(944, 966, chalk, 2.4);
      // A slash of blue on the shoulder, then plates, covers and slats on
      // each face that anyone can see.
      const faces: Wall[] = [(x, h, l = 0) => spot([x, s * (y + 23.6 + l), z + h])];
      faces.push((x, h, l = 0) => spot([x, s * (y + h * 1.1), z + (z > 0 ? 21.6 : -21.6) + (z > 0 ? l : -l)]));
      faces.forEach((on, k) => {
        slate(b, on, [836, 862], [-12.4, 12.4], 1.4, chalk, { rim: shade });
        slate(b, on, [839, 849], [-9, 9], 2, white, { rim: haze });
        slate(b, on, [851, 859], [1, 9], 2, haze, { rim: shade });
        slate(b, on, [851, 859], [-9, -1], 2, k ? white : signal, { rim: shade });
        slate(b, on, [892, 918], [-12.4, 12.4], 1.4, chalk, { rim: shade });
        for (let i = 0; i < 3; i++) slate(b, on, [895 + i * 7.2, 900.6 + i * 7.2], [-9.6, 9.6], 2, i === 1 ? white : haze, { rim: shade });
        for (let i = 0; i < 4; i++) b.quad(on(873 + i * 2.6, -10, 0.3), on(874.4 + i * 2.6, -10, 0.3), on(874.4 + i * 2.6, 10, 0.3), on(873 + i * 2.6, 10, 0.3), royal);
        slate(b, on, [946.5, 963.5], [-11, 11], 1.6, white, { rim: shade });
        // Cooling slats in the gap, with the glow of the plant behind them.
        slate(b, (x, h, l = 0) => on(x, h, l - 1.8), [925, 942], [-13, 13], 0.4, drive, { glow: 0.45 });
        for (let i = 0; i < 5; i++) slate(b, (x, h, l = 0) => on(x, h, l - 1.6), [924.6 + i * 3.8, 926.8 + i * 3.8], [-14, 14], 2.2, chalk, { rim: shade });
      });
      // Four rams that swing the bell, and the lamps by which the yard checks it.
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2,
          [c, d] = [Math.cos(a), Math.sin(a)];
        tube(b, [[974, s * y + 19.6 * c, z + 18.6 * d], [990, s * y + 16.4 * c, z + 16.4 * d]], 1.3, i % 2 ? white : steel, { n: 6 });
      }
      // A square lip round a round bell.
      clad(b, [[966, 21.5], [985, 21.5], [988, 20], [988, 17.6], [972, 17.4]].map(([at, r]) => box(at, r, r * 0.95, 6)), white, shade);
      bell(b, 1000, s * y, z, 16.8, 32, steel, drive, core, { n: 18 });
    }
  // What shows between them: fuel mains with their valves, frames, and a wall
  // with a door for the people who look after it all.
  for (const z of [12, -10, -34]) {
    tube(b, [[830, 0, z], [960, 0, z]], 7, z === -10 ? chalk : steel, { n: 10 });
    for (const at of [865, 903, 937]) turned(b, 0, z, [[at - 4, 7], [at - 3, 9], [at + 3, 9], [at + 4, 7]], z === -10 ? blue : haze, { n: 10 });
  }
  for (const at of [846, 884, 922, 952]) slab(b, at - 3, at + 3, 0, 78, -52, 28, steel, { round: 6, bevel: 1.2 });
  slab(b, 950, 966, 0, 30, -40, 20, haze, { round: 4, bevel: 3, cap: steel });
  const transom: Wall = (x, h, l = 0) => spot([966 + l, x, h]);
  slate(b, transom, [-11, 11], [-36, -27], 1.2, chalk, { rim: shade });
  slate(b, transom, [-11, 11], [4, 16], 1.2, chalk, { rim: shade });
  door(b, (x, h, l = 0) => transom(x, h, l + 1.2), 0, 5, [m, m]);
  rungs(b, transom, 8, [-24, 2], 2, 10);
  for (const x of [-9, -3]) for (let i = 0; i < 5; i++) slate(b, transom, [x, x + 4.4], [-22 + i * 4.6, -19.4 + i * 4.6], 1, steel, { rim: shade });
  for (const z of [18, -10, -32]) b.box(...spot([967.4, 0, z]), 0.5, 1.8, 1.4, z === -10 ? white : signal, 1.7);
  // Braces tie the four nacelles to each other.
  for (const at of [842, 934]) {
    for (const s of [1, -1]) slab(b, at - 4, at + 4, s * 40, 26, -20, -7, haze, { round: 1.2, bevel: 1.2 });
    for (const z of [18, -44]) slab(b, at - 4, at + 4, 0, 40, z - 5, z + 5, haze, { round: 1.2, bevel: 1.2 });
  }
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 1, plates: [7.4, 3.2], gloss: 0.9, sheen: 0x6db8ff },
  glow: 0x6db8ff,
  drives: [
    [16, 3.8, 12, -198],
    [16, -14.6, 12, -198],
  ],
  close: [
    { label: 'Main battery', pose: [92, 0, 20, 0.75, 1.1, 150] },
    { label: 'Bridge', pose: [16, 0, 38, 0.8, 1.15, 120] },
  ],
  guns: { name: 'Twin railgun turrets', bolt: 'rail', color: 0x9fd4ff },
  states: [
    { id: 'patrol', label: 'On patrol' },
    { id: 'hatches', label: 'Missile hatches open', geometry: () => build(true), shot: { label: 'Missile cells', pose: [50, 0, 24, 0.6, 0.85, 110] } },
  ],
};
