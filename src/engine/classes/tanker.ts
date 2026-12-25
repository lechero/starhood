import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  at,
  beacon,
  bell,
  blade,
  cap,
  carbon,
  drum,
  ease,
  glass,
  glazed,
  green,
  ice,
  navy,
  oval,
  pearl,
  pillar,
  pit,
  point,
  red,
  shade,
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

// The Tanker, Selene Combine's depot tender. Four cargo tanks lie two a side
// along a keel spine, each held in an armoured cradle and strapped to it, well
// clear of the ship's own fuel in the spheres over the drive. Amidships the
// transfer collar stands on the bulkhead between the tanks. A full tank
// frosts over, so the load shows from any distance.

// Station, half beam, crown, keel and the squareness of the section.
const drive = [
  [20, 30, 11.5, -11.5, 3.4],
  [26, 33, 13, -13, 3.2],
  [46, 33, 13, -13, 3.2],
  [53, 24, 11, -11, 3],
  [58, 8, 8, -8, 2.6],
];
const crew = [
  [191, 13, 10.5, -10, 3.2],
  [197, 19, 13, -12, 3],
  [213, 19, 13, -12, 3],
  [226, 14.5, 10.5, -9.5, 2.8],
  [235, 7, 5.8, -5, 2.4],
];
// The cargo tanks: where each begins, and how they sit about the spine.
const tanks = [60, 127],
  tankLength = 62,
  radius = 16.5,
  abeam = 21.5;
const frost = 0xe4f6ff;

// An armoured cradle: a thick plate wrapped part of the way round a tank,
// between two angles about its axis.
function cradle(c: Ctx, s0: number, s1: number, y: number, r: number, from: number, to: number, paint: number) {
  const n = c.fine ? 10 : c.mid ? 6 : 3,
    lift = 1.3;
  const arc = (s: number, reach: number) =>
    Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const a = from + ((to - from) * i) / n;
      return [at(s), y + reach * Math.cos(a), reach * Math.sin(a)];
    });
  const outer = [arc(s0, r + lift - 0.5), arc(s0 + 1.4, r + lift), arc(s1 - 1.4, r + lift), arc(s1, r + lift - 0.5)];
  c.b.patch(outer, paint);
  const rim = shade(paint, -0.25);
  for (const s of [s0, s1]) c.b.patch([arc(s, r + lift - 0.5), arc(s, r - 0.2)], rim);
  for (const i of [0, n])
    c.b.patch([outer.map((row) => row[i]), [s0, s0 + 1.4, s1 - 1.4, s1].map((s) => arc(s, r - 0.2)[i])], rim);
}

export function tanker(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-22, 0, 22];
  const round = c.fine ? 40 : c.mid ? 20 : 12,
    girth = c.fine ? 28 : c.mid ? 14 : 8;
  const section = ([, half, top, bottom, power]: number[]) => oval(half, top, bottom, power, round);
  // Pale plating over a dark keel, with the operator's band round the waist.
  const livery =
    (knots: number[][], aft = 0) =>
    (s: number, y: number, z: number) => {
      const [, half, top, bottom] = ease(knots, s),
        f = (z - bottom) / (top - bottom);
      if (s < aft) return slate;
      if (Math.abs(y) > half * 0.7 && f > 0.52 && f < 0.7) return paint;
      return f < 0.22 ? steel : f < 0.48 ? silver : f > 0.9 ? pearl : white;
    };

  // The drive block and the ship's own fuel, in two spheres over the reactor.
  const block = sweep(c, drive, section, livery(drive, 25), { step: c.fine ? 3 : c.step });
  cap(c, block[0], carbon);
  cap(c, block.at(-1)!, steel);
  for (const y of engines) bell(c, y, 9.4, { root: 22.5 });
  pillar(
    c,
    [
      { z: 11.6, s0: 27, s1: 49, w: 22 },
      { z: 15, s0: 28.4, s1: 47.4, w: 19.6 },
      { z: 16.4, s0: 30.4, s1: 45, w: 16 },
    ],
    (level) => (level ? silver : steel),
    { roof: silver },
  );
  for (const side of sides) {
    const dome = c.mid
      ? [
          [7.4, 0],
          [7.1, 2.4],
          [5.8, 4.9],
          [3.4, 6.7],
          [0, 7.4],
        ]
      : [
          [7.4, 0],
          [5.4, 5.2],
          [0, 7.4],
        ];
    spin(c, 37, side * 21, 11.4, dome, white, { seg: girth });
    if (c.mid)
      spin(
        c,
        37,
        side * 21,
        11.5,
        [
          [7.6, 0],
          [7.6, 1.5],
          [7.3, 1.5],
        ],
        paint,
        { seg: girth },
      );
    blade(
      c,
      [
        { lead: point(48, side * 9.5, 15.6), trail: point(27, side * 9.5, 15.6), thick: 1.5 },
        { lead: point(38, side * 9.5, 31.4), trail: point(24, side * 9.5, 31.4), thick: 0.7 },
      ],
      [0, 1, 0],
      shade(slate, -0.2),
      paint,
    );
  }

  // The keel spine, the three bulkheads and the header main along the top.
  slab(c, 54, 194, 0, 9, -6, 6, silver, { round: 2, bevel: 0 });
  for (const s of [58, 124.5, 191]) {
    const mid = s === 124.5;
    slab(c, s - 1.3, s + 1.3, 0, mid ? 73 : 64, mid ? -15.5 : -13.5, mid ? 15.5 : 13.5, slate, {
      round: 5,
      bevel: 0.6,
    });
  }
  if (c.mid) {
    tube(c, point(56, 0, 8.6), point(190, 0, 8.6), 1.5, white);
    for (const side of sides) tube(c, point(56, side * 3, -7), point(192, side * 3, -7), 0.9, steel);
  }

  // The cargo tanks. A tank is bare alloy when empty and frosts over from
  // its after half forward as it fills.
  tanks.forEach((s0, bay) => {
    for (const side of sides) {
      const y = side * abeam,
        s1 = s0 + tankLength,
        filled = c.racks - 2 * (2 * bay + (side === 1 ? 0 : 1));
      drum(c, s0, s1, y, 0, radius, silver, { seg: girth, head: 11 });
      if (filled > 0)
        turn(
          c,
          y,
          0,
          [
            [s0 + 11, radius + 0.3],
            [filled > 1 ? s1 - 11 : (s0 + s1) / 2 - 1.5, radius + 0.3],
          ],
          frost,
          {
            seg: girth,
          },
        );
      // The cradle under the outboard quarter, and three straps to hold it.
      const out = side > 0 ? 0 : Math.PI;
      cradle(c, s0 + 7, s1 - 7, y, radius, out - side * 1.9, out + side * 0.12, steel);
      for (const s of [s0 + 12, (s0 + s1) / 2, s1 - 12])
        turn(
          c,
          y,
          0,
          [
            [s - 1.5, radius + 0.5],
            [s - 1.1, radius + 1.7],
            [s + 1.1, radius + 1.7],
            [s + 1.5, radius + 0.5],
          ],
          s === (s0 + s1) / 2 ? paint : slate,
          { seg: girth },
        );
      if (!c.mid) continue;
      // The dome valve on the crown and the line down to the header main.
      const valve = (s0 + s1) / 2 + (bay ? -9 : 9);
      spin(
        c,
        valve,
        y,
        radius - 0.3,
        [
          [3.2, 0],
          [3.2, 1.7],
          [2.2, 2.6],
          [0, 2.6],
        ],
        pearl,
        { seg: c.fine ? 14 : 8 },
      );
      tube(c, point(valve, y, radius + 1.6), point(valve, side * 1.2, 9.4), 0.85, pearl);
      if (!c.fine) continue;
      // A contents gauge on the shoulder: two lamps, lit as the tank fills.
      for (const half of [0, 1])
        b.box(
          at((s0 + s1) / 2 + (half ? 6 : -6)),
          y + side * 9.9,
          13.6,
          7,
          1,
          1,
          filled > half ? paint : carbon,
          filled > half ? 1.3 : 0,
        );
      for (const s of [s0 + 22, s1 - 22]) b.box(at(s), y, radius + 0.15, 5, 3.4, 0.4, slate);
    }
  });

  // The transfer collar on the midships bulkhead, with its lugs, and the
  // boom stowed forward along the header.
  const neck = c.fine ? 24 : c.mid ? 14 : 8;
  spin(
    c,
    124.5,
    0,
    14.5,
    [
      [6.4, 0],
      [6.4, 5.6],
      [8.2, 6.8],
      [8.2, 9.4],
      [6.1, 9.4],
      [6.1, 7.8],
    ],
    silver,
    { seg: neck },
  );
  spin(
    c,
    124.5,
    0,
    14.5,
    [
      [6.1, 7.9],
      [0, 7.9],
    ],
    navy,
    { seg: neck },
  );
  if (c.mid) {
    spin(
      c,
      124.5,
      0,
      14.5,
      [
        [6.6, 2],
        [6.6, 3.6],
      ],
      paint,
      { seg: neck },
    );
    tube(c, point(133, 0, 17.6), point(184, 0, 11.6), 1.25, white);
    turn(
      c,
      0,
      11.6,
      [
        [183, 1.3],
        [187.5, 3.4],
        [188.6, 3.4],
      ],
      paint,
      { seg: c.fine ? 14 : 8 },
    );
    for (const s of [146, 168])
      tube(c, point(s, 0, 9.6), point(s, 0, (17.6 * (184 - s) + 11.6 * (s - 133)) / 51), 0.6, steel);
  }
  if (c.fine)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + Math.PI / 8;
      b.box(at(124.5) + 7.2 * Math.cos(a), 7.2 * Math.sin(a), 24, 0.9, 0.9, 0.6, amber);
    }

  // The crew module, with the bridge set low behind a band of glass.
  const module = sweep(c, crew, section, livery(crew), { step: c.fine ? 3 : c.step });
  cap(c, module[0], steel);
  cap(c, module.at(-1)!, silver);
  pillar(
    c,
    [
      { z: 12, s0: 198, s1: 226, w: 23 },
      { z: 14.4, s0: 198.6, s1: 225, w: 22 },
      { z: 17, s0: 199.6, s1: 222.6, w: 20 },
      { z: 19.2, s0: 202, s1: 218.4, w: 16 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? pearl : white),
    { roof: pearl, glow: glazed(1) },
  );
  tube(c, point(203.5, 0, 19), point(203.5, 0, 28.4), 0.5, silver);
  const half = (s: number) => ease(crew, s)[1] * 0.97;
  windows(c, half, 199, 222, 4.6, 10, { size: 1.1 });
  if (c.mid) {
    spin(
      c,
      213,
      4.6,
      19.2,
      [
        [0.5, 0],
        [0.7, 1.3],
        [2.9, 2.3],
        [3.1, 2.7],
        [0.6, 1.8],
        [0, 1.8],
      ],
      white,
    );
    slab(c, 203, 204, 0, 9, 25.4, 26.2, white, { round: 0.3, bevel: 0.2 });
    beacon(c, 203.5, 0, 29, red, 0.9);
    // The docking probe on the nose.
    turn(
      c,
      0,
      0.4,
      [
        [234, 3.4],
        [237.6, 3],
        [238.6, 2],
        [238.6, 0],
      ],
      silver,
      { seg: c.fine ? 16 : 8 },
    );
  }
  if (c.fine) {
    b.box(at(210.2), -1, 19.26, 11, 8, 0.1, navy);
    stencil(c, 'TK', 210.2, -3.6, 19.34, 5.4);
    for (const side of sides) for (const s of [30, 44]) b.box(at(s), side * 32.6, -2, 5, 0.6, 4.4, pit);
    for (const side of sides) b.box(at(206), side * 18.6, -3.4, 2.4, 0.6, 2.4, carbon);
    spin(
      c,
      208,
      0,
      -12,
      [
        [4.4, 0],
        [4.4, -1.1],
        [3.2, -1.5],
        [0, -1.5],
      ],
      steel,
    );
  }

  // Red to port and green to starboard on the ends of the midships bulkhead,
  // and a white light on the bow.
  const lights = sides.map((side) => beacon(c, 124.5, side * 36.9, 4, side > 0 ? red : green));
  beacon(c, 233, 0, 6.6, ice, 0.8);
  return { engines, lights };
}
