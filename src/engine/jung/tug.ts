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
  ring,
  sweep,
  slab,
  pillar,
  nozzle,
  lights,
  type P2,
} from './kit';

// The Jung yard tug. The class is ours: a push plate faced with bumper pads,
// two grapple arms, a small cab and a drive block that is most of the craft.
// Everything is in thousandths of the length, measured from the claw tips.

// The tug carries no guns.
export const tugMuzzles: Vec3[] = [];

// Cab glazing, dark with the cabin lit behind it.
const pane = 0x2a3850;

// Station, half beam, deck and keel of the drive block.
const drive = [
  [340, 228, 150, -160],
  [366, 262, 168, -178],
  [378, 268, 172, -182],
  [926, 268, 172, -182],
  [940, 262, 168, -178],
  [956, 244, 156, -166],
];
// A slab-sided box with chamfered shoulders and chines. Grown outward it
// gives the frames and the band that wrap the block.
const engine =
  (grow = 0) =>
  ([, half, top, bottom]: number[]) =>
    fillet(
      mirror([
        [half * 0.8 + grow * 0.5, bottom - grow],
        [half + grow, bottom + 42 - grow * 0.4],
        [half + grow, top - 46 + grow * 0.4],
        [half - 46 + grow * 0.4, top + grow],
      ]),
      7,
      3,
    );

// The trunk between the plate and the drive block, under the cab.
const neck = [
  [188, 132, 80, -112],
  [208, 168, 100, -140],
  [346, 178, 100, -148],
];
const trunk = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.72, bottom],
      [half, bottom + 34],
      [half, top - 22],
      [half - 22, top],
    ]),
    5,
    3,
  );

// A point by station, offset from the keel line and height.
type P3 = [s: number, y: number, z: number];
const model = ([s, y, z]: P3): Vec3 => [at(s), y * U, z * U];
const cross = (a: Vec3, c: Vec3): Vec3 => [
  a[1] * c[2] - a[2] * c[1],
  a[2] * c[0] - a[0] * c[2],
  a[0] * c[1] - a[1] * c[0],
];
const unit = (a: Vec3): Vec3 => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
const span = (p: P3, q: P3) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
const along = (p: P3, q: P3, t: number): P3 => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

// Places points on a part lying from p towards q: so far along it, across it
// and up from it, in thousandths.
function axes(p: P3, q: P3, roll = 0) {
  const origin = model(p),
    end = model(q),
    axis = unit([end[0] - origin[0], end[1] - origin[1], end[2] - origin[2]]);
  const flat = unit(cross(Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], axis)),
    rise = cross(axis, flat),
    c = Math.cos(roll),
    d = Math.sin(roll);
  return (f: number, l: number, u: number): Vec3 =>
    origin.map(
      (v, i) => v + (axis[i] * f + (flat[i] * c + rise[i] * d) * l + (rise[i] * c - flat[i] * d) * u) * U,
    ) as Vec3;
}

// A bar between two points, w across and h deep. Its long edges are rounded
// and its ends drawn in, unless it is cut sharp.
type Bar = { cap?: number; round?: number; roll?: number; glow?: number; sharp?: boolean; taper?: number };
function strut(b: HullBuilder, p: P3, q: P3, w: number, h: number, paint: number, o: Bar = {}) {
  const place = axes(p, q, o.roll),
    length = span(p, q),
    taper = o.taper ?? 1;
  const r = o.round ?? Math.min(w, h) * 0.2,
    e = Math.min(r, length * 0.3);
  const section = (f: number, inset: number, k = 1) => {
    const y = (w / 2) * k - inset,
      z = (h / 2) * k - inset;
    const corners: P2[] = [
      [-y, -z],
      [y, -z],
      [y, z],
      [-y, z],
    ];
    return (o.sharp ? corners : fillet(corners, r * k, 2)).map(([l, u]) => place(f, l, u));
  };
  b.skin(
    o.sharp
      ? [section(0, 0), section(length, 0, taper)]
      : [section(0, e), section(e, 0), section(length - e, 0, taper), section(length, e, taper)],
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

// A turned part on the line from p towards q: radius against distance from
// p, in thousandths. Two entries at one distance make a hard shoulder.
type Lathe = { cap?: number; glow?: number; n?: number };
function turn(b: HullBuilder, p: P3, q: P3, profile: number[][], paint: number, o: Lathe = {}) {
  const place = axes(p, q),
    n = o.n ?? 12;
  b.skin(
    profile.map(([r, f]) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i * Math.PI * 2) / n;
        return place(f, r * Math.cos(a), r * Math.sin(a));
      }),
    ),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}
const rod = (b: HullBuilder, p: P3, q: P3, r: number, paint: number, o: Lathe = {}) =>
  turn(
    b,
    p,
    q,
    [
      [r, 0],
      [r, span(p, q)],
    ],
    paint,
    o,
  );

// A rounded rectangle in plan at one height, for wells and trunks.
const plan = (s0: number, s1: number, y: number, w: number, z: number, round: number): Vec3[] =>
  fillet(
    [
      [s0, y - w / 2],
      [s1, y - w / 2],
      [s1, y + w / 2],
      [s0, y + w / 2],
    ],
    round,
    2,
  ).map(([s, v]): Vec3 => [at(s), v * U, z * U]);

// A frame or band standing proud of the drive block all the way round.
function hoop(b: HullBuilder, from: number, to: number, lift: number, paint: number, cap = paint) {
  const rise = Math.min(lift, 3);
  b.skin(
    [
      [from, 0.3],
      [from + rise, lift],
      [to - rise, lift],
      [to, 0.3],
    ].map(([s, grow]) => ring(s, engine(grow)(ease(drive, s)))),
    paint,
    cap,
  );
}

// One claw finger: station, reach from the wrist line, width and thickness.
// It splays out from the palm and hooks back in to its tip at the bow.
const knuckles = [
  [0, 14, 9, 7],
  [8, 22, 11, 9],
  [24, 34, 14, 12],
  [42, 31, 15, 13],
  [58, 16, 15, 13],
];
function finger(b: HullBuilder, side: number, y: number, z: number, angle: number) {
  const c = Math.cos(angle),
    d = Math.sin(angle);
  b.skin(
    stops(knuckles, 5).map((s) => {
      const [, reach, w, t] = ease(knuckles, s);
      return ring(
        s,
        fillet(
          [
            [-w / 2, -t / 2],
            [w / 2, -t / 2],
            [w / 2, t / 2],
            [-w / 2, t / 2],
          ],
          2.6,
          2,
        ).map(([u, v]): P2 => [side * (c * (reach + v) - d * u), d * (reach + v) + c * u]),
        y,
        z,
      );
    }),
    gun,
    soot,
  );
}

export function tugGeometry() {
  const b = new HullBuilder();

  // The push plate: an armored backing, a darker face and twelve bumper pads
  // in crimson frames.
  slab(b, 108, 137, 0, 432, -178, 152, lead, { round: 16, bevel: 8, cap: gun });
  slab(b, 97, 110, 0, 416, -170, 144, gun, { round: 12, bevel: 3 });
  for (const y of [-156, -52, 52, 156])
    for (const z of [-118, -13, 92]) {
      slab(b, 90, 98.5, y, 96, z - 46, z + 46, crimson, { round: 8, bevel: 2.5 });
      slab(b, 80, 92, y, 76, z - 36, z + 36, soot, { round: 10, bevel: 5 });
    }
  // Stiffening ribs on its back.
  for (const y of [-150, 0, 150]) slab(b, 134, 150, y, 14, -160, 134, gun, { round: 3, bevel: 6 });
  slab(b, 134, 146, 0, 400, -22, -4, gun, { round: 3, bevel: 5 });
  // Four buffer rams and a thrust column carry it on the trunk.
  slab(b, 134, 200, 0, 70, -62, 38, lead, { round: 8, bevel: 3 });
  for (const side of sides)
    for (const z of [-96, 58]) {
      rod(b, [134, side * 112, z], [176, side * 112, z], 12, pale);
      turn(
        b,
        [164, side * 112, z],
        [206, side * 112, z],
        [
          [20, 0],
          [24, 2],
          [24, 8],
          [21, 8],
          [21, 42],
        ],
        gun,
        { cap: soot, n: 14 },
      );
    }

  sweep(b, neck, trunk, lead, { step: 40, cap: gun });

  // The grapple arms, one each side of the plate: shoulder, elbow and wrist
  // joints, hazard bands, a ram under the elbow and a three-fingered claw.
  for (const side of sides) {
    const y = side * 250;
    const shoulder: P3 = [292, y, -40],
      elbow: P3 = [176, y, 42],
      wrist: P3 = [74, y, -30];
    // The sponson on the trunk and the trunnion through it.
    slab(b, 250, 334, side * 188, 44, -86, 6, lead, { round: 8, bevel: 8 });
    turn(
      b,
      [292, side * 172, -40],
      [292, side * 286, -40],
      [
        [36, 0],
        [36, 50],
        [44, 54],
        [47, 58],
        [47, 110],
        [43, 114],
      ],
      gun,
      { cap: soot, n: 16 },
    );
    rod(b, [292, side * 285, -40], [292, side * 290, -40], 18, ash, { cap: soot });

    strut(b, shoulder, elbow, 40, 46, lead, { round: 7 });
    strut(b, elbow, wrist, 34, 38, lead, { round: 6 });
    for (const t of [0.3, 0.5, 0.7]) {
      strut(b, along(shoulder, elbow, t - 0.045), along(shoulder, elbow, t + 0.045), 42.6, 48.6, crimson, {
        round: 7.4,
        cap: blood,
      });
      strut(b, along(elbow, wrist, t - 0.05), along(elbow, wrist, t + 0.05), 36.6, 40.6, crimson, {
        round: 6.4,
        cap: blood,
      });
    }
    for (const [joint, r, w] of [
      [elbow, 32, 56],
      [wrist, 22, 46],
    ] as [P3, number, number][]) {
      const [s, , z] = joint;
      turn(
        b,
        [s, y - (side * w) / 2, z],
        [s, y + (side * w) / 2, z],
        [
          [r - 3, 0],
          [r, 3],
          [r, w - 3],
          [r - 3, w],
        ],
        gun,
        { cap: soot, n: 16 },
      );
      rod(b, [s, y - side * (w / 2 + 3), z], [s, y + side * (w / 2 + 3), z], r * 0.45, ash, { cap: soot });
    }
    // The ram that works the elbow, slung under both halves of the arm.
    const foot: P3 = [242, y, -39],
      head: P3 = [143, y, -11];
    strut(b, along(shoulder, elbow, 0.3), foot, 14, 12, gun, { round: 3 });
    strut(b, along(elbow, wrist, 0.45), head, 12, 10, gun, { round: 3 });
    rod(b, foot, along(foot, head, 0.58), 8.5, gun, { cap: soot });
    rod(b, along(foot, head, 0.5), head, 4.5, pale);

    // The palm turns on the wrist, and the three fingers close on the load.
    turn(
      b,
      [80, y, -30],
      [52, y, -30],
      [
        [16, 0],
        [16, 10],
        [21, 12],
        [21, 24],
        [15, 28],
      ],
      gun,
      { cap: soot },
    );
    for (const angle of [90, 210, 330]) finger(b, side, y, -30, (angle * Math.PI) / 180);
  }

  // The cab: an armored box, a band of glazing leaning out to a visored roof.
  pillar(
    b,
    [
      { z: 96, s0: 216, s1: 328, y: 0, w: 226 },
      { z: 148, s0: 216, s1: 328, y: 0, w: 226 },
      { z: 158, s0: 224, s1: 322, y: 0, w: 210 },
    ],
    lead,
    { cap: gun, round: 9 },
  );
  pillar(
    b,
    [
      { z: 157, s0: 226, s1: 320, y: 0, w: 206 },
      { z: 192, s0: 214, s1: 326, y: 0, w: 222 },
    ],
    pane,
    { glow: 0.5, round: 8 },
  );
  pillar(
    b,
    [
      { z: 191, s0: 208, s1: 330, y: 0, w: 234 },
      { z: 199, s0: 208, s1: 330, y: 0, w: 234 },
      { z: 207, s0: 218, s1: 324, y: 0, w: 214 },
    ],
    ash,
    { cap: gun, round: 10 },
  );
  // Window posts: four across the front, two down each side, two aft and
  // one at each corner.
  for (const y of [-66, -22, 22, 66])
    strut(b, [225.3, (y * 103) / 111, 157.5], [213.3, y, 191.5], 5, 3.4, lead, { sharp: true });
  for (const y of [-37, 37])
    strut(b, [320.7, (y * 103) / 111, 157.5], [326.7, y, 191.5], 5, 3.4, lead, { sharp: true });
  for (const side of sides) {
    for (const t of [-0.33, 0.33])
      strut(b, [273 + 47 * t, side * 103.7, 157.5], [270 + 56 * t, side * 111.7, 191.5], 3.4, 5, lead, { sharp: true });
    strut(b, [229, side * 100, 157.5], [217, side * 108, 191.5], 9, 9, lead, { round: 3 });
    strut(b, [317, side * 100, 157.5], [323, side * 108, 191.5], 9, 9, lead, { round: 3 });
    // Console lamps behind the glass, and the crew hatch in the side wall.
    lights(b, 240, 306, side * 105, 162.5, 6, 2.2, flame, 4);
    slab(b, 281, 305, side * 113.2, 1.6, 100, 133, ash, { round: 0.5, bevel: 2 });
    slab(b, 284, 302, side * 113.8, 1.6, 102.5, 130, soot, { round: 0.5, bevel: 1.5 });
    slab(b, 290, 296, side * 114.4, 1.2, 121, 125, lamp, { round: 0.3, bevel: 0.6, glow: 1.5 });
  }
  // Floodlights on a bar over the windscreen, two work lamps facing aft,
  // and the mast with its scanner and beacon.
  slab(b, 213, 225, 0, 204, 205.5, 209.5, gun, { round: 1.2, bevel: 2 });
  for (const y of [-78, -26, 26, 78]) {
    slab(b, 211, 226, y, 30, 208, 223, soot, { round: 3.5, bevel: 2.5 });
    slab(b, 209.8, 212.4, y, 23, 210.6, 220.4, lamp, { round: 2.4, bevel: 0.7, glow: 1.8 });
  }
  for (const side of sides) {
    slab(b, 311, 324, side * 62, 26, 205.5, 220, soot, { round: 3, bevel: 2.5 });
    slab(b, 322.8, 325.2, side * 62, 20, 209, 217.6, lamp, { round: 2, bevel: 0.7, glow: 1.6 });
  }
  strut(b, [292, 0, 204], [300, 0, 266], 10, 10, gun, { round: 3, taper: 0.55 });
  strut(b, [297, -38, 244], [297, 38, 244], 4, 4, gun, { sharp: true });
  slab(b, 296, 304, 0, 52, 260, 264.5, ash, { round: 1.2, bevel: 2 });
  slab(b, 297.5, 302.5, 0, 5, 264, 270, ember, { round: 1.4, bevel: 1.4, glow: 1.8 });

  // The drive block, its frames and the crimson band.
  sweep(b, drive, engine(), lead, { step: 70, cap: gun });
  for (const s of [384, 458, 782, 908]) hoop(b, s, s + 16, 6, gun);
  hoop(b, 806, 850, 2.4, crimson, blood);

  for (const side of sides) {
    // The grille on each flank: a frame standing off the wall, a dark well
    // and two banks of louvres.
    for (const [z0, z1] of [
      [-102, -86],
      [72, 88],
    ])
      slab(b, 486, 770, side * 277.5, 23, z0, z1, ash, { round: 3, bevel: 5 });
    for (const s of [486, 620, 754]) slab(b, s, s + 16, side * 278, 24, -102, 88, ash, { round: 3, bevel: 3 });
    slab(b, 496, 760, side * 269.5, 3, -90, 76, pit, { round: 0.5, bevel: 0.5 });
    for (const s of [500, 634])
      for (let i = 0; i < 9; i++) {
        const z = -78 + i * 18;
        const blade: P2[] = [
          [side * 286, z - 4.7],
          [side * 284.2, z - 6.9],
          [side * 272, z + 4.7],
          [side * 273.8, z + 6.9],
        ];
        b.skin([ring(s, blade), ring(s + 122, blade)], gun);
      }
    lights(b, 504, 752, side * 268, 106, 16, 3, flame, 5);

    // Attitude thruster pods at the four corners, each with jets up, down,
    // outboard and along the hull.
    for (const [s, fore] of [
      [428, -1],
      [882, 1],
    ]) {
      slab(b, s - 24, s + 24, side * 275, 24, -35, 25, gun, { round: 6, bevel: 7 });
      slab(b, s - 15, s + 15, side * 287.4, 1.4, -22, 12, soot, { round: 0.5, bevel: 3 });
      const jet = [
        [5, 0],
        [8.5, 9],
        [7, 9],
        [4, 3],
      ];
      turn(b, [s, side * 276, 22], [s, side * 276, 40], jet, soot, { cap: pit, n: 10 });
      turn(b, [s, side * 276, -32], [s, side * 276, -50], jet, soot, { cap: pit, n: 10 });
      turn(b, [s + fore * 20, side * 276, -5], [s + fore * 40, side * 276, -5], jet, soot, { cap: pit, n: 10 });
      turn(b, [s, side * 281, -5], [s, side * 300, -5], jet, soot, { cap: pit, n: 10 });
    }
  }

  // Four oversized nozzles in a block of two by two, lips at the stern.
  for (const side of sides) for (const z of [-91, 81]) nozzle(b, 1000, side * 104, z, 170, 148, 78, ash);
  slab(b, 950, 972, 0, 30, -160, 150, gun, { round: 3, bevel: 4 });
  slab(b, 950, 970, 0, 380, -14, 4, gun, { round: 3, bevel: 4 });
  slab(b, 970, 974.4, 0, 14, -11, 1, ember, { round: 1.5, bevel: 1, glow: 1.6 });

  // The working deck, raised between the frames.
  slab(b, 392, 800, 0, 340, 170, 177, ash, { round: 2, bevel: 5, cap: gun });
  // Two heat stacks abaft the cab, open at the top.
  for (const side of sides) {
    const y = side * 152;
    b.skin(
      [
        plan(404, 454, y, 54, 170, 6),
        plan(412, 456, y, 48, 206, 6),
        plan(415, 456, y, 46, 215, 6),
        plan(419, 452, y, 38, 215, 4),
        plan(419, 452, y, 38, 203, 4),
      ],
      lead,
      pit,
    );
    slab(b, 409, 457, y, 52, 196, 200, gun, { round: 1.5, bevel: 2 });
  }
  slab(b, 408, 450, 0, 88, 176.4, 180.4, crimson, { round: 2, bevel: 3, cap: blood });
  // A round crew hatch with its hand wheel, and two lockers beside it.
  turn(
    b,
    [520, 0, 176],
    [520, 0, 184],
    [
      [13, 0],
      [13, 4],
      [10.5, 4],
      [10.5, 6],
    ],
    gun,
    { cap: soot, n: 14 },
  );
  rod(b, [520, 0, 181], [520, 0, 184.2], 4, crimson, { cap: blood, n: 8 });
  for (const side of sides) slab(b, 492, 566, side * 110, 70, 176.4, 190, lead, { round: 4, bevel: 6, cap: gun });

  // The winch: a drum of coiled cable between two cheeks, on a crimson bed.
  slab(b, 588, 702, 0, 244, 176.4, 181, crimson, { round: 2, bevel: 3, cap: blood });
  const drum: P3 = [644, 0, 219];
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 180, s0: 604, s1: 684, y: side * 78, w: 18 },
        { z: 200, s0: 608, s1: 680, y: side * 78, w: 18 },
        { z: 244, s0: 628, s1: 660, y: side * 78, w: 16 },
      ],
      gun,
      { round: 4 },
    );
    turn(
      b,
      [644, side * 54, 219],
      [644, side * 66, 219],
      [
        [33, 0],
        [36, 2],
        [36, 10],
        [33, 12],
      ],
      gun,
      { cap: soot, n: 20 },
    );
    // Gearbox and motor outboard of each cheek.
    slab(b, 622, 668, side * 100, 26, 180, 232, lead, { round: 5, bevel: 6 });
    rod(b, [596, side * 100, 204], [626, side * 100, 204], 12, soot, { cap: gun });
  }
  rod(b, [644, -92, 219], [644, 92, 219], 9, soot, { cap: pit });
  turn(
    b,
    [drum[0], -56, drum[2]],
    [drum[0], 56, drum[2]],
    Array.from({ length: 17 }, (_, i) => [i % 2 ? 29.5 : 27, i * 7]),
    pale,
    { n: 20 },
  );
  // The cable runs aft to the tow bitt: two posts and a cross bar.
  rod(b, [650, 0, 247.4], [913, 0, 203], 3, pale, { n: 8 });
  slab(b, 856, 934, 0, 150, 170, 177, ash, { round: 2, bevel: 5, cap: gun });
  slab(b, 892, 934, 0, 100, 176.4, 182, gun, { round: 2, bevel: 3 });
  for (const side of sides) {
    turn(
      b,
      [913, side * 26, 180],
      [913, side * 26, 220],
      [
        [10, 0],
        [10, 30],
        [14, 30],
        [14, 36],
        [10, 38],
      ],
      soot,
      { cap: gun, n: 14 },
    );
    // Fairlead horns on the stern edge.
    slab(b, 936, 950, side * 17, 11, 166, 190, gun, { round: 3, bevel: 3 });
  }
  rod(b, [913, -42, 203], [913, 42, 203], 5.5, soot, { cap: gun });
  turn(
    b,
    [913, -9, 203],
    [913, 9, 203],
    Array.from({ length: 7 }, (_, i) => [i % 2 ? 9 : 7.6, i * 3]),
    pale,
  );

  // Radiator wells in the deck abaft the winch, and bollards along its edges.
  for (const side of sides) {
    const y = side * 104;
    b.skin(
      [
        plan(712, 776, y, 96, 176.4, 4),
        plan(712, 776, y, 96, 181, 4),
        plan(717, 771, y, 86, 181, 3),
        plan(717, 771, y, 86, 177.6, 3),
      ],
      gun,
      pit,
    );
    for (let i = 0; i < 6; i++)
      slab(b, 721 + i * 8.4, 725 + i * 8.4, y, 84, 177.4, 180.2, soot, { round: 0.5, bevel: 1 });
    for (const s of [430, 610, 752]) {
      slab(b, s - 14, s + 14, side * 198, 16, 171.4, 175, gun, { round: 1.5, bevel: 3 });
      for (const d of [-7, 7]) rod(b, [s + d, side * 198, 174], [s + d, side * 198, 187], 5, soot, { cap: gun, n: 10 });
    }
  }

  // Under the keel: a machinery well with three feed pipes running aft.
  for (const side of sides) slab(b, 488, 772, side * 120, 16, -191, -180, gun, { round: 3, bevel: 5 });
  for (const s of [488, 756]) slab(b, s, s + 16, 0, 250, -191, -180, gun, { round: 3, bevel: 3 });
  slab(b, 498, 762, 0, 232, -184.6, -181, pit, { round: 0.5, bevel: 0.5 });
  for (const y of [-62, 0, 62]) {
    rod(b, [496, y, -188], [764, y, -188], 8.5, ash, { n: 10 });
    for (const s of [560, 690]) rod(b, [s, y, -188], [s + 12, y, -188], 11.5, soot, { n: 10 });
  }
  // A skid plate under the trunk and a lamp under the cab.
  slab(b, 214, 336, 0, 150, -152, -146, gun, { round: 2, bevel: 5 });
  slab(b, 262, 286, 0, 40, -155.6, -151, soot, { round: 2, bevel: 3 });
  slab(b, 268, 280, 0, 26, -156.6, -154.6, lamp, { round: 1.5, bevel: 0.7, glow: 1.5 });

  return b.geometry();
}
