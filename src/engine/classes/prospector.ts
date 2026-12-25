import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  at,
  beacon,
  bell,
  box,
  cap,
  carbon,
  drum,
  ease,
  glass,
  glazed,
  green,
  lamp,
  mirror,
  navy,
  outline,
  pearl,
  pillar,
  pit,
  point,
  red,
  sides,
  silver,
  slab,
  slate,
  spin,
  steel,
  stencil,
  sweep,
  tube,
  turn,
  white,
  windows,
  type Built,
  type Ctx,
} from './kit';

// The Prospector, Halden Ore's survey and extraction rig. The bridge stands
// aft over the drive. Ahead of it the ore deck carries eight bins, and the
// hull ends in a recessed intake with the smelter glowing in its throat. Two
// cutting booms reach forward either side of the intake, and four outriggers
// stand the hull off the rock.

// Station, half beam, crown, keel and corner radius.
const body = [
  [20, 29, 12, -12, 5],
  [27, 32, 13.5, -13, 5.5],
  [64, 32, 13.5, -13, 5.5],
  [112, 30, 13.5, -13, 5.5],
  [140, 27, 12.5, -12, 5],
  [150, 24.5, 11.5, -11, 4.5],
];
// A chamfered section: flat keel, flared bilge, upright wall with a paint
// band marked on it, chamfered shoulder and flat deck.
const section =
  (k: number) =>
  ([, half, top, bottom, radius]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * 0.52, bottom, radius * 0.7],
        [half, bottom + h * 0.26],
        [half, bottom + h * 0.56, 0],
        [half, bottom + h * 0.68, 0],
        [half, top - h * 0.2],
        [half * 0.62, top, radius * 0.7],
      ]),
      radius,
      k,
    );
  };
// A boom: station, width, height and corner radius.
const arm = [
  [124, 8, 9, 2],
  [150, 6.6, 7.6, 1.6],
  [207, 5.6, 6.4, 1.4],
];
const reach = 34;
const bins = [85, 99, 113, 127];
const ore = [0x7b6148, 0x56616d];

export function prospector(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-23, 23];
  const k = c.fine ? 4 : c.mid ? 2 : 1;

  // The hull: pale plating over dark frames, the operator's band on the wall
  // and hazard stripes round the mouth of the intake.
  const livery = (s: number, y: number, z: number) => {
    const [, half, top, bottom] = ease(body, s),
      f = (z - bottom) / (top - bottom);
    if (s < 27) return slate;
    if (s > 143) return Math.floor((Math.abs(y) + z + 40) / 5) % 2 ? paint : carbon;
    if (Math.abs(y) > half * 0.97 && f > 0.56 && f < 0.68) return paint;
    return f < 0.2 ? steel : f < 0.5 ? silver : f > 0.94 ? pearl : white;
  };
  const shell = sweep(c, body, section(k), livery);
  cap(c, shell[0], carbon);
  for (const y of engines) bell(c, y, 10.5, { root: 23 });
  // The reactor vent between the bells.
  turn(
    c,
    0,
    0,
    [
      [20.5, 4.4],
      [12, 4.8],
      [9, 5.4],
    ],
    steel,
    { seg: c.fine ? 16 : 8 },
  );
  turn(
    c,
    0,
    0,
    [
      [9, 5],
      [13, 2.4],
      [14, 0],
    ],
    pit,
    { seg: c.fine ? 16 : 8 },
  );

  // The intake: a rim, a dark funnel and the smelter at the back of it.
  const mouth = shell.at(-1)!;
  const inset = (scale: number, s: number) =>
    mouth.map(([, y, z]): Vec3 => [at(s), y * scale, (z - 0.25) * scale + 0.25]);
  const lip = inset(0.86, 150.8),
    throat = inset(0.44, 136);
  b.shell([mouth, lip], steel);
  b.shell([lip, throat], (j, i) => (i % 4 < 2 ? pit : carbon));
  cap(c, throat, amber, 1.2);
  if (c.mid)
    for (const y of [-12, -6, 0, 6, 12]) slab(c, 150.4, 151.8, y, 1.5, -8.6, 9.2, silver, { round: 0.4, bevel: 0 });
  // The chute the cut rock rides in on, with its conveyor.
  slab(c, 147, 191, 0, 33, -12.8, -9.8, steel, { round: 1, bevel: 1.4 });
  if (c.mid)
    for (const side of sides) slab(c, 149, 187, side * 16.4, 1.6, -10.2, -5.4, slate, { round: 0.5, bevel: 1.2 });
  if (c.fine) {
    b.box(at(169), 0, -9.7, 36, 28, 0.3, carbon);
    for (let s = 153; s < 187; s += 4) b.box(at(s), 0, -9.5, 0.9, 28, 0.5, steel);
    for (const [s, y, size] of [
      [158, 5, 2.4],
      [166, -7, 1.8],
      [171, 2, 2.8],
      [179, -3, 2],
      [183, 8, 1.6],
    ])
      b.box(at(s), y, -9 + size * 0.3, size, size * 0.9, size * 0.7, ore[s % 2]);
  }

  // The cutting booms. Each swings on a housing at the shoulder and ends in
  // a toothed drum with the cutting beam in its nose.
  for (const side of sides) {
    const y = side * reach;
    slab(c, 100, 132, side * 33.5, 9, -6, 7, slate, { round: 2, bevel: 2.4 });
    spin(
      c,
      116,
      y,
      6.8,
      [
        [4.6, 0],
        [4.6, 1.7],
        [3.6, 2.4],
        [0, 2.4],
      ],
      silver,
      { seg: c.fine ? 16 : 8 },
    );
    sweep(
      c,
      arm,
      ([, w, h, r]) => box(w, h, r, c.fine ? 2 : 1),
      (s, _y, z) =>
        s > 188 || s < 136 ? (Math.floor((s + z) / 4) % 2 ? paint : carbon) : z > 2 ? pearl : z < -2 ? steel : silver,
      { y },
    );
    turn(
      c,
      y,
      0,
      [
        [205, 3],
        [208, 6.4],
        [212, 8],
        [225, 8],
        [230, 5.6],
        [233, 2.2],
      ],
      steel,
      { seg: c.fine ? 20 : c.mid ? 12 : 8, coat: (s, i) => (s > 211 && s < 226 && i % 2 ? slate : steel) },
    );
    turn(
      c,
      y,
      0,
      [
        [233, 2.2],
        [234.2, 0],
      ],
      amber,
      { seg: c.fine ? 20 : c.mid ? 12 : 8, glow: 1.6 },
    );
    if (c.mid) {
      // The ram that swings the boom and the stay that takes its load.
      tube(c, point(110, y, 8.4), point(150, y, 5.6), 1.2, white);
      tube(c, point(150, y, 5.6), point(178, y, 4), 0.6, silver);
      tube(c, point(138, side * 21, 11.6), point(184, y, 3.6), 0.8, steel);
    }
    if (c.fine)
      for (const s of [213.5, 218.5, 223.5])
        for (let j = 0; j < 10; j++) {
          const a = ((j + (s > 216 && s < 221 ? 0.5 : 0)) * Math.PI) / 5;
          b.box(at(s), y + 8.5 * Math.cos(a), 8.5 * Math.sin(a), 2, 1.3, 1.3, j % 5 ? pearl : amber);
        }
  }

  // The outriggers: a thigh from the bilge to a knee, a shin and a pad.
  for (const side of sides)
    for (const [from, to] of [
      [50, 40],
      [90, 98],
    ]) {
      const knee = point(to, side * 44, -15.5),
        foot = point(to, side * 48, -26.4);
      tube(c, point(from, side * 29, -8.5), knee, 2, slate, { seg: c.fine ? 12 : 6 });
      tube(c, knee, foot, 1.4, silver, { seg: c.fine ? 12 : 6 });
      spin(
        c,
        to,
        side * 48,
        -26.2,
        c.mid
          ? [
              [1.6, 0],
              [5, -0.9],
              [5.4, -2.2],
              [4.2, -2.9],
              [0, -2.9],
            ]
          : [
              [1.6, 0],
              [5.2, -1.2],
              [0, -2.9],
            ],
        steel,
        { seg: c.fine ? 16 : c.mid ? 8 : 6 },
      );
      if (!c.mid) continue;
      spin(
        c,
        to,
        side * 44,
        -18,
        [
          [0, 0],
          [2.3, 0.7],
          [2.9, 2.5],
          [2.3, 4.3],
          [0, 5],
        ],
        paint,
        { seg: c.fine ? 12 : 8 },
      );
      tube(c, point(from + (to > from ? -14 : 14), side * 30, -3), knee, 0.8, steel, { seg: 6 });
    }
  // Reaction mass in two tanks slung under the keel.
  for (const side of sides) {
    drum(c, 56, 92, side * 12.5, -16.6, 5.6, white, { seg: c.fine ? 20 : c.mid ? 12 : 8 });
    if (c.mid)
      for (const s of [64, 81])
        turn(
          c,
          side * 12.5,
          -16.6,
          [
            [s, 5.75],
            [s + 3, 5.75],
          ],
          s === 64 ? paint : slate,
          { seg: c.fine ? 20 : 12 },
        );
  }

  // The ore deck: a coaming with eight bins, heaped as the hold fills.
  slab(c, 76, 136, 0, 35, 12.4, 15.4, slate, { round: 1.3, bevel: 1.6 });
  bins.forEach((s, bay) => {
    for (const side of sides) {
      const y = side * 8.8,
        seg = c.fine ? 16 : c.mid ? 10 : 8;
      if (c.mid)
        spin(
          c,
          s,
          y,
          15.3,
          [
            [6.3, 0],
            [6.3, 0.6],
            [5.6, 0.6],
            [5.6, 0.1],
          ],
          silver,
          { seg },
        );
      if (2 * bay + (side === 1 ? 0 : 1) < c.racks) {
        const heap = c.mid
          ? [
              [5.6, 0],
              [5, 1.5],
              [3, 2.6],
              [0, 3],
            ]
          : [
              [5.6, 0],
              [4, 2.2],
              [0, 3],
            ];
        spin(c, s, y, 15.4, heap, ore[(bay + (side === 1 ? 0 : 1)) % 2], { seg });
        if (c.fine)
          for (const [u, v, size] of [
            [-2.4, 1, 1.5],
            [1.6, -2, 1.2],
            [2.2, 1.8, 1],
          ])
            b.box(at(s + u), y + v, 17.4, size, size, size * 0.8, ore[(bay + (side === 1 ? 1 : 0)) % 2]);
      } else if (c.mid)
        spin(
          c,
          s,
          y,
          15.5,
          [
            [5.6, 0],
            [0, 0],
          ],
          pit,
          { seg },
        );
    }
  });
  if (c.fine) for (const s of [92, 106, 120]) b.box(at(s), 0, 15.5, 1.4, 33, 0.5, steel);

  // The bridge aft, glazed round its second storey, with the survey dish.
  pillar(
    c,
    [
      { z: 13, s0: 33, s1: 72, w: 31 },
      { z: 16.4, s0: 34, s1: 70.6, w: 29.4 },
      { z: 19.4, s0: 35.4, s1: 68, w: 27 },
      { z: 22, s0: 38, s1: 64, w: 22 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? pearl : white),
    { roof: pearl, glow: glazed(1) },
  );
  tube(c, point(42, 0, 21.8), point(42, 0, 30.4), 0.55, silver);
  if (c.mid) {
    spin(
      c,
      58,
      -6,
      22,
      [
        [0.6, 0],
        [0.8, 1.6],
        [4, 3.1],
        [4.3, 3.6],
        [0.7, 2.4],
        [0, 2.4],
      ],
      white,
    );
    slab(c, 41.4, 42.6, 0, 10, 27, 27.9, white, { round: 0.3, bevel: 0.2 });
    beacon(c, 42, 0, 31, amber, 0.9);
  }
  if (c.fine) {
    b.box(at(51), 4, 22.06, 11.6, 9, 0.1, navy);
    stencil(c, 'PS', 51, 1, 22.14, 6);
  }
  const half = (s: number) => ease(body, s)[1];
  windows(c, half, 31, 71, 8.4, 12, { size: 1.2 });
  // The floodlight gantry over the ore deck.
  for (const side of sides) tube(c, point(74.6, side * 16.6, 13.2), point(74.6, side * 16.6, 27.2), 0.7, steel);
  slab(c, 73.8, 75.4, 0, 36, 26.4, 28, slate, { round: 0.5, bevel: 0.3 });
  if (c.mid) for (const y of [-12, -4, 4, 12]) b.box(at(75.7), y, 27.2, 0.5, 4.4, 1.2, lamp, 1.8);

  // Heat exchangers on the flanks of the drive, glowing between the fins.
  if (c.mid)
    for (const side of sides) {
      b.box(at(41), side * 32.1, -1, 22, 0.5, 9, amber, 0.5);
      for (let s = 31; s <= 51; s += c.fine ? 2.5 : 5) b.box(at(s), side * 32.4, -1, 1.2, 0.9, 10.4, carbon);
    }
  if (c.fine)
    for (const side of sides) for (const s of [84, 140]) b.box(at(s), side * (half(s) + 0.1), 1, 3, 0.6, 3.4, pit);

  // Red to port and green to starboard on the boom housings.
  const lights = sides.map((side) => beacon(c, 116, side * 38.5, 3, side > 0 ? red : green));
  return { engines, lights };
}
