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
  lamp,
  glass,
  fillet,
  ring,
  sweep,
  plate,
  slab,
  pillar,
  blade,
  ease,
  type P2,
} from './kit';

// The Jung comm drone, our own design: an uncrewed courier that is all drive
// and tankage. A sensor spike and an antenna cluster lead an armored data
// core, four field coils and a ring of four swept field vanes round a single
// drive. Everything is in thousandths of the length, measured from the tip of
// the spike.

// The drone is unarmed.
export const droneMuzzles: Vec3[] = [];

const quarter = Math.PI / 2;
// Spoke angles are measured from the port beam toward the crown. The vanes
// and spars stand on the diagonals, the thrusters and conduits between them.
const diagonals = [0.5, 1.5, 2.5, 3.5].map((i) => i * quarter);
const cardinals = [0, 1, 2, 3].map((i) => i * quarter);

// A round outline, counted from the keel up the port side.
const round = (r: number, n = 32): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / n;
    return [r * Math.sin(a), -r * Math.cos(a)];
  });
// The same outline drawn out toward a square as the power rises from 2.
const squared = (r: number, power: number): P2[] =>
  round(1).map(([y, z]) => {
    const k = r / (Math.abs(y) ** power + Math.abs(z) ** power) ** (1 / power);
    return [y * k, z * k];
  });
// An octagon with a flat on the crown, f from the keel line to each flat.
const octagon = (f: number, radius = 5): P2[] => fillet(round(f / Math.cos(Math.PI / 8), 8), radius, 3);
// Ring points of one flat of the octagon, counted from the lower port flat
// round to the keel: 1 is the port side and 3 the crown.
const flat = (n: number): [number, number] => [n * 4 + 3, ((n + 1) * 4) % 32];

const pt = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
// A point r out from the keel line along a spoke, and an outline drawn t
// across and r out on one.
const radial = (a: number, s: number, r: number): Vec3 => pt(s, r * Math.cos(a), r * Math.sin(a));
const spoke =
  (a: number) =>
  ([t, r]: number[]): P2 => [r * Math.cos(a) - t * Math.sin(a), r * Math.sin(a) + t * Math.cos(a)];

type Finish = { cap?: number; glow?: number; y?: number; z?: number; n?: number };
// A body of revolution about the keel line, or about a line parallel to it.
// Each row of the profile is a station and a radius.
function turn(b: HullBuilder, profile: number[][], paint: number, o: Finish = {}) {
  b.skin(
    profile.map(([s, r]) => ring(s, round(r, o.n), o.y, o.z)),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

// An open sleeve through closed outlines, with no end faces.
function tube(b: HullBuilder, rings: Vec3[][], paint: number, glow = 0) {
  b.patch(
    rings.map((r) => [...r, r[0]]),
    paint,
    glow,
  );
}

// A bar lying along the hull on a spoke, from radius r0 out to r1, w wide.
function bar(
  b: HullBuilder,
  a: number,
  s0: number,
  s1: number,
  r0: number,
  r1: number,
  w: number,
  paint: number,
  o: Finish & { round?: number; bevel?: number } = {},
) {
  const e = Math.min(o.bevel ?? 0.8, (s1 - s0) * 0.3);
  const box = (inset: number) =>
    fillet(
      [
        [-w / 2 + inset, r0],
        [w / 2 - inset, r0],
        [w / 2 - inset, r1 - inset],
        [-w / 2 + inset, r1 - inset],
      ],
      o.round ?? 0.7,
      1,
    ).map(spoke(a));
  b.skin(
    [ring(s0, box(e)), ring(s0 + e, box(0)), ring(s1 - e, box(0)), ring(s1, box(e))],
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

// A circle of n points square to a direction, in model units. An even n
// keeps port and starboard fittings the same.
function disc(centre: Vec3, normal: Vec3, r: number, n: number, lift = 0): Vec3[] {
  const m = Math.hypot(...normal),
    w = normal.map((v) => v / m),
    k = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
  const cross = (p: number[], q: number[]) => [
    p[1] * q[2] - p[2] * q[1],
    p[2] * q[0] - p[0] * q[2],
    p[0] * q[1] - p[1] * q[0],
  ];
  const c = cross(w, k),
    d = Math.hypot(...c),
    u = c.map((v) => v / d),
    v = cross(w, u);
  return Array.from({ length: n }, (_, i) => {
    const t = (i * Math.PI * 2) / n;
    return centre.map((p, j) => p + w[j] * lift + r * (u[j] * Math.cos(t) + v[j] * Math.sin(t))) as Vec3;
  });
}

// A straight rod between two points in model units.
function rod(b: HullBuilder, from: Vec3, to: Vec3, r0: number, r1: number, paint: number, n = 6, glow = 0) {
  const axis = to.map((v, i) => v - from[i]) as Vec3;
  b.skin([disc(from, axis, r0, n), disc(to, axis, r1, n)], paint, paint, glow);
}

// A dark lens in a raised rim, looking out along its normal.
function lens(b: HullBuilder, centre: Vec3, normal: Vec3, r: number) {
  const level = (radius: number, lift: number) => disc(centre, normal, radius, 8, lift);
  b.skin([level(r * 1.32, -0.3), level(r * 1.24, 0.36), level(r, 0.4), level(r * 0.94, 0.1)], gun, pit);
  b.skin([level(r * 0.94, 0.14), level(r * 0.45, 0.3)], glass);
}

// A square nozzle in the fleet pattern, facing aft at station s. The drive
// has a stepped throat and a lit plasma bed. A thruster is plain and dull.
function drive(b: HullBuilder, s: number, y: number, z: number, w: number, h: number, depth: number, main: boolean) {
  const t = Math.min(w, h) * 0.16;
  const loop = (station: number, inset: number, corner: number) =>
    ring(
      station,
      fillet(
        [
          [-w / 2 + inset, -h / 2 + inset],
          [w / 2 - inset, -h / 2 + inset],
          [w / 2 - inset, h / 2 - inset],
          [-w / 2 + inset, h / 2 - inset],
        ],
        corner,
        main ? 4 : 2,
      ),
      y,
      z,
    );
  const step = s - depth * 0.2,
    bed = s - depth * 0.62;
  tube(b, [loop(s - depth, t * 0.5, t), loop(s - depth * 0.25, 0, t), loop(s, t * 0.2, t)], ash);
  if (!main) {
    tube(b, [loop(s, t * 0.2, t), loop(s, t * 0.9, t * 0.7), loop(bed, t * 1.6, t * 0.5)], gun);
    b.skin([loop(bed, t * 1.6, t * 0.5), loop(bed + 0.2, t * 1.8, t * 0.5)], blood, blood, 0.9);
    return;
  }
  // Lip, upper throat, ledge and lower throat.
  tube(b, [loop(s, t * 0.2, t), loop(s, t * 0.85, t * 0.7)], pale);
  tube(b, [loop(s, t * 0.85, t * 0.7), loop(step, t, t * 0.6)], gun);
  tube(b, [loop(step, t, t * 0.6), loop(step, t * 1.4, t * 0.55)], ash);
  tube(b, [loop(step, t * 1.4, t * 0.55), loop(bed, t * 1.75, t * 0.5)], soot);
  // The plasma bed glows from a hot core out to a dull rim.
  b.skin([loop(bed, t * 1.75, t * 0.5), loop(bed + 0.2, t * 1.95, t * 0.5)], ember, ember, 1.5);
  b.skin([loop(bed + 0.3, t * 2.3, t * 0.4), loop(bed + 0.5, t * 2.5, t * 0.4)], lamp, lamp, 2.4);
  // Flow vanes across the lower throat.
  for (const v of [-0.13, 0.13])
    slab(b, bed + 1, step, y, w - t * 2.6, z + v * h - t * 0.1, z + v * h + t * 0.1, gun, { round: 0.3 });
}

// Station and radius of the nose cone, from the neck behind the sensor head
// to the shoulder of the data core.
const nose = [
  [106, 10.5],
  [122, 11.5],
  [130, 14],
  [150, 26],
  [172, 35],
  [196, 40.5],
  [204, 41],
];
// Station and half width across the flats of the data core.
const core = [
  [199, 40],
  [206, 47],
  [320, 47],
  [327, 41],
];
const armor = ([, f]: number[]) => octagon(f);
// Station, half width and squareness of the drive section: round behind the
// last coil, square at the nozzle.
const aft = [
  [664, 39, 2],
  [684, 43.5, 2],
  [704, 44, 2.2],
  [770, 42.5, 3.2],
  [860, 38, 5.5],
  [930, 34, 8],
  [948, 32.5, 8],
];
const hull = ([, r, power]: number[]) => squared(r, power);

// One field coil about its middle: flange, ring, groove, ring, flange.
const coil = [
  [-14, 38],
  [-14, 49.5],
  [-10.4, 49.5],
  [-10.4, 54],
  [-9.4, 55],
  [-4.6, 55],
  [-3.6, 54.4],
  [-2.8, 51.6],
  [2.8, 51.6],
  [3.6, 54.4],
  [4.6, 55],
  [9.4, 55],
  [10.4, 54],
  [10.4, 49.5],
  [14, 49.5],
  [14, 38],
];
const coils = [350, 450, 550, 650];
// The shoulder of a tank, from its end face.
const shoulder = [
  [0, 38],
  [0, 42.2],
  [1.3, 44.3],
  [4.2, 45],
];
const tanks = [367, 467, 567];

// A field vane from root to tip: radius, leading and trailing stations, and
// thickness in model units.
const vane = [
  [36, 700, 872, 3.6],
  [60, 754, 892, 3],
  [90, 814, 917, 2.3],
  [120, 866, 941, 1.6],
  [142, 900, 958, 1.15],
  [148.4, 914, 956, 0.7],
];
// The kit's blade section: thickness along the chord as a share of the rib's.
const section = [
  [0, 0],
  [0.06, 0.55],
  [0.2, 0.92],
  [0.42, 1],
  [0.7, 0.72],
  [0.9, 0.34],
  [1, 0],
];
// A row read between the rows of a table, by its first column.
const between = (rows: number[][], x: number) => {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < x) i++;
  const a = rows[i - 1],
    c = rows[i],
    t = (x - a[0]) / (c[0] - a[0]);
  return a.map((v, k) => v + (c[k] - v) * t);
};
// A raised panel on both faces of the vane on spoke a, between two radii and
// two shares of the chord. Its border falls back to the vane.
function inlay(b: HullBuilder, a: number, r0: number, r1: number, c0: number, c1: number, paint: number, lift = 0.3) {
  const ribs = vane.map(([r]) => r).filter((r) => r > r0 && r < r1);
  const spans = [[r0 - 1.6, 0], [r0, 1], ...ribs.map((r) => [r, 1]), [r1, 1], [r1 + 1.6, 0]];
  const chords = [
    [c0 - 0.02, 0],
    [c0, 1],
    [(c0 + c1) / 2, 1],
    [c1, 1],
    [c1 + 0.02, 0],
  ];
  for (const side of sides)
    b.patch(
      spans.map(([r, up]) => {
        const [, s0, s1, thick] = between(vane, r);
        return chords.map(([c, on]): Vec3 => {
          const out = side * (between(section, c)[1] * thick * 0.5 + lift * up * on),
            [x, y, z] = radial(a, s0 + (s1 - s0) * c, r);
          return [x, y - Math.sin(a) * out, z + Math.cos(a) * out];
        });
      }),
      paint,
    );
}
// The hoop that joins the vanes at mid span: a lens in section.
const hoop = [
  [866, 98],
  [869.2, 99.04],
  [874, 99.3],
  [880.4, 98.78],
  [884, 98],
  [880.4, 97.22],
  [874, 96.7],
  [869.2, 96.96],
];

export function droneGeometry() {
  const b = new HullBuilder();

  // The sensor spike, with a collar halfway along it.
  turn(
    b,
    [
      [0, 0.5],
      [3, 1],
      [30, 1.8],
      [31.5, 3],
      [37, 3],
      [38.5, 2.2],
      [52, 3.4],
      [58, 5.5],
    ],
    ash,
    { n: 10, cap: pale },
  );

  // The faceted sensor head: eight flats in three bands.
  const facets = [
    [56, 7, gun],
    [74, 19, lead],
    [100, 21, gun],
    [114, 12.5],
  ];
  for (let i = 1; i < facets.length; i++)
    b.loft(
      facets.slice(i - 1, i + 1).map(([s, f]) => ring(s, round(f / Math.cos(Math.PI / 8), 8))),
      facets[i - 1][2],
      soot,
    );
  // A dark lens on each forward facet, larger on the four that face square.
  const slope = Math.hypot(18, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i * quarter) / 2;
    lens(
      b,
      radial(a, 65, 13),
      [12 / slope, (18 / slope) * Math.cos(a), (18 / slope) * Math.sin(a)],
      (i % 2 ? 2.4 : 3.6) * U,
    );
  }

  // The neck with its two collars, and the nose cone with a band round it.
  sweep(b, nose, ([, r]) => round(r), lead, { step: 11, cap: gun });
  for (const s of [116.5, 122])
    turn(
      b,
      [
        [s - 1.7, 10],
        [s - 1.2, 13.4],
        [s + 1.2, 13.4],
        [s + 1.7, 10],
      ],
      gun,
      { n: 16 },
    );
  turn(
    b,
    [
      [183, -1],
      [183.8, 0.9],
      [187.2, 0.9],
      [188, -1],
    ].map(([s, lift]) => [s, ease(nose, s)[1] + lift]),
    gun,
  );

  // The dish on its mast above the nose cone, looking ahead.
  const dish = 51;
  pillar(
    b,
    [
      { z: 22, s0: 151, s1: 174, y: 0, w: 5 },
      { z: 41, s0: 152.5, s1: 164, y: 0, w: 3.6 },
      { z: 49.5, s0: 153, s1: 161, y: 0, w: 3.2 },
    ],
    gun,
  );
  turn(
    b,
    [
      [150, 2],
      [150.6, 3.4],
      [160.4, 3.4],
      [161, 2],
    ],
    ash,
    { z: dish, n: 12 },
  );
  const bowl = (profile: number[][]) => profile.map(([r, d]) => [r * U, d * U]);
  b.lathe(
    at(152),
    0,
    dish * U,
    bowl([
      [2.4, 0],
      [5, 2.4],
      [9.6, 7],
      [11.9, 10.8],
      [12.3, 11.8],
      [11.8, 11.7],
    ]),
    gun,
    0,
    'x',
    24,
  );
  b.lathe(
    at(140.3),
    0,
    dish * U,
    bowl([
      [11.8, 0],
      [8.6, -3.6],
      [4.2, -7.2],
      [0.8, -8.2],
    ]),
    pale,
    0,
    'x',
    24,
  );
  // The feed on its three struts.
  rod(b, pt(149, 0, dish), pt(134, 0, dish), 0.6 * U, 0.6 * U, ash);
  rod(b, pt(136, 0, dish), pt(132.4, 0, dish), 1.6 * U, 1.3 * U, gun, 8);
  for (const a of [1, 7 / 3, 11 / 3].map((i) => i * quarter))
    rod(
      b,
      pt(140.8, 11.3 * Math.cos(a), dish + 11.3 * Math.sin(a)),
      pt(134.6, Math.cos(a), dish + Math.sin(a)),
      0.35 * U,
      0.35 * U,
      ash,
      4,
    );

  // Two whip aerials swept back from the flanks of the nose cone, two stub
  // aerials on its shoulders and a blade aerial under it.
  for (const side of sides) {
    const whip = (t: number) => pt(150 + 118 * t, side * (19.7 + 54.3 * t), -13.8 - 36.2 * t);
    rod(b, whip(-0.02), whip(0.09), 2.1 * U, 1.4 * U, gun, 8);
    rod(b, whip(0.05), whip(1), 1.1 * U, 0.4 * U, pale);
    const a = quarter + side * quarter * 0.5;
    rod(b, radial(a, 167.4, 30), radial(a, 169.8, 37), 1.8 * U, 1.3 * U, gun, 8);
    rod(b, radial(a, 169, 35), radial(a, 176, 49), 0.8 * U, 0.4 * U, ash);
  }
  pillar(
    b,
    [
      { z: -27, s0: 158, s1: 181, y: 0, w: 2.6 },
      { z: -47, s0: 171, s1: 181, y: 0, w: 1.4 },
    ],
    gun,
  );

  // The data core: two rows of armor on every flat with a steel band between
  // them, and the access hatch on the crown.
  sweep(b, core, armor, lead, { step: 60, cap: gun });
  sweep(
    b,
    [
      [260.2, 47.2],
      [261.4, 48.8],
      [264.6, 48.8],
      [265.8, 47.2],
    ],
    armor,
    gun,
    { step: 60 },
  );
  for (let n = 0; n < 8; n++)
    for (const [from, to] of n === 3
      ? [
          [212, 240],
          [294, 314],
        ]
      : [
          [212, 258],
          [268, 314],
        ])
      plate(b, core, armor, from, to, flat(n), crimson, { lift: 0.5, cap: blood, step: 60 });
  slab(b, 244, 290, 0, 24, 46.4, 49.4, gun, { round: 2, bevel: 1.5 });
  slab(b, 248, 286, 0, 17, 48, 50.6, ash, { round: 1.6, bevel: 1 });
  slab(b, 263, 271, 0, 9, 50.2, 51.4, soot, { round: 0.4, bevel: 0.4 });
  for (const side of sides) slab(b, 246.6, 250.4, side * 5.4, 3, 49, 51.2, soot, { round: 0.4, bevel: 0.4 });

  // The spine under the coils and tanks.
  turn(
    b,
    [
      [204, 38],
      [205, 40],
      [689, 40],
      [690, 38],
    ],
    gun,
  );

  // Four field coils. The groove round each one glows, and a clamp ties each
  // coil to every spar.
  for (const c of coils) {
    turn(
      b,
      coil.map(([d, r]) => [c + d, r]),
      gun,
      { cap: soot },
    );
    turn(
      b,
      [
        [c - 3.2, 52.6],
        [c + 3.2, 52.6],
      ],
      ember,
      { glow: 1.5 },
    );
    for (const a of diagonals) bar(b, a, c - 9.6, c + 9.6, 52, 57.2, 8, ash, { bevel: 1.2, round: 1 });
  }

  // Tank sections between the coils. The middle one carries the crimson band.
  for (const s0 of tanks) {
    const s1 = s0 + 66;
    turn(b, [...shoulder.map(([d, r]) => [s0 + d, r]), ...shoulder.map(([d, r]) => [s1 - d, r]).reverse()], lead, {
      cap: gun,
    });
    for (const s of s0 === tanks[1] ? [] : [s0 + 18, s0 + 48])
      turn(
        b,
        [
          [s - 2, 44.4],
          [s - 1.4, 46.1],
          [s + 1.4, 46.1],
          [s + 2, 44.4],
        ],
        ash,
        { n: 24 },
      );
  }
  turn(
    b,
    [
      [489, 44.4],
      [490, 46.2],
      [510, 46.2],
      [511, 44.4],
    ],
    crimson,
    { cap: blood },
  );

  // Four spars from the data core to the vane roots, and a conduit between
  // each pair.
  for (const a of diagonals) bar(b, a, 316, 730, 43, 50.2, 5, ash, { bevel: 3, round: 0.8 });
  for (const a of cardinals) rod(b, radial(a, 318, 46.6), radial(a, 660, 46.6), 2 * U, 2 * U, soot, 8);

  // The drive section: a collar behind the last coil, and a ribbed radiator
  // on each flat.
  sweep(b, aft, hull, lead, { step: 16, cap: soot });
  turn(
    b,
    [
      [689, 43],
      [690, 45.6],
      [696, 45.6],
      [697, 43],
    ],
    gun,
  );
  for (const first of [5, 13, 21, 29]) {
    const flats: [number, number] = [first, (first + 5) % 32];
    plate(b, aft, hull, 726, 884, flats, soot, { lift: 0.4, cap: gun, step: 30 });
    for (let s = 742; s < 880; s += 31) plate(b, aft, hull, s, s + 4, flats, gun, { lift: 0.8, step: 30 });
  }

  // The vane ring: four swept field vanes, each with a crimson leading edge,
  // an emitter strip on both faces and a lamp in the tip pod. A fairing
  // carries each spar into its vane, and a hoop joins the vanes at mid span.
  for (const a of diagonals) {
    blade(
      b,
      vane.map(([r, s0, s1, thick]) => ({ lead: radial(a, s0, r), trail: radial(a, s1, r), thick })),
      [0, -Math.sin(a), Math.cos(a)],
      lead,
      crimson,
      0.13,
    );
    inlay(b, a, 58, 132, 0.46, 0.74, soot);
    bar(b, a, 722, 884, 42, 50.8, 11, lead, { bevel: 4.5, round: 2.4, cap: gun });
    const tip = { y: 148.2 * Math.cos(a), z: 148.2 * Math.sin(a), n: 8 };
    turn(
      b,
      [
        [905, 0.5],
        [909, 1.8],
        [950, 1.8],
        [952, 1.2],
      ],
      gun,
      tip,
    );
    turn(
      b,
      [
        [951.5, 1.3],
        [961, 1.3],
        [963, 0.6],
      ],
      ember,
      { ...tip, glow: 1.6 },
    );
    b.skin(
      Array.from({ length: 13 }, (_, j) => hoop.map(([s, r]) => radial(a + (j * quarter) / 12, s, r))),
      gun,
    );
  }

  // The drive, and four attitude thrusters round it in pods.
  drive(b, 1000, 0, 0, 66, 66, 56, true);
  for (const [i, a] of cardinals.entries()) {
    b.skin(
      [
        [904, 31, 8],
        [916, 41.5, 12.6],
        [930, 44.5, 14],
        [978, 44.5, 14],
        [981, 43.3, 12.6],
      ].map(([s, top, w]) =>
        ring(
          s,
          fillet(
            [
              [-w / 2, 28],
              [w / 2, 28],
              [w / 2, top],
              [-w / 2, top],
            ],
            2.2,
            2,
          ).map(spoke(a)),
        ),
      ),
      lead,
      gun,
    );
    const upright = i % 2 === 1;
    drive(b, 991, 38.6 * Math.cos(a), 38.6 * Math.sin(a), upright ? 10 : 8.4, upright ? 8.4 : 10, 11, false);
  }

  return b.geometry();
}
