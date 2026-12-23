import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
  pale,
  ash,
  lead,
  gun,
  soot,
  pit,
  crimson,
  blood,
  ember,
  flame,
  lamp,
  fillet,
  mirror,
  ease,
  stops,
  face,
  ring,
  sweep,
  plate,
  slab,
  pillar,
  turret,
  muzzles,
  nozzle,
  lights,
  type P2,
} from './kit';

// The Jung mining ship. No picture of one exists, so the shape is ours: an
// open maw that swallows asteroids, a mill that crushes and smelts them, six
// ore hoppers hung in an open truss along a conveyor spine, and a small crew
// block with the drives. Everything is in thousandths of the length,
// measured from the lip of the maw.

type P3 = [s: number, y: number, z: number];
const model = ([s, y, z]: P3): Vec3 => [at(s), y * U, z * U];
const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: P3): P3 => {
  const d = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Each knot is a station, half beam, top, bottom and the cut of the corners.
// The armored frame round the maw, drawing in to a neck at the mill.
const jaw = [
  [3, 92.5, 72.5, -72.5, 17],
  [9, 95, 75, -75, 18],
  [98, 95, 75, -75, 18],
  [108, 91, 71, -71, 17],
  [122, 80, 62, -62, 15],
];
// The throat inside it, narrowing to the crusher rolls.
const gullet = [
  [3, 78.5, 58.5, -58.5, 12.5],
  [16, 75, 55, -55, 12],
  [70, 62, 44, -44, 10],
  [84, 58, 40, -40, 9],
  [113, 58, 40, -40, 9],
];
const mill = [
  [116, 90, 80, -80, 20],
  [128, 98, 90, -90, 22],
  [134, 100, 92, -92, 22],
  [326, 100, 92, -92, 22],
  [334, 97, 89, -89, 21],
];
const crew = [
  [768, 60, 46, -62, 14],
  [784, 80, 63, -81, 18],
  [792, 82, 66, -84, 18],
  [938, 82, 66, -84, 18],
  [952, 80, 63, -81, 18],
  [964, 73, 55, -73, 16],
];
// A box with all four long corners cut. Its flats, by face() in the kit, are
// 0 the lower chamfer, 1 the wall, 2 the upper chamfer and 3 the deck.
const boxed = ([, half, top, bottom, cut]: number[]) =>
  fillet(
    mirror([
      [half - cut, bottom],
      [half, bottom + cut],
      [half, top - cut],
      [half - cut, top],
    ]),
    3,
    3,
  );
const floor: [number, number] = [31, 0];

// Hopper bays and the frames between them. Each bay holds a pair of drums.
const frames = [340, 480, 620, 760],
  bays = [410, 550, 690],
  row = 57,
  drum = 44,
  rail = 104;

// The twin mount on the mill: station and deck height.
const battery = [172, 95.4],
  bore = 17;
export const minerMuzzles: Vec3[] = muzzles(battery[0], 0, battery[1], bore);

// The sections of a swept box between two stations.
const shell = (knots: number[][], from?: number, to?: number, step = 12) =>
  stops(knots, step, from, to).map((s) => ring(s, boxed(ease(knots, s))));
// Closed rings joined with no end caps, for open frames and bores.
const tube = (b: HullBuilder, rings: Vec3[][], paint: number, glow = 0) =>
  b.patch(
    rings.map((r) => [...r, r[0]]),
    paint,
    glow,
  );

// A raised frame right round a swept box at one station.
function hoop(b: HullBuilder, knots: number[][], s: number, wide: number, lift: number, paint: number) {
  const band = (t: number, out: number) => {
    const [, half, top, bottom, cut] = ease(knots, t);
    return ring(t, boxed([t, half + out, top + out, bottom - out, cut + out * 0.586]));
  };
  tube(
    b,
    [
      band(s - wide / 2 - lift * 0.5, -0.4),
      band(s - wide / 2, lift),
      band(s + wide / 2, lift),
      band(s + wide / 2 + lift * 0.5, -0.4),
    ],
    paint,
  );
}

// A square girder between two points, w across and h deep, with crisp edges.
function beam(b: HullBuilder, p: P3, q: P3, w: number, h: number, paint: number) {
  const d = unit(add(q, p, -1));
  const across = unit(Math.hypot(d[0], d[1]) < 0.05 ? [0, 1, 0] : cross(d, [0, 0, 1])),
    deep = cross(across, d);
  const end = (c: P3) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([u, v]) => model(add(add(c, across, (u * w) / 2), deep, (v * h) / 2)));
  b.loft([end(p), end(q)], paint);
}

// A round pipe along a path. Each corner is cut in two to ease the bend.
function pipe(b: HullBuilder, path: P3[], r: number, paint: number, n = 8) {
  const eased = path.flatMap((p, i) => {
    if (!i || i === path.length - 1) return [p];
    return [add(p, unit(add(path[i - 1], p, -1)), r * 1.6), add(p, unit(add(path[i + 1], p, -1)), r * 1.6)];
  });
  let up: P3 = [0, 0, 1];
  const rings = eased.map((p, i) => {
    const d = unit(add(eased[Math.min(i + 1, eased.length - 1)], eased[Math.max(i - 1, 0)], -1));
    // Carry the last frame along the pipe so the rings never twist.
    let lean = add(up, d, -(up[0] * d[0] + up[1] * d[1] + up[2] * d[2]));
    if (Math.hypot(lean[0], lean[1], lean[2]) < 0.1) lean = add([0, 1, 0], d, -d[1]);
    up = unit(lean);
    const side = cross(d, up);
    return Array.from({ length: n }, (_, j) => {
      const a = (j * Math.PI * 2) / n;
      return model(add(add(p, side, r * Math.cos(a)), up, r * Math.sin(a)));
    });
  });
  b.skin(rings, paint);
}

// A turned part with its axis across the ship: radius, then offset along y.
function spin(b: HullBuilder, c: P3, profile: number[][], paint: number, steps = 14) {
  b.patch(
    profile.map(([r, d]) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = (i * Math.PI * 2) / steps;
        return model([c[0] + r * Math.cos(a), c[1] + d, c[2] + r * Math.sin(a)]);
      }),
    ),
    paint,
  );
}
// A short closed cylinder with its rims eased.
const puck = (r: number, half: number, edge = Math.min(0.8, r * 0.2)) => [
  [0.01, -half],
  [r - edge, -half],
  [r, -half + edge],
  [r, half - edge],
  [r - edge, half],
  [0.01, half],
];
// A turned part standing upright: radius, then height.
const turn = (
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  profile: number[][],
  paint: number,
  steps = 28,
  glow = 0,
) =>
  b.lathe(
    at(s),
    y * U,
    z * U,
    profile.map(([r, d]) => [r * U, d * U]),
    paint,
    glow,
    'z',
    steps,
  );

// A flat marking raised off a face: its outline, and the way it stands out.
const decal = (b: HullBuilder, outline: P3[], push: P3, paint: number) =>
  b.loft([outline.map(model), outline.map((p) => model(add(p, push)))], paint);

// A cutter tooth on the wall of the throat. It stands on its foot, runs
// along the wall and leans into the opening, raked toward the rolls.
function tooth(b: HullBuilder, s: number, foot: P2, along: P2, inward: P2, size: number, paint: number) {
  const corner = (ds: number, a: number, h: number): Vec3 =>
    model([s + ds, foot[0] + along[0] * a + inward[0] * h, foot[1] + along[1] * a + inward[1] * h]);
  const w = size * 0.5,
    l = size * 0.62;
  b.loft(
    [
      [corner(-l, -w, -2), corner(l, -w, -2), corner(l, w, -2), corner(-l, w, -2)],
      [
        corner(l * 0.3, -w * 0.16, size),
        corner(l * 0.62, -w * 0.16, size),
        corner(l * 0.62, w * 0.16, size),
        corner(l * 0.3, w * 0.16, size),
      ],
    ],
    paint,
  );
}
// One row of teeth right round the throat at a station.
function bite(b: HullBuilder, s: number, size: number, across: number, up: number, paint: number) {
  const [, half, top, , cut] = ease(gullet, s);
  const spread = (n: number, reach: number) => Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * 2 * reach);
  const h = Math.SQRT1_2;
  for (const v of sides) {
    for (const y of spread(across, half - cut - 2)) tooth(b, s, [y, v * top], [1, 0], [0, -v], size, paint);
    for (const z of spread(up, top - cut - 2)) tooth(b, s, [v * half, z], [0, 1], [-v, 0], size, paint);
    for (const w of sides)
      tooth(b, s, [v * (half - cut / 2), w * (top - cut / 2)], [h, -v * w * h], [-v * h, -w * h], size, paint);
  }
}

export function minerGeometry() {
  const b = new HullBuilder();

  // The maw: an armored frame open at the bow, hooped and plated in crimson.
  tube(b, shell(jaw), lead);
  for (const s of [34, 80]) hoop(b, jaw, s, 6, 2.4, gun);
  plate(b, jaw, boxed, 40, 74, face(3), crimson, { lift: 0.7, cap: blood });
  plate(b, jaw, boxed, 40, 74, floor, crimson, { lift: 0.7, cap: blood });
  for (const starboard of [false, true]) {
    plate(b, jaw, boxed, 40, 74, face(1, 3, starboard), crimson, { lift: 0.7, cap: blood });
    for (const n of [0, 2]) plate(b, jaw, boxed, 40, 74, face(n, 3, starboard), gun, { lift: 0.7, cap: soot });
  }
  // Hazard stripes round the frame behind the lip.
  for (const v of sides) {
    for (let i = -3; i <= 3; i++)
      decal(
        b,
        [
          [12, i * 20 - 7, v * 74.4],
          [12, i * 20 - 1, v * 74.4],
          [27, i * 20 + 7, v * 74.4],
          [27, i * 20 + 1, v * 74.4],
        ],
        [0, 0, v * 1.3],
        crimson,
      );
    for (let i = -2; i <= 2; i++)
      decal(
        b,
        [
          [12, v * 94.4, i * 20 - 7],
          [12, v * 94.4, i * 20 - 1],
          [27, v * 94.4, i * 20 + 7],
          [27, v * 94.4, i * 20 + 1],
        ],
        [0, v * 1.3, 0],
        crimson,
      );
  }
  // The lip: a flat rim between two bevels, striped, with a work lamp on
  // each corner.
  const lip = (s: number, half: number, high: number, cut: number) => ring(s, boxed([s, half, high, -high, cut]));
  tube(b, [lip(3, 92.5, 72.5, 17), lip(1, 90, 70, 16)], lead);
  tube(b, [lip(1, 90, 70, 16), lip(1, 80.5, 60.5, 13)], ash);
  tube(b, [lip(1, 80.5, 60.5, 13), lip(3, 78.5, 58.5, 12.5)], lead);
  for (const v of sides) {
    for (let i = -3; i <= 3; i++)
      b.loft(
        [0, 1.7].map((s) =>
          ring(s, [
            [i * 18 - 6, v * 62],
            [i * 18, v * 62],
            [i * 18 + 6, v * 68.5],
            [i * 18, v * 68.5],
          ]),
        ),
        crimson,
      );
    for (let i = -2; i <= 2; i++)
      b.loft(
        [0, 1.7].map((s) =>
          ring(s, [
            [v * 82, i * 18 - 6],
            [v * 82, i * 18],
            [v * 88.5, i * 18 + 6],
            [v * 88.5, i * 18],
          ]),
        ),
        crimson,
      );
    for (const w of sides) b.box(at(1.1), v * 78 * U, w * 58 * U, 2.2 * U, 6 * U, 6 * U, lamp, 1.6);
  }

  // The throat darkens as it narrows, behind three rows of cutter teeth.
  tube(b, shell(gullet, 3, 16, 7), gun);
  tube(b, shell(gullet, 16, 70), soot);
  tube(b, shell(gullet, 70, 100), pit);
  tube(b, shell(gullet, 100, 113), blood, 0.5);
  bite(b, 12, 11, 9, 6, pale);
  bite(b, 38, 9.5, 8, 5, ash);
  bite(b, 62, 8, 7, 4, pale);
  // Two ringed crusher rolls across it, and the furnace glowing behind
  // its grate.
  const rings = Array.from({ length: 12 }, (_, i) => {
    const y = -55 + i * 10;
    return [
      [7, y - 5],
      [10, y - 3.4],
      [10, y + 3.4],
      [7, y + 5],
    ];
  }).flat();
  for (const v of sides) spin(b, [92, 0, v * 20], rings, ash, 16);
  slab(b, 109, 116.6, 0, 114, -39, 39, pit, { round: 5, bevel: 0.5 });
  slab(b, 107.6, 110, 0, 96, -34, 34, ember, { round: 5, bevel: 0.6, glow: 0.9 });
  slab(b, 106.8, 109, 0, 58, -8, 8, flame, { round: 3, bevel: 0.5, glow: 1.5 });
  for (let i = -2; i <= 2; i++) slab(b, 104, 107.4, i * 18, 4.6, -38, 38, soot, { round: 0.8, bevel: 0.6 });

  // A grapple arm folded along each side of the frame: shoulder, elbow,
  // wrist and a two-jawed claw, with a ram across the fold.
  for (const side of sides) {
    const y = side * rail,
      shoulder: P3 = [94, y, 0],
      elbow: P3 = [26, y, -16],
      wrist: P3 = [78, y, 26];
    spin(b, [94, side * 99, 0], puck(13, 5.4), gun, 18);
    spin(b, [94, side * 106.4, 0], puck(7, 2.2), crimson);
    beam(b, shoulder, elbow, 7, 10, ash);
    spin(b, elbow, puck(8, 4.6), gun);
    spin(b, elbow, puck(4.4, 5.4), crimson, 12);
    beam(b, elbow, wrist, 5.6, 7.5, lead);
    spin(b, wrist, puck(6, 4), gun, 12);
    pipe(
      b,
      [
        [82, y, -2.8],
        [50, y, 3.4],
      ],
      1.8,
      pale,
    );
    const upper: P3[] = [wrist, [90, y, 41], [103, y, 44], [111, y, 37]],
      lower: P3[] = [wrist, [93, y, 22], [105, y, 25], [111, y, 33]];
    for (const talon of [upper, lower])
      for (let i = 1; i < 4; i++) beam(b, talon[i - 1], talon[i], 5.4 - i * 0.5, 6.8 - i * 1.1, i === 3 ? pale : ash);
    // The cradle the elbow rests in.
    slab(b, 20, 31, side * 97, 8, -26, -8, gun, { round: 1.5 });
    // Rams between the frame and the mill, above and below.
    for (const v of sides) {
      pipe(
        b,
        [
          [94, side * 52, v * 76.5],
          [126, side * 52, v * 85],
        ],
        2.6,
        pale,
      );
      pipe(
        b,
        [
          [109, side * 52, v * 80.5],
          [126, side * 52, v * 85],
        ],
        4.2,
        gun,
      );
    }
  }

  // The mill: a hooped block with crimson along its shoulders.
  sweep(b, mill, boxed, lead, { step: 12, cap: gun });
  for (const s of [146, 206, 266, 321]) hoop(b, mill, s, 6, 2.4, gun);
  plate(b, mill, boxed, 119, 131, face(3), crimson, { lift: 0.7, cap: blood });
  for (const starboard of [false, true])
    for (const [from, to] of [
      [151, 201],
      [211, 261],
      [271, 316],
    ]) {
      plate(b, mill, boxed, from, to, face(2, 3, starboard), crimson, { lift: 0.7, cap: blood });
      plate(b, mill, boxed, from, to, face(0, 3, starboard), gun, { lift: 0.7, cap: soot });
    }
  for (const side of sides) {
    // The crusher housing on each flank, with armor, louvres and lamps.
    slab(b, 150, 316, side * 99, 16, -56, 28, lead, { round: 4, bevel: 8 });
    slab(b, 160, 232, side * 106.6, 2, -44, 16, crimson, { round: 0.8, bevel: 2 });
    for (let i = 0; i < 4; i++)
      slab(b, 246 + i * 15, 256 + i * 15, side * 106.8, 1.6, 0, 14, soot, { round: 0.6, bevel: 1 });
    lights(b, 160, 310, side * 107, 21.5, 18, 1.8);
    // A railed catwalk along the top of the housing.
    slab(b, 156, 310, side * 104, 7, 27.4, 29.2, ash, { round: 0.4, bevel: 0.6 });
    slab(b, 156, 310, side * 107, 0.9, 28.6, 33, lead, { round: 0.3, bevel: 0.3 });
    // The slag chute, spilling down and aft with a hot mouth.
    pillar(
      b,
      [
        { z: -28, s0: 246, s1: 276, y: side * 103, w: 12 },
        { z: -58, s0: 256, s1: 290, y: side * 104, w: 12 },
        { z: -80, s0: 268, s1: 300, y: side * 104.5, w: 11 },
      ],
      gun,
      { cap: pit, round: 2 },
    );
    slab(b, 271, 288, side * 110, 1.4, -75, -61, crimson, { round: 0.6, bevel: 1.5 });
    slab(b, 272, 296, side * 104.5, 6, -81.4, -79.4, ember, { round: 0.8, glow: 1.1 });
    // Deck hatches beside the gun.
    slab(b, 152, 196, side * 54, 30, 91, 93.6, crimson, { round: 1, bevel: 3 });
    // Three reagent tanks across a cradle, piped to the furnace casing and
    // down over the shoulder to the housing.
    slab(b, 216, 296, side * 58, 14, 90, 95, gun, { round: 1.5, bevel: 3 });
    for (const s of [228, 256, 284]) {
      spin(b, [s, side * 58, 101.5], puck(7.5, 9, 2.2), ash);
      pipe(
        b,
        [
          [s, side * 32, 98.4],
          [s, side * 52, 98.4],
        ],
        1.6,
        ash,
        6,
      );
    }
    for (const s of [242, 270])
      pipe(
        b,
        [
          [s, side * 58, 95.4],
          [s, side * 79.6, 94.4],
          [s, side * 102.2, 71.8],
          [s, side * 102.2, 24],
        ],
        2.2,
        ash,
      );
  }
  // The gun deck, and the sump under the crushers.
  slab(b, 146, 202, 0, 58, 90, battery[1], ash, { round: 2, bevel: 5 });
  slab(b, 168, 304, 0, 104, -98, -90, gun, { round: 3, bevel: 8 });
  slab(b, 196, 276, 0, 48, -99.2, -97.2, crimson, { round: 0.8, bevel: 2 });

  // The furnace casing, with two refinery stacks that end in lit vents.
  pillar(
    b,
    [
      { z: 90, s0: 208, s1: 314, y: 0, w: 72 },
      { z: 97, s0: 210, s1: 312, y: 0, w: 68 },
      { z: 100, s0: 214, s1: 308, y: 0, w: 60 },
    ],
    ash,
    { cap: gun, round: 6 },
  );
  const stack = (s: number, top: number) => {
    const neck = top - 10,
      girth = (z: number) => 17 - ((z - 105) / (neck - 105)) * 3.5;
    turn(
      b,
      s,
      0,
      0,
      [
        [21, 99],
        [21, 103],
        [17, 105],
      ],
      gun,
      20,
    );
    turn(
      b,
      s,
      0,
      0,
      [
        [17, 105],
        [13.5, neck],
      ],
      lead,
      20,
    );
    turn(
      b,
      s,
      0,
      0,
      [
        [girth(128), 128],
        [girth(128) + 0.9, 128.7],
        [girth(140) + 0.9, 139.3],
        [girth(140), 140],
      ],
      crimson,
      20,
    );
    turn(
      b,
      s,
      0,
      0,
      [
        [13.5, neck],
        [16.5, neck + 2],
        [16.5, top - 2],
        [15, top],
      ],
      ash,
      20,
    );
    turn(
      b,
      s,
      0,
      0,
      [
        [15, top],
        [12, top],
        [11.5, top - 8],
      ],
      soot,
      20,
    );
    turn(
      b,
      s,
      0,
      0,
      [
        [11.5, top - 7],
        [0.01, top - 7],
      ],
      ember,
      20,
      1.2,
    );
    turn(
      b,
      s,
      0,
      0,
      [
        [6, top - 6.4],
        [0.01, top - 6.4],
      ],
      flame,
      20,
      1.8,
    );
    for (const side of sides)
      pipe(
        b,
        [
          [s, side * 13, 132],
          [s, side * 30, 99],
        ],
        1.4,
        gun,
        6,
      );
  };
  stack(236, 180);
  stack(288, 170);
  slab(b, 249.5, 274.5, 0, 6, 150, 153, gun, { round: 0.8 });
  turret(b, battery[0], 0, battery[1], bore);

  // The conveyor spine over the hoppers: a girder with a belt bed, guard
  // rails, rollers and a catwalk down each side.
  slab(b, 326, 348, 0, 40, 50, 80, ash, { round: 4, bevel: 5 });
  slab(b, 330, 800, 0, 26, 58, 68, gun, { round: 2, bevel: 2 });
  slab(b, 346, 798, 0, 19, 67, 69.2, soot, { round: 0.4, bevel: 0.4 });
  for (const side of sides) {
    slab(b, 346, 798, side * 11.4, 2.8, 67, 72, ash, { round: 0.7, bevel: 0.7 });
    slab(b, 346, 782, side * 17.5, 8, 65.6, 67.2, ash, { round: 0.4, bevel: 0.4 });
    slab(b, 346, 782, side * 21, 0.9, 66.6, 71, lead, { round: 0.3, bevel: 0.3 });
  }
  for (let s = 351; s < 796; s += 7)
    if (bays.every((c) => Math.abs(s - c) > 12)) spin(b, [s, 0, 70.3], puck(1.5, 9.4, 0.4), pale, 8);
  // The keel girder under them.
  slab(b, 330, 800, 0, 20, -88, -77.2, gun, { round: 2, bevel: 3 });

  // The truss: four frames tied by chords down each side, with crossed
  // braces in every bay and hazard bands on the posts.
  for (const f of frames) {
    for (const [z0, z1] of [
      [58.8, 65.2],
      [-30.2, -23.8],
      [-82.2, -75.8],
    ])
      slab(b, f - 3, f + 3, 0, 2 * rail + 6.2, z0, z1, lead, { round: 1.2, bevel: 1 });
    slab(b, f - 2.4, f + 2.4, 0, 6, -80, 60, gun, { round: 1, bevel: 1 });
    for (const side of sides) {
      slab(b, f - 3, f + 3, side * rail, 6.2, -82.2, 65.2, lead, { round: 1.2, bevel: 1 });
      for (const z of [-62, -48, 30, 44])
        slab(b, f - 3.7, f + 3.7, side * rail, 7.6, z, z + 7, crimson, { round: 1.2, bevel: 0.6 });
    }
  }
  for (const side of sides) {
    for (const z of [62, -27, -79]) slab(b, 340, 760, side * rail, 5, z - 2.5, z + 2.5, lead, { round: 1, bevel: 1 });
    frames.slice(1).forEach((f, i) => {
      beam(b, [frames[i], side * rail, -77], [f, side * rail, 60], 2.6, 3.2, gun);
      beam(b, [frames[i], side * (rail - 0.7), 60], [f, side * (rail - 0.7), -77], 2.6, 3.2, gun);
    });
    // Stubs onto the mill, and struts drawing in to the crew block.
    for (const [z0, z1] of [
      [57, 67],
      [-32, -22],
      [-84, -74],
    ])
      slab(b, 331, 340, side * 62, 18, z0, z1, gun, { round: 1.5, bevel: 1.5 });
    beam(b, [760, side * rail, 62], [796, side * 73, 56], 5, 5, lead);
    beam(b, [760, side * rail, -27], [794, side * 81, -20], 5, 5, lead);
    beam(b, [760, side * rail, -79], [796, side * 73, -75], 5, 5, lead);
  }

  // Six ore hoppers: a pale drum under a dome, banded in crimson, over a
  // cone that draws down to the discharge gate.
  const hopper = (s: number, y: number) => {
    turn(
      b,
      s,
      y,
      0,
      [
        [0.01, -86],
        [7, -86],
        [7, -79],
        [10, -77],
      ],
      gun,
      16,
    );
    turn(
      b,
      s,
      y,
      0,
      [
        [10, -77],
        [drum - 1.5, -33],
        [drum, -30],
      ],
      ash,
    );
    turn(
      b,
      s,
      y,
      0,
      [
        [drum, -32],
        [drum + 2.4, -31],
        [drum + 2.4, -25],
        [drum, -24],
      ],
      gun,
    );
    turn(
      b,
      s,
      y,
      0,
      [
        [drum, -30],
        [drum, 46],
      ],
      pale,
    );
    turn(
      b,
      s,
      y,
      0,
      [
        [drum, 6],
        [drum + 0.8, 6.8],
        [drum + 0.8, 21.2],
        [drum, 22],
      ],
      crimson,
    );
    for (const z of [-10, 38])
      turn(
        b,
        s,
        y,
        0,
        [
          [drum, z],
          [drum + 1.2, z + 0.8],
          [drum + 1.2, z + 3.2],
          [drum, z + 4],
        ],
        ash,
      );
    turn(
      b,
      s,
      y,
      0,
      [
        [drum, 46],
        [drum - 1, 53],
        [drum - 5, 61],
        [drum - 12, 68],
        [drum - 21, 73.5],
        [drum - 31, 77],
        [12, 77.4],
      ],
      pale,
    );
    turn(
      b,
      s,
      y,
      0,
      [
        [12, 76],
        [12, 82],
        [10.5, 83.5],
        [0.01, 83.5],
      ],
      gun,
      16,
    );
  };
  for (const c of bays) {
    // The tripper over the belt, and the loading bridge to both hatches.
    slab(b, c - 11, c + 11, 0, 34, 62, 87, ash, { round: 3, bevel: 4 });
    slab(b, c - 7, c + 7, 0, 20, 86, 88.6, crimson, { round: 1, bevel: 2 });
    slab(b, c - 6, c + 6, 0, 2 * row, 77.6, 82.4, lead, { round: 1.2, bevel: 2 });
    // A tie between the two drums, and the duct that joins their gates.
    slab(b, c - 8, c + 8, 0, 26, -32, -23, gun, { round: 1.5, bevel: 2 });
    slab(b, c - 5, c + 5, 0, 2 * row, -90, -84, gun, { round: 1.2, bevel: 2 });
    for (const side of sides) {
      hopper(c, side * row);
      slab(b, c - 10, c + 10, side * row, 24, -92, -84.6, lead, { round: 2, bevel: 3 });
      slab(b, c - 6, c + 6, side * row, 14, -93.4, -91.2, crimson, { round: 0.8, bevel: 1.5 });
      // Braces from the frames in to each gate, and a work lamp overhead.
      for (const f of [c - 70, c + 70]) {
        beam(b, [f, side * (rail - 2), -79], [c, side * (row + 9), -87], 3, 3, gun);
        beam(b, [f, side * 9, -80], [c, side * (row - 9), -87], 3, 3, gun);
      }
      slab(b, c - 4, c + 4, side * rail, 6, 57, 59.4, lamp, { round: 0.6, glow: 1.6 });
    }
  }

  // The crew block: armored, with crimson shoulders and a belly plate.
  sweep(b, crew, boxed, lead, { step: 12, cap: soot });
  for (const s of [798, 934]) hoop(b, crew, s, 5, 2, gun);
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [803, 862],
      [870, 929],
    ])
      plate(b, crew, boxed, from, to, face(2, 3, starboard), crimson, { lift: 0.7, cap: blood });
    plate(b, crew, boxed, 803, 929, face(0, 3, starboard), gun, { lift: 0.7, cap: soot });
  }
  plate(b, crew, boxed, 812, 920, floor, crimson, { lift: 0.7, cap: blood });
  for (const side of sides) {
    slab(b, 804, 868, side * 82.4, 1.8, 2, 30, crimson, { round: 0.6, bevel: 2 });
    lights(b, 806, 930, side * 82, 39, 22, 1.8);
    // The tender bay in each flank, lit inside, and a docking port.
    slab(b, 874, 930, side * 82.4, 1.8, -52, -6, crimson, { round: 1, bevel: 2 });
    slab(b, 878, 926, side * 83, 1.8, -48, -10, pit, { round: 0.8, bevel: 1.5 });
    for (let i = 0; i < 3; i++)
      slab(b, 884 + i * 14, 892 + i * 14, side * 83.8, 1.4, -45, -40, i === 1 ? lamp : flame, {
        round: 0.4,
        glow: 1.6,
      });
    slab(b, 881, 923, side * 83.8, 1.4, -14.6, -13, flame, { round: 0.3, glow: 1.4 });
    spin(b, [836, side * 82, -34], puck(8, 1.7), gun, 16);
    spin(b, [836, side * 82, -34], puck(5.4, 2.4), pit, 16);
    slab(b, 832, 840, side * 82.5, 1.4, -23.4, -22, flame, { round: 0.3, glow: 1.5 });
    slab(b, 808, 864, side * 82.3, 1.6, -58, -51, ash, { round: 0.5, bevel: 2 });
    // Two skids under the belly.
    slab(b, 816, 926, side * 42, 7, -90, -83, gun, { round: 1.5, bevel: 6 });
  }

  // The bridge house: a base, one band of windows and an overhanging roof.
  pillar(
    b,
    [
      { z: 64, s0: 798, s1: 872, y: 0, w: 104 },
      { z: 78, s0: 802, s1: 870, y: 0, w: 98 },
    ],
    lead,
    { cap: gun, round: 5 },
  );
  pillar(
    b,
    [
      { z: 78, s0: 805, s1: 867, y: 0, w: 92 },
      { z: 88, s0: 806, s1: 867, y: 0, w: 90 },
    ],
    soot,
    { round: 4 },
  );
  for (let i = -3; i <= 3; i++)
    slab(b, 803.4, 806.4, i * 12, 8.4, 80.4, 86, i === 1 ? flame : lamp, { round: 1, bevel: 0.5, glow: 1.6 });
  for (const side of sides)
    for (let i = 0; i < 5; i++)
      slab(b, 811 + i * 11.4, 819 + i * 11.4, side * 45.7, 2.2, 80.4, 86, i === 3 ? flame : lamp, {
        round: 0.8,
        glow: 1.6,
      });
  pillar(
    b,
    [
      { z: 88, s0: 800, s1: 871, y: 0, w: 102 },
      { z: 92.5, s0: 801, s1: 870, y: 0, w: 100 },
      { z: 96, s0: 809, s1: 864, y: 0, w: 84 },
    ],
    ash,
    { cap: gun, round: 5 },
  );
  slab(b, 818, 846, 0, 30, 95, 97.4, crimson, { round: 1, bevel: 2 });
  // A mast with a yard and a beacon.
  slab(b, 852, 857, 0, 4, 95, 112, gun, { round: 0.8 });
  slab(b, 853, 856, 0, 26, 105.4, 107.4, gun, { round: 0.6 });
  slab(b, 853.2, 855.8, 0, 2.4, 111.6, 113.2, ember, { round: 0.4, glow: 1.8 });

  // The after gun, bearing astern between two canted fins with crimson tips.
  slab(b, 884, 932, 0, 50, 64, 69.6, ash, { round: 2, bevel: 5 });
  turret(b, 908, 0, 69.6, 16, { aim: -1 });
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 50, s0: 878, s1: 958, y: side * 66, w: 14 },
        { z: 80, s0: 897, s1: 956, y: side * 76, w: 10.5 },
        { z: 98, s0: 911, s1: 954, y: side * 82, w: 8.4 },
      ],
      lead,
      { round: 2.6 },
    );
    pillar(
      b,
      [
        { z: 98, s0: 911, s1: 954, y: side * 82, w: 8.4 },
        { z: 110, s0: 921, s1: 952, y: side * 86, w: 6.4 },
      ],
      crimson,
      { cap: blood, round: 2.6 },
    );
    slab(b, 930, 944, side * 86, 3, 109.6, 110.8, ember, { round: 0.5, glow: 1.6 });
  }

  // The drive block: four square nozzles, two by two, over a crimson band.
  slab(b, 950, 977, 0, 138, -76, 58, gun, { round: 8, bevel: 5 });
  for (const side of sides) for (const z of [25, -43]) nozzle(b, 1000, side * 33.5, z, 54, 50, 40, ash);
  slab(b, 968, 988, 0, 5, -66, 48, gun, { round: 1, bevel: 1 });
  slab(b, 968, 990.6, 0, 124, -13, -5, crimson, { round: 1.2, bevel: 0.6 });
  for (const side of sides)
    for (let i = 0; i < 4; i++)
      slab(b, 985, 991.4, side * (12 + i * 13), 6, -10.2, -7.8, i === 2 ? lamp : flame, {
        round: 0.4,
        bevel: 0.3,
        glow: 1.5,
      });

  return b.geometry();
}
