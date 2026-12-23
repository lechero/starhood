import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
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
  mirror,
  ease,
  stops,
  ring,
  sweep,
  plate,
  slab,
  blade,
  turret,
  nozzle,
  windows,
  type P2,
  type Rib,
} from './kit';

// The Jung orbital bomber: a deep lifting body on short cranked wings, with
// an open bomb bay in the belly and an engine nacelle on each wing root. The
// books give it no shape, so this one is ours. Everything is in thousandths
// of the length, measured from the nose.
const v = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];

// Station, half beam, deck and keel of the body: a wedge prow, a step up at
// the crew station, then a flat-bottomed body that draws up to the transom.
const body = [
  [2, 34, 6, -20],
  [26, 47, 10, -31],
  [72, 64, 15, -45],
  [80, 67, 19, -47],
  [126, 81, 49, -56],
  [138, 85, 53, -58],
  [250, 112, 66, -76],
  [330, 120, 66, -80],
  [700, 120, 66, -80],
  [800, 120, 66, -80],
  [880, 119, 60, -62],
  [950, 117, 50, -38],
];
// The bomb bay opens through the keel between two lips.
const bay = { from: 330, to: 700, half: 58, floor: -80, roof: -12 };
const reach = 6;
// Flat keel, chine, upright belt, broad shoulder and flat deck. The first
// corner on each side is the bay lip, so the keel between the lips is the
// one flat that the ring closes on.
const hull = ([, half, top, bottom]: number[]) => {
  const h = top - bottom,
    keel = half * 0.66;
  return fillet(
    mirror([
      [Math.min(bay.half + reach, keel - 9), bottom],
      [keel, bottom],
      [half, bottom + h * 0.3],
      [half, top - h * 0.4],
      [half * 0.55, top],
    ]),
    reach,
    3,
  );
};
// Ring points of the flat after corner n, counted up the port side from the
// bay lip and down the starboard side: 0 keel, 1 chine, 2 belt, 3 shoulder,
// 4 deck, then 5 to 8 back down to the starboard keel.
const flat = (n: number): [number, number] => [n * 4 + 3, (n + 1) * 4];
// The belly from one belt to the other.
const belly: [number, number] = [31, 8];

// A raised rib along one flat of the body. It is centred on a ring index
// that falls between two ring points, and is so many thousandths wide. The
// lift is in model units, like the lift of a plate.
function rib(b: HullBuilder, s0: number, s1: number, i: number, wide: number, lift: number, paint: number, glow = 0) {
  const rings = stops(body, 9, s0, s1).map((s) => {
    const outline = hull(ease(body, s)),
      a = outline[Math.floor(i)],
      c = outline[Math.ceil(i) % outline.length],
      f = i - Math.floor(i),
      d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const ty = (c[0] - a[0]) / d,
      tz = (c[1] - a[1]) / d,
      y = a[0] + (c[0] - a[0]) * f,
      z = a[1] + (c[1] - a[1]) * f;
    // Out of the hull, which holds the keel line.
    const out = Math.sign(tz * y - ty * z) || 1,
      ny = tz * out,
      nz = -ty * out;
    const point = (along: number, up: number): P2 => [y + ty * along + ny * up, z + tz * along + nz * up];
    return ring(s, [
      point(-wide / 2, -0.5),
      point(-wide / 2, lift / U),
      point(wide / 2, lift / U),
      point(wide / 2, -0.5),
    ]);
  });
  b.skin(rings, paint, paint, glow);
}

// A round barrel or pipe along the hull, through stations and radii.
const hoop = (s: number, y: number, z: number, r: number): Vec3[] =>
  Array.from({ length: 9 }, (_, i) => {
    const a = (i * Math.PI * 2) / 9;
    return v(s, y + r * Math.cos(a), z + r * Math.sin(a));
  });
const pipe = (b: HullBuilder, y: number, z: number, run: number[][], paint = gun, cap = pit) =>
  b.skin(
    run.map(([s, r]) => hoop(s, y, z, r)),
    paint,
    cap,
  );

// A round strut between any two points.
function strut(b: HullBuilder, p: Vec3, q: Vec3, r: number, paint: number) {
  const a = v(...p),
    c = v(...q),
    l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1;
  const [dx, dy, dz] = [(c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l];
  // Two directions square to the strut.
  const flatways = Math.hypot(dx, dy) || 1,
    e: Vec3 = Math.abs(dz) < 0.95 ? [dy / flatways, -dx / flatways, 0] : [1, 0, 0],
    f: Vec3 = [dy * e[2] - dz * e[1], dz * e[0] - dx * e[2], dx * e[1] - dy * e[0]];
  const round = (o: Vec3) =>
    Array.from({ length: 6 }, (_, i): Vec3 => {
      const t = (i * Math.PI) / 3,
        m = Math.cos(t) * r * U,
        n = Math.sin(t) * r * U;
      return [o[0] + e[0] * m + f[0] * n, o[1] + e[1] * m + f[1] * n, o[2] + e[2] * m + f[2] * n];
    });
  b.skin([round(a), round(c)], paint);
}

// The bay doors hang open from the lips, swung past straight down.
const swing = (55 * Math.PI) / 180;
// One leaf of a door: it runs out from the hinge and has a thickness, with
// the face that is the belly when shut counted as positive.
function leaf(
  b: HullBuilder,
  s0: number,
  s1: number,
  side: number,
  run: [number, number],
  through: [number, number],
  paint: number,
) {
  const point = (t: number, w: number): P2 => [
    side * (bay.half + t * Math.sin(swing) + w * Math.cos(swing)),
    bay.floor - t * Math.cos(swing) + w * Math.sin(swing),
  ];
  const outline = [
    point(run[0], through[0]),
    point(run[1], through[0]),
    point(run[1], through[1]),
    point(run[0], through[1]),
  ];
  b.skin([ring(s0, outline), ring(s1, outline)], paint);
  return point;
}

// A fat free-fall weapon lying along the bay, from its tail station: a drum
// tail on four fins, a banded case and a crimson nose.
const bombLength = 100;
function bomb(b: HullBuilder, tail: number, y: number, z: number) {
  const r = 23,
    turn = (profile: number[][], paint: number) =>
      b.lathe(
        at(tail),
        y * U,
        z * U,
        profile.map(([f, d]) => [f * r * U, d * U]),
        paint,
        0,
        'x',
        14,
      );
  turn(
    [
      [0, 4],
      [0.36, 4],
      [0.46, 8],
      [0.92, 30],
      [1, 36],
      [1, 66],
    ],
    ash,
  );
  turn(
    [
      [1, 66],
      [0.98, 74],
      [0.88, 83],
      [0.66, 91],
      [0.34, 97],
      [0, bombLength],
    ],
    crimson,
  );
  turn(
    [
      [0.78, 0],
      [0.92, 0],
      [0.92, 13],
      [0.78, 13],
      [0.78, 0],
    ],
    gun,
  );
  turn(
    [
      [1.03, 47],
      [1.03, 53],
    ],
    soot,
  );
  for (const [w, h] of [
    [1.7 * r, 1.4],
    [1.4, 1.7 * r],
  ])
    b.box(at(tail - 9), y * U, z * U, 14 * U, w * U, h * U, gun);
}

// Station, width, top and bottom of an engine nacelle about its own line.
const pod = [
  [600, 62, 60, -18],
  [860, 62, 60, -18],
  [966, 58, 58, 0],
];
const podY = 145;
const cowl = ([, w, top, bottom]: number[]) =>
  fillet(
    mirror([
      [w / 2 - 6, bottom],
      [w / 2, bottom + 6],
      [w / 2, top - 10],
      [w / 2 - 10, top],
    ]),
    2.5,
    2,
  );

// Root, crank and tip of the port wing: leading and trailing edge stations,
// distance out, height and thickness.
const wing = [
  [290, 815, 112, -13, 44],
  [492, 850, 215, -21, 20],
  [612, 796, 326, 9, 7],
];
const wingRib = (side: number, [fore, aft, y, z, thick]: number[]): Rib => ({
  lead: v(fore, side * y, z),
  trail: v(aft, side * y, z),
  thick: thick * U,
});
// The section kit's blade draws, for laying panels on a wing.
const lens = [
  [0, 0],
  [0.06, 0.55],
  [0.2, 0.92],
  [0.42, 1],
  [0.7, 0.72],
  [0.9, 0.34],
  [1, 0],
];
const camber = (c: number) => {
  let j = 1;
  while (j < lens.length - 1 && lens[j][0] < c) j++;
  const [c0, t0] = lens[j - 1],
    [c1, t1] = lens[j];
  return t0 + ((t1 - t0) * (c - c0)) / (c1 - c0);
};
// A raised panel on a blade between two ribs: a share of the chord and a
// share of the way out, on the face the blade's up points from or with -1
// the other.
function panel(
  b: HullBuilder,
  a: Rib,
  c: Rib,
  up: Vec3,
  chord: [number, number],
  out: [number, number],
  face: number,
  paint: number,
  glow = 0,
) {
  const marks = [chord[0], ...lens.map(([m]) => m).filter((m) => m > chord[0] && m < chord[1]), chord[1]];
  const point = (t: number, m: number, lift: number) =>
    a.lead.map((_, i) => {
      const fore = a.lead[i] + (c.lead[i] - a.lead[i]) * t,
        aft = a.trail[i] + (c.trail[i] - a.trail[i]) * t,
        thick = a.thick + (c.thick - a.thick) * t;
      return fore + (aft - fore) * m + up[i] * face * (camber(m) * thick * 0.5 + lift);
    }) as Vec3;
  const rows = out.map((t) => marks.map((m) => point(t, m, 0.5))),
    feet = out.map((t) => marks.map((m) => point(t, m, -0.2)));
  b.patch(rows, paint, glow);
  rows.forEach((row, j) => b.patch([row, feet[j]], paint, glow));
  for (const k of [0, marks.length - 1])
    b.patch(
      [
        [rows[0][k], rows[1][k]],
        [feet[0][k], feet[1][k]],
      ],
      paint,
      glow,
    );
}

// The fins lean outboard from the nacelle tops.
const lean = Math.atan2(29, 115);
const finRib = (side: number, t: number): Rib => ({
  lead: v(805 + 120 * t, side * (134 + 29 * t), 57 + 115 * t),
  trail: v(986 + 10 * t, side * (134 + 29 * t), 57 + 115 * t),
  thick: (13 - 8 * t) * U,
});

// Two fixed cannon in the wing roots, with their muzzles in model units.
const cannon = { y: 136, z: -14, tip: 246 };
export const bomberMuzzles: Vec3[] = sides.map((side) => v(cannon.tip, side * cannon.y, cannon.z));

export function bomberGeometry() {
  const b = new HullBuilder();
  const { from, to, half, floor, roof } = bay;

  // The body in three lengths. The middle one is open along the keel.
  sweep(b, body, hull, lead, { step: 12, to: from, cap: soot });
  sweep(b, body, hull, lead, { step: 12, from: to, cap: soot });
  b.patch(
    stops(body, 62, from, to).map((s) => ring(s, hull(ease(body, s)))),
    lead,
  );
  // Crimson over the whole belly, parted round the bay.
  plate(b, body, hull, 7, from - 5, belly, crimson, { lift: 0.6, cap: blood, step: 14 });
  plate(b, body, hull, to + 5, 946, belly, crimson, { lift: 0.6, cap: blood, step: 14 });
  for (const range of [
    [0, 8],
    [31, 39],
  ] as [number, number][])
    plate(b, body, hull, from + 5, to - 5, range, crimson, { lift: 0.6, cap: blood, step: 62 });
  // A frame round the body at each end of the bay.
  for (const s of [from, to]) plate(b, body, hull, s - 3, s + 3, [8, 31], gun, { lift: 0.8 });

  // The prow: a blunt face under a dark sensor cap.
  slab(b, 0, 3.4, 0, 42, -15.5, 2.5, soot, { round: 3.4, bevel: 1 });
  plate(b, body, hull, 9, 66, flat(4), crimson, { lift: 0.6, cap: blood });

  // The crew station: a glazed band across the step in the nose, framed in
  // seven panes.
  plate(b, body, hull, 83, 124, [15, 24], glass, { lift: 0.4, step: 7 });
  for (const [s0, s1] of [
    [78, 83],
    [124, 129],
  ])
    plate(b, body, hull, s0, s1, [12, 27], ash, { lift: 1, cap: gun });
  for (const range of [
    [12, 15],
    [17, 18],
    [21, 22],
    [24, 27],
  ] as [number, number][])
    plate(b, body, hull, 83, 124, range, ash, { lift: 1, cap: gun, step: 7 });
  for (const i of [15.5, 19.34, 19.66, 23.5]) rib(b, 83, 124, i, 3, 1, ash);

  // The cabin roof with two skylights, cabin ports and a crew door a side.
  plate(b, body, hull, 136, 246, flat(4), ash, { lift: 0.5, cap: gun, step: 12 });
  for (const i of [19.25, 19.75]) rib(b, 150, 172, i, 13, 0.9, glass);
  windows(b, body, 146, 194, -8, 4, { size: 5.5, skip: 9 });
  for (const n of [2, 6]) plate(b, body, hull, 204, 230, flat(n), ash, { lift: 0.7, cap: gun });
  for (const i of [11.74, 27.26]) rib(b, 211, 223, i, 6, 1.1, glass);

  // The bombardier's blister under the chin, in a frame.
  const chin = { s: 152, z: -55, r: 21 };
  const bubble = [
    [0, -44],
    [0.34, -40],
    [0.66, -30],
    [0.9, -16],
    [1, 0],
    [0.95, 13],
    [0.82, 24],
    [0.6, 33],
    [0.3, 38.5],
    [0, 40],
  ];
  const blister = (profile: number[][], grow: number, paint: number, steps: number) =>
    b.lathe(
      at(chin.s),
      0,
      chin.z * U,
      profile.map(([f, d]) => [f * chin.r * grow * U, d * U]),
      paint,
      0,
      'x',
      steps,
    );
  blister(bubble, 1, glass, 16);
  blister(bubble, 1.035, ash, 8);
  for (const [f, d] of [
    [1, 0],
    [0.82, 24],
  ])
    blister(
      [
        [f, d - 2],
        [f, d + 2],
      ],
      1.05,
      ash,
      16,
    );

  // The bay: walls, roof, frames and two lamps.
  for (const side of sides)
    b.quad(
      v(from, side * half, floor),
      v(to, side * half, floor),
      v(to, side * half, roof),
      v(from, side * half, roof),
      soot,
    );
  b.quad(v(from, half, roof), v(to, half, roof), v(to, -half, roof), v(from, -half, roof), pit);
  const pitch = (to - from - 3 * bombLength) / 4,
    tails = [1, 2, 3].map((i) => from + i * (pitch + bombLength));
  for (const tail of tails.slice(0, 2)) {
    const s = tail + pitch / 2;
    slab(b, s - 2.5, s + 2.5, 0, 2 * half, roof - 6, roof + 1, gun, { round: 0.6, bevel: 0.4 });
    for (const side of sides)
      slab(b, s - 2.5, s + 2.5, side * (half - 2), 5, floor, roof, gun, { round: 0.6, bevel: 0.4 });
    b.box(at(s), 0, (roof - 6.6) * U, 5 * U, 9 * U, 1.2 * U, lamp, 1.6);
  }
  // Two rows of three weapons, shackled to the rack rails.
  for (const side of sides) {
    slab(b, from + 4, to - 4, side * 30, 10, -28, roof + 1, gun, { round: 2, bevel: 2 });
    for (const tail of tails) {
      bomb(b, tail, side * 30, -50);
      for (const s of [tail - 40, tail - 62])
        slab(b, s - 3, s + 3, side * 30, 13, -32, -25, soot, { round: 1.4, bevel: 1 });
    }
  }
  // A coaming at each end, and the doors swung open in two lengths a side.
  for (const s of [from - 4, to + 4])
    slab(b, s - 4, s + 4, 0, 2 * half + 14, floor - 1.6, floor + 2, gun, { round: 0.8, bevel: 1 });
  for (const side of sides)
    for (const [s0, s1] of [
      [from + 2, 511],
      [519, to - 2],
    ]) {
      leaf(b, s0, s1, side, [0, 55], [0, 1.6], crimson);
      leaf(b, s0 + 8, s1 - 8, side, [24, 27], [1.2, 2.4], blood);
      const inner = leaf(b, s0, s1, side, [0, 55], [-1.6, 0], gun);
      leaf(b, s0, s1, side, [50, 55], [-4, -1.6], lead);
      for (const s of [s0 + 4, (s0 + s1) / 2, s1 - 4]) leaf(b, s - 2.5, s + 2.5, side, [3, 50], [-3.6, -1.6], lead);
      // A hinge along the lip and a jack to each end of the leaf.
      pipe(
        b,
        side * (half + 0.6),
        floor - 0.8,
        [
          [s0 + 3, 2.6],
          [s1 - 3, 2.6],
        ],
        gun,
        soot,
      );
      for (const s of [s0 + 12, s1 - 12]) {
        const [y, z] = inner(30, -3);
        strut(b, [s, side * (half - 1), floor + 22], [s, y, z], 1.8, ash);
      }
    }

  // The wings: a deep swept inner panel that droops to the crank, then a
  // thinner outer panel that rises to the tip.
  for (const side of sides) {
    const ribs = wing.map((w) => wingRib(side, w)),
      level: Vec3 = [0, 0, 1];
    for (let i = 1; i < ribs.length; i++) {
      blade(b, [ribs[i - 1], ribs[i]], level, lead, crimson, 0.12);
      for (const face of [1, -1]) {
        panel(b, ribs[i - 1], ribs[i], level, [0.75, 0.77], i === 1 ? [0.66, 0.97] : [0.03, 0.9], face, soot);
        panel(
          b,
          ribs[i - 1],
          ribs[i],
          level,
          [0.3, 0.62],
          i === 1 ? [0.7, 0.94] : [0.14, 0.52],
          face,
          i === 1 ? ash : crimson,
        );
      }
    }
    // A pod on the tip with a lamp at its head.
    slab(b, 640, 778, side * 326.5, 7, 4, 14, ash, { round: 2.6, bevel: 3.4 });
    b.box(at(654), side * 330.2 * U, 9 * U, 12 * U, 0.8 * U, 3.2 * U, ember, 1.8);

    // The cannon: a breech fairing in the root and a long barrel.
    slab(b, 318, 470, side * cannon.y, 26, cannon.z - 16, cannon.z + 16, gun, { round: 7, bevel: 10 });
    pipe(b, side * cannon.y, cannon.z, [
      [330, 7.5],
      [314, 7.5],
      [312, 5],
      [262, 5],
      [260, 6.8],
      [cannon.tip, 6.8],
      [cannon.tip, 3.6],
      [cannon.tip + 3, 3.6],
    ]);
  }

  // The nacelles, each with a crimson intake lip and a grille behind it.
  for (const side of sides) {
    const y = side * podY;
    sweep(b, pod, cowl, lead, { y, step: 70, cap: soot });
    b.skin(
      [
        ring(602, cowl([0, 62, 60, -18]), y),
        ring(590, cowl([0, 62, 60, -18]), y),
        ring(585, cowl([0, 58, 58, -16]), y),
        ring(585, cowl([0, 48, 53, 9]), y),
        ring(600, cowl([0, 44, 51, 11]), y),
      ],
      crimson,
      pit,
    );
    for (let i = 0; i < 5; i++) b.box(at(591), y * U, (15 + i * 8) * U, 4 * U, 47 * U, 2.2 * U, gun);
    b.box(at(590), y * U, 31 * U, 5 * U, 3 * U, 43 * U, gun);
    // A raised lid with vents, and a stripe down the outboard wall.
    slab(b, 640, 800, y - side * 4, 30, 58, 62, ash, { round: 1, bevel: 5 });
    for (let i = 0; i < 4; i++)
      slab(b, 664 + i * 14, 672 + i * 14, y - side * 4, 22, 60, 62.8, soot, { round: 0.6, bevel: 1 });
    slab(b, 640, 830, y + side * 31, 1.8, 24, 42, crimson, { round: 0.5, bevel: 3 });
    nozzle(b, 1000, y, 29, 54, 54, 40, ash);

    // A fin on each nacelle, crimson at the tip.
    const up: Vec3 = [0, side * Math.cos(lean), -Math.sin(lean)];
    blade(b, [finRib(side, 0), finRib(side, 0.8)], up, lead, crimson, 0.16);
    blade(b, [finRib(side, 0.8), finRib(side, 1)], up, crimson);
    for (const face of [1, -1]) panel(b, finRib(side, 0.06), finRib(side, 0.76), up, [0.7, 0.725], [0, 1], face, soot);
  }
  // The tailplane between the fins.
  const tail = [-146, 0, 146].map((y): Rib => ({ lead: v(y ? 884 : 872, y, 98), trail: v(976, y, 98), thick: 8 * U }));
  blade(b, tail, [0, 0, 1], lead, crimson, 0.2);
  for (const i of [1, 2])
    for (const face of [1, -1]) {
      const out: [number, number] = i === 1 ? [0.1, 0.94] : [0.06, 0.9];
      panel(b, tail[i - 1], tail[i], [0, 0, 1], [0.66, 0.69], out, face, soot);
      panel(b, tail[i - 1], tail[i], [0, 0, 1], [0.3, 0.56], i === 1 ? [0.3, 0.8] : [0.2, 0.7], face, ash);
    }

  // The transom: a crimson band, a vent each side and the third drive.
  slab(b, 946, 951.6, 0, 186, 35, 45, crimson, { round: 1.5, bevel: 0.6 });
  for (const side of sides) {
    slab(b, 946, 951.6, side * 68, 46, -18, 22, gun, { round: 2, bevel: 0.6 });
    slab(b, 947, 952.4, side * 68, 38, -14, 18, soot, { round: 1.4, bevel: 0.5 });
    for (let i = 0; i < 3; i++) b.box(at(952.4), side * 68 * U, (-7 + i * 9) * U, 1.2 * U, 34 * U, 2 * U, gun);
  }
  nozzle(b, 986, 0, 4, 42, 36, 36, ash);

  // The deck: a turret ring, a hatch and a spine over the bay.
  slab(b, 254, 346, 0, 92, 62, 68, ash, { round: 6, bevel: 5 });
  slab(b, 358, 394, 0, 36, 64, 68.6, crimson, { round: 2, bevel: 2 });
  slab(b, 363, 389, 0, 26, 66, 69.6, soot, { round: 1.6, bevel: 1.5 });
  slab(b, 372, 380, 0, 12, 68, 70.6, ash, { round: 0.8, bevel: 0.8 });
  slab(b, 412, 694, 0, 48, 63, 73, ash, { round: 3, bevel: 14 });
  slab(b, 436, 520, 0, 26, 71, 74.6, soot, { round: 1.4, bevel: 3 });
  slab(b, 546, 660, 0, 30, 71, 74.4, crimson, { round: 1.4, bevel: 3 });
  // The after deck: a raised plate with a cooling grille each side.
  plate(b, body, hull, 708, 866, flat(4), ash, { lift: 0.6, cap: gun, step: 16 });
  for (const side of sides) {
    slab(b, 716, 792, side * 34, 26, 65, 68.4, gun, { round: 1.6, bevel: 2 });
    slab(b, 720, 788, side * 34, 20, 66, 69, soot, { round: 1.2, bevel: 1.5 });
    for (let i = 0; i < 5; i++) b.box(at(728 + i * 13), side * 34 * U, 69 * U, 2.4 * U, 18 * U, 1.2 * U, gun);
  }
  // Crimson along the deck edges and an armor block on each shoulder.
  for (const range of [
    [16, 19],
    [20, 23],
  ] as [number, number][])
    for (const [s0, s1] of [
      [140, 250],
      [352, 468],
      [476, 590],
    ])
      plate(b, body, hull, s0, s1, range, crimson, { lift: 0.6, cap: blood, step: 20 });
  for (const n of [3, 5]) plate(b, body, hull, 352, 468, flat(n), crimson, { lift: 0.6, cap: blood, step: 40 });

  // Skid fairings: one under the nose and two abaft the bay.
  slab(b, 214, 320, 0, 24, -89, -62, gun, { round: 5, bevel: 8 });
  slab(b, 228, 308, 0, 10, -91.4, -87, ash, { round: 1.6, bevel: 3 });
  for (const side of sides) {
    slab(b, 706, 852, side * 66, 20, -90, -62, gun, { round: 5, bevel: 8 });
    slab(b, 720, 838, side * 66, 9, -92.4, -88, ash, { round: 1.6, bevel: 3 });
  }

  // The defensive guns: one above bearing ahead, one below bearing astern.
  turret(b, 300, 0, 68, 40);
  slab(b, 706, 798, 0, 92, -84, -78, gun, { round: 6, bevel: 5 });
  turret(b, 752, 0, -84, 40, { normal: [0, -1], aim: -1 });

  return b.geometry();
}
