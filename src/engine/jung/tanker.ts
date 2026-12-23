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
  face,
  sweep,
  plate,
  slab,
  pillar,
  blade,
  turret,
  muzzles,
  nozzle,
  lights,
  windows,
} from './kit';

// The Jung fleet tanker. No picture of it exists, so the shape is ours: five
// spherical reaction-mass tanks sunk to their equators in a long cradle,
// between a pump house on a blunt bow and the antimatter flasks, crew block
// and drives at the stern. Everything is in thousandths of the length,
// measured from the bow face.

// Tank radius, the pitch of the row, the stations of the five centres and the
// height of their equators above the walkways.
const radius = 68,
  pitch = 144,
  tanks = [176, 320, 464, 608, 752],
  equator = 6,
  crown = equator + radius;
// The trough the tanks sit in: its inner wall and its floor.
const well = 74,
  floor = -22;

// Station, half beam, deck and bottom of the bow.
const fore = [
  [1, 50, 6, -26],
  [8, 60, 7.4, -33],
  [30, 78, 8, -54],
  [58, 88, 8, -66],
  [78, 90, 8, -68],
  [106, 90, 8, -68],
];
// A box with chamfered deck edges and a flared chine.
const box = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.62, bottom],
      [half, bottom + Math.min(20, (top - bottom) * 0.4)],
      [half, top - 8],
      [half - 8, top],
    ]),
    2.4,
    3,
  );
// The cradle keeps one section from the bow block to the stern: the same box
// with a walkway along each upper edge and the trough open between them.
const cradle = [
  [104, 90, 0, -68],
  [824, 90, 0, -68],
];
const trough = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.62, bottom],
      [half, bottom + 20],
      [half, top - 5],
      [half - 5, top],
      [well, top],
      [well - 2, floor],
    ]),
    2,
    3,
  );
// The whole outside of the cradle, from one deck edge round the keel to the
// other, and the inside of the trough from wall to wall.
const outside: [number, number] = [35, 12],
  inside: [number, number] = [19, 28];
// The machinery hull under the flask deck and the crew block.
const aft = [
  [822, 90, 4, -68],
  [866, 90, 4, -68],
  [912, 87, 4, -60],
  [958, 80, 4, -46],
];
// Station, half beam and roof of the pump house, the crew block and the
// bridge house.
const pump = [
  [38, 32, 30],
  [44, 36, 32],
  [96, 36, 32],
  [100, 34, 31],
];
const crew = [
  [876, 62, 38],
  [882, 66, 40],
  [948, 66, 40],
  [954, 62, 38],
];
const bridge = [
  [884, 36, 56],
  [888, 38, 57],
  [916, 38, 57],
  [920, 36, 56],
];
// An upright house with chamfered roof edges, standing on a sill.
const house =
  (sill: number, edge: number) =>
  ([, half, top]: number[]) =>
    fillet(
      mirror([
        [half, sill],
        [half, top - edge],
        [half - edge, top],
      ]),
      1.6,
      3,
    );

// The bow turret on the pump house roof: station, roof height and size. Its
// two muzzles bear on the bow, in model units.
const bowGun = [64, 32, 14];
export const tankerMuzzles: Vec3[] = muzzles(bowGun[0], 0, bowGun[1], bowGun[2]);

const point = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];

// A round pipe through points in thousandths. With four sides it is a square
// strut.
function pipe(b: HullBuilder, path: number[][], r: number, paint: number, n = 6, glow = 0) {
  const line = path.map(([s, y, z]) => point(s, y, z));
  const rings = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)],
      c = line[Math.min(line.length - 1, i + 1)],
      d = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1,
      t = [(c[0] - a[0]) / d, (c[1] - a[1]) / d, (c[2] - a[2]) / d];
    // Two directions square to the run.
    const across = Math.abs(t[1]) > 0.9,
      m = across ? Math.hypot(t[0], t[1]) : Math.hypot(t[0], t[2]),
      u = across ? [-t[1] / m, t[0] / m, 0] : [t[2] / m, 0, -t[0] / m],
      v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    return Array.from({ length: n }, (_, k): Vec3 => {
      const turn = ((k + 0.5) * Math.PI * 2) / n,
        cu = r * U * Math.cos(turn),
        cv = r * U * Math.sin(turn);
      return [p[0] + cu * u[0] + cv * v[0], p[1] + cu * u[1] + cv * v[1], p[2] + cu * u[2] + cv * v[2]];
    });
  });
  b.skin(rings, paint, paint, glow);
}

// A turned part about an axis through a point, in thousandths. Each entry of
// the profile is a radius and a distance along the axis.
function spin(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  axis: 'x' | 'y' | 'z',
  profile: number[][],
  paint: number,
  n = 16,
  glow = 0,
) {
  b.skin(
    profile.map(([r, d]) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i * Math.PI * 2) / n,
          u = r * Math.cos(a),
          v = r * Math.sin(a);
        return axis === 'x'
          ? point(s + d, y + u, z + v)
          : axis === 'y'
            ? point(s + u, y + d, z + v)
            : point(s + u, y + v, z + d);
      }),
    ),
    paint,
    paint,
    glow,
  );
}

// One tank: a lathed sphere with a crimson band round its equator, a
// stiffening ring, a domed valve cap and a filling pipe strapped down its
// fore and aft faces.
function tank(b: HullBuilder, s: number) {
  const x = at(s),
    z = equator * U;
  const on = (a: number, r = radius) => [r * U * Math.cos(a), r * U * Math.sin(a)];
  const arc = (from: number, to: number, n: number, r = radius) =>
    Array.from({ length: n + 1 }, (_, i) => on(from + ((to - from) * i) / n, r));
  b.lathe(x, 0, z, arc(-0.48, Math.PI / 2, 22), pale, 0, 'z', 48);
  const band = 0.095,
    proud = radius + 0.9;
  b.lathe(x, 0, z, arc(-band, band, 4, proud), crimson, 0, 'z', 48);
  for (const edge of [-band, band]) b.lathe(x, 0, z, [on(edge), on(edge, proud)], blood, 0, 'z', 48);
  b.lathe(x, 0, z, [on(0.688), on(0.7, radius + 0.7), on(0.73, radius + 0.7), on(0.742)], ash, 0, 'z', 48);
  // The valve cap: a collar, a dome and a lamp.
  spin(
    b,
    s,
    0,
    crown,
    'z',
    [
      [12, -1.6],
      [12, 2.6],
      [10.6, 3.4],
    ],
    gun,
    18,
  );
  spin(
    b,
    s,
    0,
    crown,
    'z',
    [
      [10, 3],
      [9.6, 5.4],
      [8, 7.8],
      [5, 9.6],
      [1.8, 10.4],
    ],
    ash,
    18,
  );
  spin(
    b,
    s,
    0,
    crown,
    'z',
    [
      [1.8, 10.2],
      [1.5, 11.4],
      [0.4, 11.8],
    ],
    flame,
    8,
    1.6,
  );
  for (const way of sides)
    pipe(
      b,
      Array.from({ length: 13 }, (_, i) => {
        const a = -0.22 + (1.62 * i) / 12;
        return [s + way * (radius + 1.4) * Math.cos(a), 0, equator + (radius + 1.4) * Math.sin(a)];
      }),
      1.6,
      gun,
      5,
    );
}

// A saddle frame across the trough, waisted where two tanks close in on it.
function saddle(b: HullBuilder, s: number) {
  const ys = [-75, ...Array.from({ length: 13 }, (_, i) => -36 + i * 6), 75];
  const reach = (y: number) => Math.min(13, pitch / 2 - Math.sqrt(Math.max(0, 66.7 ** 2 - y * y)) - 1.4);
  const block = (z0: number, z1: number, inset: number, paint: number) => {
    for (const side of sides)
      b.patch(
        ys.map((y) => [point(s + side * (reach(y) - inset), y, z0), point(s + side * (reach(y) - inset), y, z1)]),
        paint,
      );
    b.patch(
      ys.map((y) => [point(s - reach(y) + inset, y, z1), point(s + reach(y) - inset, y, z1)]),
      paint,
    );
  };
  block(floor - 1, -8.4, 0, gun);
  block(-8.4, -7.4, 0.9, lead);
}

// One antimatter flask: an armored bottle with an ember-lit band.
function flask(b: HullBuilder, s: number, y: number) {
  const z = 6.6;
  spin(
    b,
    s,
    y,
    z,
    'z',
    [
      [7.4, 0],
      [8.6, 1.2],
      [8.6, 16.5],
      [7.6, 18],
    ],
    gun,
    12,
  );
  spin(
    b,
    s,
    y,
    z,
    'z',
    [
      [7.6, 17.6],
      [6.8, 20],
      [4.4, 21.8],
      [0.6, 22.6],
    ],
    ash,
    12,
  );
  for (const [z0, z1] of [
    [2.4, 6.4],
    [12, 16],
  ])
    spin(
      b,
      s,
      y,
      z,
      'z',
      [
        [9.3, z0],
        [9.3, z1],
      ],
      soot,
      12,
    );
  spin(
    b,
    s,
    y,
    z,
    'z',
    [
      [8.95, 7.8],
      [8.95, 10.6],
    ],
    ember,
    12,
    1.3,
  );
}

// A fuelling boom folded back along a flank: a hazard panel on the wall, a
// hose reel, a pivot, a tapered girder with the hose down its middle and a
// probe head at the tip.
function boom(b: HullBuilder, root: number, side: number) {
  const y = 96.5,
    span = 176,
    tip = root + span,
    bays = 16;
  slab(b, root - 34, root + 12, side * 90.3, 1.4, -30, -2, pale, { round: 0.5, bevel: 0.5 });
  for (let i = 0; i < 5; i++) {
    const s = root - 32 + i * 8;
    b.skin(
      [0, 1].map((k) =>
        [
          [s, 90],
          [s + 4.4, 90],
          [s + 4.4, 91.7],
          [s, 91.7],
        ].map(([v, w]) => point(v + k * 7, side * w, -28.4 + k * 24.8)),
      ),
      crimson,
    );
  }
  // The reel turns on an axle across the wall.
  const hub = root - 15;
  for (const [y0, y1, r, paint] of [
    [-1.8, 0, 3, gun],
    [0, 1.4, 9.5, gun],
    [1.4, 8.6, 5.8, soot],
    [8.6, 10, 9.5, gun],
    [10, 11.4, 2.8, ash],
  ])
    spin(
      b,
      hub,
      0,
      -16,
      'y',
      [
        [r, side * (91.4 + y0)],
        [r, side * (91.4 + y1)],
      ],
      paint,
      20,
    );
  slab(b, root - 3.5, root + 3.5, side * 95.4, 9.6, -24, -8, gun, { round: 1.2, bevel: 1 });
  const upper = (i: number) => [root + (i * span) / bays, side * y, -11 - (2.5 * i) / bays],
    lower = (i: number) => [root + (i * span) / bays, side * y, -21 + (2.5 * i) / bays];
  pipe(b, [upper(0), upper(bays)], 1, ash, 4);
  pipe(b, [lower(0), lower(bays)], 1, ash, 4);
  for (let i = 0; i < bays; i++) pipe(b, i % 2 ? [lower(i), upper(i + 1)] : [upper(i), lower(i + 1)], 0.6, gun, 4);
  pipe(b, [upper(bays), lower(bays)], 0.8, ash, 4);
  pipe(
    b,
    [
      [hub, side * y, -10.2],
      [root - 2, side * y, -12],
      [root + 8, side * y, -16],
      [tip + 1, side * y, -16],
    ],
    1.5,
    soot,
  );
  slab(b, tip - 13, tip - 9, side * 93.6, 7.2, -22, -10, gun, { round: 0.8, bevel: 0.8 });
  // The probe head: a body and a flared basket with a dark throat.
  spin(
    b,
    tip,
    side * y,
    -16,
    'x',
    [
      [1.6, -2],
      [3.2, 0],
      [3.2, 6],
      [2.2, 7],
      [2.2, 10.4],
    ],
    gun,
    12,
  );
  spin(
    b,
    tip,
    side * y,
    -16,
    'x',
    [
      [2.2, 10],
      [5, 14.5],
      [5.4, 15],
      [4.4, 14.7],
      [1.4, 11],
    ],
    ash,
    12,
  );
  spin(
    b,
    tip,
    side * y,
    -16,
    'x',
    [
      [1.4, 11.2],
      [0.3, 11.5],
    ],
    pit,
    8,
  );
}

export function tankerGeometry() {
  const b = new HullBuilder();

  // The bow: a ram plate and a bumper beam on the face, armored cheeks, a
  // chin plate and crimson along both deck edges.
  sweep(b, fore, box, lead, { step: 9, cap: gun });
  slab(b, 0.5, 3.4, 0, 80, -19.5, 3.4, crimson, { round: 3, bevel: 0.5, cap: blood });
  slab(b, 0, 4, 0, 98, -11.5, -5.5, gun, { round: 1.4, bevel: 0.6 });
  for (const starboard of [false, true]) {
    plate(b, fore, box, 12, 96, face(2, 3, starboard), crimson, { lift: 0.6, cap: blood });
    plate(b, fore, box, 8, 52, face(1, 3, starboard), crimson, { lift: 0.6, cap: blood });
  }
  plate(b, fore, box, 5, 44, [31, 0], crimson, { lift: 0.6, cap: blood });
  plate(b, fore, box, 98, 106, [19, 12], gun, { lift: 1.6 });
  // The foredeck hatch and two capstans.
  slab(b, 9, 31, 0, 46, 7, 9.6, crimson, { round: 1, bevel: 1 });
  for (const side of sides)
    spin(
      b,
      20,
      side * 44,
      7.4,
      'z',
      [
        [4, 0],
        [4, 2.6],
        [2.6, 3.2],
        [2.6, 5.6],
        [4.2, 6.2],
        [4.2, 7.2],
        [0.5, 7.6],
      ],
      gun,
      12,
    );

  // The pump house, with louvres down each side.
  sweep(b, pump, house(7, 6), lead, { step: 12, cap: gun });
  for (const starboard of [false, true])
    plate(b, pump, house(7, 6), 46, 94, face(1, 3, starboard, 6), crimson, { lift: 0.6, cap: blood });
  for (const side of sides) {
    slab(b, 50, 90, side * 36.2, 1.4, 13, 24, soot, { round: 0.5, bevel: 0.5 });
    for (let i = 0; i < 4; i++)
      slab(b, 52, 88, side * 37.1, 1, 14.4 + i * 2.5, 15.5 + i * 2.5, gun, { round: 0.3, bevel: 0.4 });
    // A pump dome beside the house, with its main running aft and down into
    // the first saddle.
    spin(
      b,
      72,
      side * 62,
      7.4,
      'z',
      [
        [11, 0],
        [11, 5.6],
        [9.6, 6.6],
      ],
      gun,
      20,
    );
    spin(
      b,
      72,
      side * 62,
      7.4,
      'z',
      [
        [9.2, 6.2],
        [8.6, 9.6],
        [6.4, 12.6],
        [3, 14.2],
        [0.4, 14.6],
      ],
      ash,
      20,
    );
    pipe(
      b,
      [
        [78, side * 62, 12.4],
        [100, side * 62, 12.4],
        [108, side * 62, 12.4],
        [112.4, side * 62, 10.6],
        [114, side * 62, 6],
        [114, side * 62, -10],
      ],
      2.6,
      ash,
      8,
    );
    for (const s of [90, 104])
      spin(
        b,
        s,
        side * 62,
        12.4,
        'x',
        [
          [3.7, -0.9],
          [3.7, 0.9],
        ],
        gun,
        10,
      );
  }
  turret(b, bowGun[0], 0, bowGun[1], bowGun[2]);

  // The sensor mast at the after end of the pump house roof.
  pillar(
    b,
    [
      { z: 31, s0: 85.5, s1: 96.5, y: 0, w: 10 },
      { z: 56, s0: 88.4, s1: 93.6, y: 0, w: 4.6 },
      { z: 88, s0: 90, s1: 92, y: 0, w: 2 },
    ],
    lead,
    { cap: ash },
  );
  slab(b, 89.8, 92.2, 0, 36, 64, 66.4, gun, { round: 0.6, bevel: 0.6 });
  for (const side of sides) slab(b, 88, 94, side * 18, 4, 62.4, 69, ash, { round: 1, bevel: 1 });
  spin(
    b,
    91,
    0,
    72,
    'z',
    [
      [3, 0],
      [6, 1.2],
      [6, 3.4],
      [4, 5.2],
      [0.5, 5.8],
    ],
    ash,
  );
  slab(b, 86.4, 88.6, 0, 14, 44, 52, gun, { round: 0.8, bevel: 0.5 });
  slab(b, 85.7, 87, 0, 10, 45.6, 50.4, pit, { round: 0.5, bevel: 0.3 });
  slab(b, 90.2, 91.8, 0, 1.6, 87.6, 90, ember, { round: 0.4, bevel: 0.3, glow: 1.6 });

  // The cradle: a dark trough, a walkway on each upper edge with crimson
  // along the deck edge, and a ring frame round the hull at every saddle.
  sweep(b, cradle, trough, lead, { step: 60, cap: gun });
  plate(b, cradle, trough, 105, 823, inside, soot, { lift: -0.6, step: 90 });
  for (const starboard of [false, true]) {
    plate(b, cradle, trough, 105, 823, face(3, 3, starboard, 12), ash, { lift: 0.6, step: 90 });
    for (const s of tanks)
      plate(b, cradle, trough, s - 66, s + 66, face(2, 3, starboard, 12), crimson, { lift: 0.6, cap: blood, step: 70 });
  }
  for (const s of tanks.slice(1))
    plate(b, cradle, trough, s - pitch / 2 - 4, s - pitch / 2 + 4, outside, gun, { lift: 1.6 });
  for (const s of tanks) tank(b, s);
  for (let i = 0; i <= tanks.length; i++) saddle(b, tanks[0] - pitch / 2 + i * pitch);
  // Two pipes along the crowns join the valve caps.
  for (const side of sides)
    pipe(
      b,
      [
        [tanks[0], side * 3.2, crown + 5.6],
        [tanks[4], side * 3.2, crown + 5.6],
      ],
      1.5,
      gun,
    );

  for (const side of sides) {
    // Railings on both edges of the walkway.
    for (const y of [75.4, 83.6]) {
      for (let i = 0; i <= 30; i++) b.box(at(110 + i * 23.6), side * y * U, 2.5 * U, 0.9 * U, 0.9 * U, 5.8 * U, gun);
      pipe(
        b,
        [
          [108, side * y, 5.4],
          [820, side * y, 5.4],
        ],
        0.7,
        ash,
        4,
      );
    }
    // The transfer main along the flank, a valve chest at each end and a lamp
    // row under it.
    pipe(
      b,
      [
        [112, side * 92.6, -35],
        [816, side * 92.6, -35],
      ],
      2.2,
      ash,
      8,
    );
    for (const s of [112, 816]) slab(b, s - 5, s + 5, side * 92.4, 6.4, -39.5, -30.5, gun, { round: 1, bevel: 1 });
    for (const s of tanks) lights(b, s - 62, s + 62, side * 90, -44, 8, 1.3);
    for (const root of [196, 484]) boom(b, root, side);
    // Bilge strakes under the keel.
    slab(b, 112, 816, side * 40, 4, -70.8, -67.4, gun, { round: 0.8, bevel: 1.2 });
  }
  // A sump under each tank, joined by a drain main along the keel.
  pipe(
    b,
    [
      [tanks[0], 0, -69.4],
      [tanks[4], 0, -69.4],
    ],
    3,
    gun,
    8,
  );
  for (const s of tanks)
    spin(
      b,
      s,
      0,
      -68,
      'z',
      [
        [24, 0.6],
        [23, -1.6],
        [16, -4.6],
        [6, -6],
        [0.5, -6.2],
      ],
      gun,
      28,
    );

  // The after hull, with the flask deck ahead of the crew block.
  sweep(b, aft, box, lead, { step: 9, cap: gun });
  plate(b, aft, box, 822, 830, [19, 12], gun, { lift: 1.6 });
  for (const starboard of [false, true])
    plate(b, aft, box, 836, 950, face(2, 3, starboard), crimson, { lift: 0.6, cap: blood });
  for (const starboard of [false, true])
    plate(b, aft, box, 838, 946, face(1, 3, starboard), gun, { lift: 0.7, step: 12 });
  windows(b, aft, 842, 942, -22, 14, { size: 1.3, y: 1 });
  slab(b, 956.6, 959, 0, 104, -42, -31, soot, { round: 1.2, bevel: 0.5 });

  // Six antimatter flasks on a plinth inside a guard rail, with the crimson
  // blast wall between them and the crew.
  slab(b, 828, 868, 0, 118, 3.4, 7, gun, { round: 1, bevel: 1 });
  for (const s of [838.5, 857.5]) for (const y of [-36, 0, 36]) flask(b, s, y);
  for (const s of [830, 848, 866])
    for (const y of [-56, 0, 56])
      if (s !== 848 || y)
        pipe(
          b,
          [
            [s, y, 6.6],
            [s, y, 31],
          ],
          0.9,
          ash,
          4,
        );
  for (const y of [-56, 56])
    pipe(
      b,
      [
        [830, y, 31],
        [866, y, 31],
      ],
      0.9,
      ash,
      4,
    );
  for (const s of [830, 866])
    pipe(
      b,
      [
        [s, -56, 31],
        [s, 56, 31],
      ],
      0.9,
      ash,
      4,
    );
  slab(b, 870, 875.6, 0, 160, 3, 46, crimson, { round: 1.6, bevel: 1, cap: blood });
  for (const y of [-64, -18, 18, 64])
    pillar(
      b,
      [
        { z: 4, s0: 861.5, s1: 871, y, w: 4 },
        { z: 42, s0: 868.4, s1: 871, y, w: 4 },
      ],
      blood,
      { round: 0.6 },
    );
  for (const side of sides) slab(b, 848, 871, side * 78, 4, 3, 24, crimson, { round: 0.8, bevel: 0.8, cap: blood });

  // The crew block, with a hatch and a lamp on each side.
  sweep(b, crew, house(3, 7), lead, { step: 12, cap: gun });
  for (const starboard of [false, true])
    plate(b, crew, house(3, 7), 884, 946, face(1, 3, starboard, 6), crimson, { lift: 0.6, cap: blood });
  for (const side of sides) {
    slab(b, 895, 913, side * 66.3, 1.4, 6, 25, gun, { round: 0.6, bevel: 0.5 });
    slab(b, 897, 911, side * 66.9, 1.4, 7, 23, soot, { round: 0.6, bevel: 0.5 });
    slab(b, 901, 907, side * 67.1, 1.4, 26.4, 27.8, flame, { round: 0.3, bevel: 0.3, glow: 1.5 });
    slab(b, 922, 948, side * 66.3, 1.4, 10, 24, ash, { round: 0.6, bevel: 0.5 });
  }
  // The bridge house and its one band of windows, looking forward over the
  // blast wall and out to both sides.
  sweep(b, bridge, house(39, 4), ash, { step: 12, cap: gun });
  slab(b, 883.2, 884.8, 0, 62, 46, 52.6, soot, { round: 0.6, bevel: 0.4 });
  for (let i = 0; i < 5; i++)
    slab(b, 882.5, 884, (i - 2) * 12, 9, 47.4, 51.2, i === 2 ? flame : lamp, { round: 0.6, bevel: 0.3, glow: 1.6 });
  for (const side of sides) {
    slab(b, 888.5, 915.5, side * 38.2, 1.2, 46, 52.6, soot, { round: 0.5, bevel: 0.4 });
    for (let i = 0; i < 3; i++)
      slab(b, 890.6 + i * 8.4, 896.8 + i * 8.4, side * 38.9, 1.2, 47.4, 51.2, i === 2 ? flame : lamp, {
        round: 0.5,
        bevel: 0.3,
        glow: 1.6,
      });
    pipe(
      b,
      [
        [911, side * 22, 56.4],
        [911, side * 22, 68],
      ],
      0.5,
      gun,
      4,
    );
  }
  slab(b, 899, 901, 0, 3, 56.4, 60.4, gun, { round: 0.5, bevel: 0.4 });
  slab(b, 898.4, 901.6, 0, 30, 60, 62.4, ash, { round: 0.8, bevel: 0.6 });
  // The stern turret bears aft over the drive block.
  turret(b, 937, 0, 40, 13, { aim: -1 });

  // The drive block overhangs the transom, with four square nozzles in a row.
  slab(b, 922, 988, 0, 140, -27, 17, lead, { round: 5, bevel: 3, cap: soot });
  slab(b, 958, 984, 0, 104, 16.4, 18.4, ash, { round: 0.6, bevel: 0.8 });
  slab(b, 962, 980, 0, 56, 17.6, 19.4, soot, { round: 0.5, bevel: 0.7 });
  for (const side of sides) {
    slab(b, 930, 982, side * 70.1, 1.6, -19, 9, gun, { round: 0.6, bevel: 0.6 });
    for (let i = 0; i < 3; i++)
      slab(b, 934, 978, side * 70.9, 1.2, -14 + i * 8, -11 + i * 8, ash, { round: 0.4, bevel: 0.4 });
  }
  for (const y of [-52.5, -17.5, 17.5, 52.5]) nozzle(b, 1000, y, -5, 28, 28, 13, ash);

  // Two short fins, canted outboard from the shoulders of the drive block.
  for (const side of sides)
    blade(
      b,
      [
        { lead: point(938, side * 64, 10), trail: point(988, side * 64, 10), thick: 9 * U },
        { lead: point(962, side * 87, 56), trail: point(986, side * 87, 56), thick: 5 * U },
      ],
      [0, side * 0.894, -0.447],
      lead,
      crimson,
    );

  return b.geometry();
}
