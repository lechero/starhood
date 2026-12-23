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
  glass,
  fillet,
  mirror,
  ease,
  stops,
  ring,
  sweep,
  plate,
  slab,
  pillar,
  blade,
  turret,
  muzzles,
  nozzle,
  windows,
  lights,
  type P2,
  type Rib,
} from './kit';

// The Jung missile frigate, our own design: an arsenal ship that stands
// behind the line and fires in volleys. She is a flat-topped magazine box
// with three fields of launch cells sunk into the deck, a row of box
// launchers on each shoulder, a short wedge bow and three square drives.
// Everything is in thousandths of the length, measured from the bow.

const beam = 108,
  deck = 70,
  keel = -90;
// The launch deck: three fields of cells, six along and four across, each in
// a tray sunk into the deck.
const pitch = 23,
  margin = 5,
  tray = 2 * pitch + margin,
  field = 6 * pitch + 2 * margin,
  well = 16;
const fields = [252, 416, 604];
// Cells standing open in each field: the row from the bow, then 0 for the
// inner pair of columns and 1 for the outer pair.
const open = [
  [
    [1, 0],
    [3, 1],
    [5, 0],
  ],
  [
    [0, 1],
    [4, 0],
  ],
  [
    [2, 1],
    [3, 0],
    [5, 1],
  ],
];

// The bow wedge widens and deepens in straight lines from the sensor head to
// the magazine.
const wedge = (s: number) => [
  s,
  48 + ((s - 22) * 60) / 178,
  37 + ((s - 22) * 33) / 178,
  -38 - ((s - 22) * 52) / 178,
  0,
];
const amid = (s: number, sunk = 0) => [s, beam, deck, keel, sunk];
// Station, half beam, deck, bottom and the depth of the cell tray.
const hull = [
  [2, 37, 27, -24, 0],
  [9, 43, 32, -31, 0],
  wedge(22),
  wedge(110),
  wedge(196),
  amid(200),
  ...fields.flatMap((s) => [
    amid(s - 3),
    amid(s - 0.5),
    amid(s, well),
    amid(s + 3, well),
    amid(s + field - 3, well),
    amid(s + field, well),
    amid(s + field + 0.5),
    amid(s + field + 3),
  ]),
  amid(850),
  [872, 106, 70, -82, 0],
  [905, 98, 66, -62, 0],
];
// An outline with a radius of its own at each corner.
const rounded = (corners: number[][], k = 3): P2[] => {
  const points = corners.map(([y, z]): P2 => [y, z]);
  return corners.flatMap(([, , r], i) => fillet(points, r, k).slice(i * (k + 1), (i + 1) * (k + 1)));
};
// Flat keel, chine, upright wall, a broad shoulder and the flat deck, with
// the tray sunk into the middle of it.
const magazine = ([, half, top, bottom, sunk]: number[]) => {
  const h = top - bottom,
    lip = Math.min(tray, half * 0.5);
  const port = [
    [half * 0.78, bottom, 3],
    [half, bottom + h * 0.15, 3],
    [half, top - h * 0.21, 2.6],
    [half * 0.7, top, 2.2],
    [lip, top, 0.8],
    [lip, top - sunk, 0.8],
  ];
  return rounded([...port, ...port.map(([y, z, r]) => [-y, z, r]).reverse()]);
};
// Ring points of each flat of the hull, counted up the port side: 0 chine,
// 1 wall, 2 shoulder, 3 side deck. The keel flat closes the ring.
const flat = (n: number, starboard = false): [number, number] => {
  const c = starboard ? 10 - n : n;
  return [c * 4 + 3, (c + 1) * 4];
};
const under: [number, number] = [47, 0];

// The shoulder amidships: its foot on the wall, its head on the deck, the way
// down it and the way out of it.
const foot: P2 = [beam, deck - 0.21 * (deck - keel)],
  head: P2 = [beam * 0.7, deck],
  slope = Math.hypot(foot[0] - head[0], foot[1] - head[1]);
const down: P2 = [(foot[0] - head[0]) / slope, (foot[1] - head[1]) / slope],
  out: P2 = [-down[1], down[0]];
// A rounded block lying on the shoulder of one side: a runs down the shoulder
// from its middle and o stands off it.
function crate(
  b: HullBuilder,
  side: number,
  s0: number,
  s1: number,
  [a0, a1]: number[],
  [o0, o1]: number[],
  paint: number,
  round = 1,
  cap = paint,
) {
  const box = (inset: number) =>
    fillet(
      [
        [a0 + inset, o0],
        [a1 - inset, o0],
        [a1 - inset, o1 - inset],
        [a0 + inset, o1 - inset],
      ],
      round,
      2,
    ).map(([a, o]): P2 => [
      side * ((foot[0] + head[0]) / 2 + a * down[0] + o * out[0]),
      (foot[1] + head[1]) / 2 + a * down[1] + o * out[1],
    ]);
  b.skin([ring(s0, box(round)), ring(s0 + round, box(0)), ring(s1 - round, box(0)), ring(s1, box(round))], paint, cap);
}

// A raised panel on part of one flat of the hull. It runs across the flat
// from u0 to u1, counted from the flat's first corner to its second.
function panel(
  b: HullBuilder,
  from: number,
  to: number,
  [first, last]: [number, number],
  [u0, u1]: number[],
  paint: number,
  lift = 0.7,
  rim = paint,
) {
  const rows = stops(hull, 12, from, to).map((s) => {
    const outline = magazine(ease(hull, s)),
      p = outline[first],
      q = outline[last];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let ny = (q[1] - p[1]) / d,
      nz = (p[0] - q[0]) / d;
    if (ny * (p[0] + q[0]) + nz * (p[1] + q[1]) < 0) {
      ny = -ny;
      nz = -nz;
    }
    return [u0, u1].map((u) => {
      const y = p[0] + (q[0] - p[0]) * u,
        z = p[1] + (q[1] - p[1]) * u;
      return {
        foot: [at(s), y * U, z * U] as Vec3,
        top: [at(s), (y + ny * lift) * U, (z + nz * lift) * U] as Vec3,
      };
    });
  });
  b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
  );
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim);
  for (const edge of [0, 1]) b.patch([rows.map((r) => r[edge].top), rows.map((r) => r[edge].foot)], rim);
}

// The drive block: station, half beam, top and bottom.
const drive = [
  [866, 92, 46, -38],
  [962, 92, 46, -38],
  [974, 90, 44.4, -36.4],
  [988, 86, 41, -33],
];
const brick = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 9, bottom],
      [half, bottom + 9],
      [half, top - 11],
      [half - 12, top],
    ]),
    3,
    3,
  );

// A missile nose, a fire-control dome and its pedestal: radius and height.
const nose = [
  [8, 0],
  [8, 2.2],
  [7.2, 4.4],
  [5.4, 6.4],
  [3, 7.9],
  [0.9, 8.7],
  [0, 8.9],
];
const post = [
  [10, 0],
  [10, 2.6],
  [6.4, 4.2],
  [6.4, 11.5],
  [9.4, 13.6],
  [11.4, 14.2],
];
const dome = [
  [11.4, 14.2],
  [12.4, 17.6],
  [11.6, 22],
  [9.2, 26],
  [5.4, 29],
  [1.6, 30.3],
  [0, 30.5],
];
const scaled = (profile: number[][]) => profile.map(([r, d]) => [r * U, d * U]);

// The twin mounts on the forward deck corners: station, offset, deck and size.
const corner = [224, 56, deck + 2.4, 18];
// Their four muzzles bear on the bow, in model units.
export const launcherMuzzles: Vec3[] = sides.flatMap((side) =>
  muzzles(corner[0], side * corner[1], corner[2], corner[3]),
);

export function launcherGeometry() {
  const b = new HullBuilder();

  // The hull is one section from the stem to the transom.
  sweep(b, hull, magazine, lead, { step: 8, cap: gun, to: 203 });
  sweep(b, hull, magazine, lead, { step: 80, cap: gun, from: 203, to: 847 });
  sweep(b, hull, magazine, lead, { step: 8, cap: gun, from: 847 });
  // A broad crimson band round the hull at each end of the magazine.
  for (const from of [204, 808])
    for (const range of [
      [28, 19],
      [19, 28],
    ] as [number, number][])
      plate(b, hull, magazine, from, from + 38, range, crimson, { lift: 0.5, cap: blood, step: 20 });
  // Crimson along the shoulders of the bow, a chin plate and the chines
  // under each field.
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [28, 98],
      [104, 196],
    ])
      plate(b, hull, magazine, from, to, flat(2, starboard), crimson, { lift: 0.5, cap: blood, step: 12 });
    for (const s of fields)
      plate(b, hull, magazine, s + 4, s + field - 4, flat(0, starboard), crimson, { lift: 0.5, cap: blood, step: 40 });
  }
  plate(b, hull, magazine, 26, 120, under, crimson, { lift: 0.45, cap: blood, step: 12 });
  // Two joints across the foredeck.
  for (const s of [98.6, 166]) plate(b, hull, magazine, s, s + 2.4, [15, 32], gun, { lift: 0.3 });

  // The sensor head: a dark array in the stem, a fire-control panel on each
  // cheek and a faceted radar housing on the deck behind.
  slab(b, 1.4, 4, 0, 60, -17, 21, gun, { round: 3, bevel: 0.5 });
  slab(b, 0.7, 3, 0, 50, -12, 16, soot, { round: 2, bevel: 0.4 });
  for (const y of [-14, 0, 14]) slab(b, 0, 2, y, 1.6, -10, 14, gun, { round: 0.4, bevel: 0.3 });
  for (const starboard of [false, true]) {
    panel(b, 34, 88, flat(1, starboard), [0.2, 0.92], gun, 0.7);
    panel(b, 38, 84, flat(1, starboard), [0.29, 0.83], glass, 1.4, soot);
  }
  pillar(
    b,
    [
      { z: 39, s0: 38, s1: 88, y: 0, w: 44 },
      { z: 50, s0: 42, s1: 86, y: 0, w: 38 },
    ],
    gun,
    { cap: soot },
  );
  const facet = (z: number, long: number, wide: number): Vec3[] =>
    Array.from({ length: 8 }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return [at(64) + long * U * Math.cos(a), wide * U * Math.sin(a), z * U];
    });
  b.loft([facet(50, 18.5, 16), facet(57, 20, 17.5)], ash, gun);
  b.loft([facet(57, 20, 17.5), facet(64.5, 13.5, 11.5)], pale, ash);
  b.loft([facet(64.5, 13.5, 11.5), facet(68, 6, 5)], ash, gun);
  windows(b, hull, 100, 192, 6, 12, { size: 1.4, skip: 4 });

  // The bow gun on its stepped platform, and the two on the deck corners.
  pillar(
    b,
    [
      { z: 52, s0: 102, s1: 160, y: 0, w: 54 },
      { z: 64.5, s0: 112, s1: 158, y: 0, w: 44 },
    ],
    ash,
    { cap: ash },
  );
  turret(b, 134, 0, 64.5, 18);
  for (const side of sides) {
    slab(b, 204, 245, side * corner[1], 40, deck - 0.6, corner[2], ash, { round: 1.4, bevel: 1.2 });
    turret(b, corner[0], side * corner[1], corner[2], corner[3]);
  }

  // The launch deck. Each tray has a crimson frame, a dark floor and a grid
  // of bulkheads, with a square lid over every cell.
  fields.forEach((s0, f) => {
    const mid = s0 + field / 2,
      low = deck - well,
      high = deck - 5.5;
    b.box(at(mid), 0, (low + 0.6) * U, (field - 1) * U, (2 * tray - 1) * U, 1.2 * U, pit);
    for (let i = 0; i <= 6; i++) {
      const thick = i % 6 ? 2.6 : margin + 1.3,
        s = i === 0 ? s0 + thick / 2 : i === 6 ? s0 + field - thick / 2 : s0 + margin + i * pitch;
      b.box(at(s), 0, ((low + high) / 2) * U, thick * U, 2 * tray * U, (high - low) * U, soot);
    }
    for (let j = 0; j <= 4; j++) {
      const thick = j % 4 ? 2.6 : margin + 1.3,
        y = j === 0 ? -tray + thick / 2 : j === 4 ? tray - thick / 2 : (j - 2) * pitch;
      b.box(at(mid), y * U, ((low + high) / 2) * U, field * U, thick * U, (high - low) * U, soot);
    }
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        const s = s0 + margin + (i + 0.5) * pitch,
          y = (j - 1.5) * pitch,
          column = j < 2 ? 1 - j : j - 2;
        if (!open[f].some(([row, c]) => row === i && c === column)) {
          slab(b, s - 10.1, s + 10.1, y, 20.2, high - 0.4, high + 1.9, ash, { round: 1, bevel: 0.8 });
          continue;
        }
        // An open cell: the lid stands on its after edge over a crimson nose.
        slab(b, s + pitch / 2 - 1.2, s + pitch / 2 + 1.2, y, 20.2, high - 0.2, high + 20, ash, {
          round: 0.8,
          bevel: 0.6,
        });
        b.lathe(at(s), y * U, (low + 1.2) * U, scaled(nose), crimson, 0, 'z', 12);
      }
    for (const side of sides)
      slab(b, s0 - 5, s0 + field + 5, side * (tray + 2.3), 5.4, deck - 0.6, deck + 1.6, crimson, {
        round: 0.6,
        bevel: 0.6,
        cap: blood,
      });
    for (const s of [s0 - 5, s0 + field - 0.4])
      slab(b, s, s + 5.4, 0, 2 * tray - 0.8, deck - 0.6, deck + 1.6, crimson, { round: 0.6, bevel: 0.6 });
  });
  slab(b, 407.2, 408.8, 0, 112, deck - 0.5, deck + 0.9, gun, { round: 0.3, bevel: 0.3 });
  // Crane rails down both side decks.
  for (const side of sides)
    slab(b, 249, 760, side * 60.6, 2.4, deck - 0.5, deck + 1.1, gun, { round: 0.4, bevel: 0.5 });

  // Six box launchers along each shoulder, tilted outboard, each under three
  // crimson lids and behind a crimson strip on the deck edge.
  for (const side of sides)
    for (let i = 0; i < 6; i++) {
      const s = 266 + i * 82;
      crate(b, side, s - 3, s + 65, [-21.5, 12], [-2, 2.6], gun, 1);
      crate(b, side, s, s + 62, [-19, 9], [-1, 14], lead, 1.6, gun);
      for (let j = 0; j < 3; j++)
        crate(b, side, s + 2.6 + j * 19.4, s + 20.6 + j * 19.4, [-17, 7], [13, 15.2], crimson, 0.7, blood);
      slab(b, s, s + 62, side * 70.4, 7, deck - 0.6, deck + 1.3, crimson, { round: 0.5, bevel: 0.6 });
    }

  // The reload crane: a low gantry on the rails between the second and third
  // fields, with its trolley and hook over the centreline.
  for (const side of sides)
    pillar(
      b,
      [
        { z: deck, s0: 571, s1: 597, y: side * 60.6, w: 9 },
        { z: deck + 6, s0: 575, s1: 593, y: side * 60.6, w: 7 },
        { z: deck + 19, s0: 579, s1: 589, y: side * 60.6, w: 5.6 },
      ],
      ash,
      { cap: gun },
    );
  slab(b, 577, 591, 0, 138, deck + 18, deck + 25, ash, { round: 1.4, bevel: 1 });
  slab(b, 575.5, 592.5, 0, 18, deck + 16.5, deck + 27, gun, { round: 1.2, bevel: 1 });
  slab(b, 582.8, 585.2, 0, 2.4, deck + 6, deck + 17, soot, { round: 0.5, bevel: 0.4 });
  slab(b, 580, 588, 0, 8, deck + 2.5, deck + 6.5, crimson, { round: 0.8, bevel: 0.8 });
  slab(b, 581, 587, 0, 6, deck + 26.6, deck + 28, flame, { round: 0.5, bevel: 0.4, glow: 1.5 });

  // The flanks: an ash belt under the shoulder, a crimson stripe low down,
  // frames between the launchers and two rows of windows.
  for (const side of sides) {
    slab(b, 250, 800, side * (beam + 0.3), 1.6, 25, 31, ash, { round: 0.5, bevel: 0.6 });
    for (const [from, to] of [
      [250, 590],
      [666, 800],
    ])
      slab(b, from, to, side * (beam + 0.35), 1.7, -60, -48, crimson, { round: 0.5, bevel: 0.7 });
    for (let i = 0; i <= 6; i++)
      slab(b, 254.5 + i * 82, 258.5 + i * 82, side * (beam + 0.4), 2, -46, 23, gun, { round: 0.5, bevel: 0.6 });
    // A boat bay on each side under the fourth launcher, lit inside.
    for (const [z0, z1] of [
      [-16, -12],
      [-52, -48],
    ])
      slab(b, 598, 658, side * (beam + 0.6), 3.2, z0, z1, crimson, { round: 0.8, bevel: 0.8 });
    for (const s of [598, 654])
      slab(b, s, s + 4, side * (beam + 0.6), 3.2, -49, -15, crimson, { round: 0.8, bevel: 0.8 });
    slab(b, 601, 655, side * (beam + 0.2), 1.2, -49, -15, pit, { round: 0.4, bevel: 0.5 });
    for (let i = 0; i < 4; i++)
      slab(b, 606 + i * 12, 613 + i * 12, side * (beam + 0.6), 1.2, -44, -39.5, i === 2 ? flame : lamp, {
        round: 0.4,
        bevel: 0.4,
        glow: 1.6,
      });
    slab(b, 605, 651, side * (beam + 0.6), 1.2, -21, -19.6, flame, { round: 0.3, bevel: 0.3, glow: 1.4 });
  }
  windows(b, hull, 262, 800, 12, 66, { size: 1.5, skip: 6 });
  windows(b, hull, 262, 590, -30, 40, { size: 1.5, skip: 5 });

  // The bridge: a small armored house right aft, with one window band under
  // a cornice and a mast on the roof.
  pillar(
    b,
    [
      { z: deck - 0.5, s0: 764, s1: 838, y: 0, w: 64 },
      { z: deck + 13, s0: 768, s1: 836, y: 0, w: 58 },
    ],
    lead,
    { cap: gun },
  );
  slab(b, 771, 834, 0, 54, deck + 12.5, deck + 21, soot, { round: 2, bevel: 1.5 });
  slab(b, 766, 837, 0, 60, deck + 20.5, deck + 25.5, ash, { round: 1.4, bevel: 2 });
  for (const y of [-18, -6, 6, 18])
    slab(b, 770.2, 772, y, 9, deck + 14.5, deck + 19, lamp, { round: 0.8, bevel: 0.4, glow: 1.6 });
  for (const side of sides) {
    for (let i = 0; i < 5; i++)
      slab(b, 777 + i * 11, 785 + i * 11, side * 27.2, 1.2, deck + 14.5, deck + 19, i === 3 ? flame : lamp, {
        round: 0.4,
        bevel: 0.5,
        glow: 1.6,
      });
    slab(b, 776, 828, side * 31.4, 2.4, deck + 2, deck + 10, crimson, { round: 0.6, bevel: 0.8 });
    // A fire-control dome on a pedestal either side of the bridge.
    b.lathe(at(800), side * 58 * U, (deck - 0.4) * U, scaled(post), gun);
    b.lathe(at(800), side * 58 * U, (deck - 0.4) * U, scaled(dome), pale);
  }
  slab(b, 802, 826, 0, 26, deck + 25, deck + 26.6, crimson, { round: 0.7, bevel: 0.7 });
  slab(b, 780, 784, 0, 4, deck + 25, deck + 40, gun, { round: 0.8, bevel: 0.6 });
  slab(b, 781, 783, 0, 22, deck + 34, deck + 35.6, gun, { round: 0.5, bevel: 0.4 });
  slab(b, 780.8, 783.2, 0, 2.4, deck + 40, deck + 41.4, ember, { round: 0.5, bevel: 0.4, glow: 1.8 });

  // The exhaust trunk on the quarterdeck, with louvres across its top.
  pillar(
    b,
    [
      { z: 63, s0: 850, s1: 903, y: 0, w: 104 },
      { z: deck + 5, s0: 855, s1: 899, y: 0, w: 92 },
    ],
    gun,
    { cap: soot },
  );
  for (let i = 0; i < 5; i++)
    slab(b, 859 + i * 8, 863.6 + i * 8, 0, 76, deck + 4.4, deck + 6.2, ash, { round: 0.6, bevel: 0.6 });

  // The drive block overhangs the transom, with three square nozzles in a row.
  sweep(b, drive, brick, lead, { step: 12, cap: soot });
  for (const range of [
    [11, 12],
    [19, 20],
  ] as [number, number][])
    plate(b, drive, brick, 912, 984, range, crimson, { lift: 0.5, cap: blood });
  plate(b, drive, brick, 916, 980, [15, 16], ash, { lift: 0.4, cap: gun });
  plate(b, drive, brick, 916, 980, [31, 0], crimson, { lift: 0.45, cap: blood });
  for (let i = 0; i < 4; i++) slab(b, 924 + i * 12, 931 + i * 12, 0, 60, 46.4, 48.4, soot, { round: 0.6, bevel: 0.7 });
  for (const y of [-57, 0, 57]) nozzle(b, 1000, y, 4, 54, 54, 14, ash);
  for (const side of sides) {
    slab(b, 914, 960, side * 92.3, 1.6, -20, -8, crimson, { round: 0.5, bevel: 0.6 });
    lights(b, 914, 960, side * 92, 16, 8, 1.4, flame, 4);
  }
  // The transom above the block: a crimson band with a lamp row.
  slab(b, 903.6, 906.4, 0, 120, 51, 60, crimson, { round: 1, bevel: 0.5 });
  for (const side of sides)
    for (let i = 0; i < 4; i++)
      slab(b, 904.4, 907.2, side * (9 + i * 13), 6, 54.4, 56.6, i === 2 ? lamp : flame, {
        round: 0.4,
        bevel: 0.3,
        glow: 1.5,
      });

  // Two vents in the transom under the block.
  for (const side of sides) {
    slab(b, 903.4, 906.2, side * 40, 50, -60, -42, gun, { round: 1.4, bevel: 0.5 });
    slab(b, 904, 907, side * 40, 42, -57, -45, pit, { round: 1, bevel: 0.4 });
  }

  // Two short fins on the drive block, canted outboard.
  for (const side of sides) {
    const rib = (s0: number, s1: number, y: number, z: number, thick: number): Rib => ({
      lead: [at(s0), side * y * U, z * U],
      trail: [at(s1), side * y * U, z * U],
      thick: thick * U,
    });
    blade(
      b,
      [rib(908, 984, 62, 42, 9), rib(930, 986, 73, 66, 6.4), rib(950, 987, 83, 88, 4)],
      [0, side * 0.91, -0.41],
      lead,
      crimson,
    );
    slab(b, 958, 980, side * 83.3, 2.2, 87.6, 89.2, ember, { round: 0.5, bevel: 0.5, glow: 1.7 });
  }

  // Under the keel: the gun on its pad, a spine with a lamp row down each
  // side, and two crimson reload hatches under each field.
  slab(b, 268, 312, 0, 46, keel - 3.4, keel + 0.6, gun, { round: 1.4, bevel: 1.4 });
  turret(b, 290, 0, keel - 3.4, 18, { normal: [0, -1] });
  slab(b, 330, 836, 0, 34, keel - 7, keel + 1, gun, { round: 2, bevel: 3 });
  for (const side of sides) {
    lights(b, 344, 824, side * 17, keel - 3.4, 48, 1.3, flame, 6);
    for (const s of fields) {
      slab(b, s + 14, s + field - 14, side * 52, 40, keel - 1.6, keel + 0.4, gun, { round: 0.9, bevel: 0.9 });
      for (let i = 0; i < 2; i++)
        slab(b, s + 20 + i * 58, s + 70 + i * 58, side * 52, 30, keel - 2.6, keel - 0.6, crimson, {
          round: 0.9,
          bevel: 0.9,
        });
    }
  }

  return b.geometry();
}
