import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  at,
  beacon,
  bell,
  blade,
  cap,
  carbon,
  ease,
  glass,
  glazed,
  green,
  ice,
  mirror,
  navy,
  outline,
  pearl,
  pillar,
  pit,
  plate,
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
  turret,
  white,
  type Built,
  type Ctx,
  type Rib,
} from './kit';

// The Frigate, Ironvale Security's silent hunter. A chined dart: every wall
// leans away from a searching radar. Swept radiators stand out from the
// quarters, canted fins rise behind the island, and the fitted battery lies
// along the foredeck.

// Station, half beam, deck and keel.
const hull = [
  [18, 24, 10.5, -10.5],
  [40, 25, 11, -10.5],
  [70, 23.5, 10.5, -9.5],
  [115, 19.5, 9.5, -8.5],
  [160, 14.5, 8, -7],
  [205, 8.5, 5.5, -4.5],
  [230, 3.4, 2.6, -2.2],
  [238, 0.5, 0.5, -0.4],
];
const deck = (s: number) => ease(hull, s)[2],
  keel = (s: number) => ease(hull, s)[3];
// A flat keel, a hard chine at the beam and a narrow deck. Two marks on each
// upper wall bound the recognition band.
const wall = 0.56,
  band = [0.3, 0.5];
const section =
  (k: number) =>
  ([, half, top, bottom]: number[]) => {
    const chine = bottom + (top - bottom) * 0.4,
      up = (t: number): [number, number, number] => [half * (1 - wall * t), chine + (top - chine) * t, 0];
    return outline(
      mirror([
        [half * 0.4, bottom],
        [half, chine, Math.min(0.7, half * 0.2)],
        up(band[0]),
        up(band[1]),
        [half * (1 - wall), top],
      ]),
      Math.min(1.7, half * 0.3),
      k,
    );
  };
// Where the upper port wall lies in a section of 6k + 10 points, and its
// starboard twin.
const upper = (k: number, starboard = false): [number, number] =>
  starboard ? [4 * k + 5, 4 * k + 8] : [2 * k + 1, 2 * k + 4];

export function frigate(c: Ctx): Built {
  const { b, paint, battery, module } = c;
  const engines = [-12, 12];
  const k = c.fine ? 4 : c.mid ? 2 : 1;

  // The hull, pale above the chine and dark below it.
  const livery = (s: number, y: number, z: number) => {
    const [, half, top, bottom] = ease(hull, s),
      chine = bottom + (top - bottom) * 0.4,
      t = (z - chine) / (top - chine);
    if (s < 23) return slate;
    if (t < 0) return Math.abs(y) < half * 0.42 ? navy : slate;
    if (t > band[0] && t < band[1]) return s > 128 && s < 214 ? paint : steel;
    if (t >= 0.96) return shade(slate, 0.12);
    return t < band[0] ? silver : pearl;
  };
  const shell = sweep(c, hull, section(k), livery);
  cap(c, shell[0], carbon);
  if (c.mid) tube(c, point(237, 0, 0.05), point(240.6, 0, 0.05), 0.3, silver, { r2: 0.1 });
  for (const y of engines) bell(c, y, 9, { root: 21 });

  // Swept radiators from the quarters, a heat pipe glowing along each.
  for (const side of sides) {
    const up: Vec3 = [0, side * 0.19, 0.98];
    const ribs: Rib[] = [
      { lead: point(82, side * 22.4, -1.4), trail: point(28, side * 24, -1.8), thick: 3.4 },
      { lead: point(40, side * 47, -6.4), trail: point(22, side * 47, -6.4), thick: 0.9 },
    ];
    blade(c, ribs, up, shade(slate, -0.12), paint);
    if (c.fine)
      for (const chord of [0.36, 0.56, 0.74]) {
        const on = ({ lead, trail, thick }: Rib, lift: number) =>
          lead.map((v, i) => v + (trail[i] - v) * chord + up[i] * (thick * 0.5 * lift + 0.05)) as Vec3;
        const lift = chord < 0.5 ? 0.98 : chord < 0.7 ? 0.74 : 0.6;
        tube(c, on(ribs[0], lift), on(ribs[1], lift), 0.26, amber, { glow: 0.7, seg: 5 });
      }
    // Canted fins behind the island.
    const cant: Vec3 = [0, -side * 0.806, 0.592];
    blade(
      c,
      [
        { lead: point(63, side * 14, 9.4), trail: point(27, side * 17, 9.6), thick: 2.2 },
        { lead: point(38, side * 26.5, 24.6), trail: point(24, side * 26.5, 24.6), thick: 0.7 },
      ],
      cant,
      silver,
      paint,
    );
  }

  // The island, glazed round its second storey, under a sensor mast.
  pillar(
    c,
    [
      { z: 8.4, s0: 82, s1: 125, w: 16 },
      { z: 12.4, s0: 84, s1: 121.6, w: 14 },
      { z: 15.2, s0: 87.6, s1: 115.4, w: 11.2 },
      { z: 17, s0: 91, s1: 110, w: 8.6 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? pearl : silver),
    { roof: pearl, glow: glazed(1) },
  );
  tube(c, point(87, 0, 14.6), point(87, 0, 27.4), 0.5, silver);
  if (c.mid) {
    slab(c, 86.4, 87.6, 0, 11, 23, 23.9, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      87,
      0,
      27.2,
      [
        [0.1, 0],
        [1.3, 0.5],
        [1.7, 1.5],
        [1.3, 2.5],
        [0.1, 3],
      ],
      white,
    );
    beacon(c, 87, 0, 30.6, white, 0.7);
  }
  if (c.fine) {
    b.box(at(100.5), 0, 17.06, 8, 6, 0.1, navy);
    stencil(c, 'FF', 100.5, -2, 17.14, 4);
    for (const side of sides) b.box(at(96), side * 4.4, 17.5, 3, 1.6, 0.9, slate);
  }

  // Point defence: one mount aft of the island and one under the forefoot.
  turret(c, 74, 0, deck(74) - 0.2, 2.7, { aim: -1, reach: 1.5, paint: silver, trim: slate });
  turret(c, 152, 0, keel(152) + 0.2, 2.4, { normal: [0, -1], reach: 1.5, paint: steel, trim: navy });
  // The keel fairing, the sensor blister and the docking latch.
  slab(c, 62, 132, 0, 8.4, -11.4, -8, slate, { round: 1.2, bevel: 2.4 });
  spin(
    c,
    192,
    0,
    keel(192) + 0.3,
    [
      [3.2, 0],
      [3, -1.3],
      [1.8, -2.4],
      [0, -2.7],
    ],
    navy,
  );
  if (c.fine) {
    for (let i = 0; i < 6; i++) b.box(at(70 + i * 10.5), 0, -11.5, 6, 3.6, 0.3, i === 2 ? paint : navy);
    for (const side of sides)
      for (const s of [34, 206])
        b.box(at(s), side * (ease(hull, s)[1] * 0.66), keel(s) + (deck(s) - keel(s)) * 0.3, 2.4, 0.7, 1.4, pit);
  }

  // The battery along the foredeck.
  if (battery === 'mac') {
    // Twin rails from the breech at the island to the muzzles at the bow.
    slab(c, 122, 141, 0, 11.4, deck(131) - 0.6, deck(131) + 3.4, steel, { round: 0.9, bevel: 1.2 });
    for (const side of sides) {
      const y = side * 3.3,
        from = point(126, y, deck(126) + 2.2),
        to = point(226, y, deck(226) + 1.5);
      tube(c, from, to, 1.15, navy, { seg: c.fine ? 10 : 6 });
      const along = (t: number): Vec3 => from.map((v, i) => v + (to[i] - v) * t) as Vec3;
      tube(c, along(0.955), along(1.005), 1.55, silver, { seg: c.fine ? 10 : 6, ends: pit });
      if (c.mid)
        for (let i = 0; i < (c.fine ? 9 : 4); i++) {
          const [x, , z] = along(0.2 + i * (c.fine ? 0.08 : 0.2));
          b.box(x, y, z, 1.6, 3.4, 3.2, i % 3 === 1 ? paint : pearl);
        }
    }
    if (c.fine) b.box(at(131.5), 0, deck(131) + 3.5, 12, 4, 0.2, paint);
  } else if (battery === 'torpedo') {
    // A boxed launcher: four hatches on the roof and two mouths at the face.
    slab(c, 126, 197, 0, 9, deck(197) - 1, deck(160) + 3.2, steel, { round: 1, bevel: 0.8, ends: carbon });
    for (const side of sides) {
      turn(
        c,
        side * 2.2,
        deck(160) + 0.6,
        [
          [197.2, 1.7],
          [198.3, 1.7],
          [198.3, 1.25],
          [196.4, 1.25],
        ],
        silver,
        { seg: c.fine ? 14 : 8 },
      );
      turn(
        c,
        side * 2.2,
        deck(160) + 0.6,
        [
          [196.6, 1.25],
          [196.8, 0],
        ],
        pit,
        { seg: c.fine ? 14 : 8 },
      );
    }
    for (let i = 0; i < 4; i++) {
      const s = 136 + i * 15;
      b.box(at(s), 0, deck(160) + 3.3, 10, 7, 0.3, navy);
      if (c.mid) b.box(at(s - 4.4), 0, deck(160) + 3.42, 1.2, 7, 0.2, amber);
    }
  } else if (battery === 'drone') {
    // A dorsal bay: doors in the roof and the launch markings beside them.
    slab(c, 124, 182, 0, 9.4, deck(182) - 1, deck(140) + 2.6, pearl, { round: 0.9, bevel: 1.4 });
    b.box(at(153), 0, deck(140) + 2.66, 50, 5.6, 0.2, navy);
    for (let i = 0; i < 4; i++) {
      b.box(at(134 + i * 12.6), 0, deck(140) + 2.8, 6.4, 3.6, 0.2, paint);
      if (c.mid) b.box(at(140.3 + i * 12.6), 0, deck(140) + 2.8, 0.5, 5.6, 0.24, ice, 0.9);
    }
  }

  // The fitted module, on the after deck or on the hull itself.
  const after = deck(50);
  if (module === 'Plating')
    for (const starboard of [false, true])
      plate(c, hull, section(k), 60, 150, upper(k, starboard), white, { lift: 0.75, rim: silver });
  if (module === 'Screen')
    for (const side of sides) {
      // An emitter mast a side, the projector glowing along its head.
      blade(
        c,
        [
          { lead: point(76, side * 7, after - 0.4), trail: point(58, side * 7, after - 0.4), thick: 1.8 },
          { lead: point(66, side * 7, after + 9.5), trail: point(57, side * 7, after + 9.5), thick: 1 },
        ],
        [0, 1, 0],
        steel,
      );
      tube(c, point(68, side * 7, after + 9.9), point(55, side * 7, after + 9.9), 0.6, ice, { glow: 1.7, seg: 6 });
    }
  if (module === 'Magazine' || module === 'Decoys')
    for (const side of sides)
      for (let i = 0; i < 4; i++) {
        const s = 36 + i * 9,
          y = side * 6.4;
        if (module === 'Magazine') {
          spin(
            c,
            s,
            y,
            after - 0.5,
            [
              [2.6, 0],
              [2.6, 3.6],
              [2.1, 4.3],
              [0, 4.3],
            ],
            pearl,
            { seg: c.fine ? 14 : 8 },
          );
          spin(
            c,
            s,
            y,
            after + 2.2,
            [
              [2.72, 0],
              [2.72, 0.9],
            ],
            amber,
            { seg: c.fine ? 14 : 8 },
          );
        } else {
          slab(c, s - 3.2, s + 3.2, y, 5.6, after - 0.5, after + 3.6, paint, { round: 0.6, bevel: 0.5 });
          if (c.mid)
            for (const u of [-1.5, 1.5])
              for (const v of [-1.3, 1.3]) b.box(at(s + u), y + v, after + 3.66, 1.5, 1.4, 0.2, pit);
        }
      }
  if (module === 'Baffles') {
    // Slatted exhaust baffles on the after deck and a cowl round each bell.
    for (const side of sides) {
      slab(c, 28, 72, side * 6.2, 9, after - 0.5, after + 2.6, navy, { round: 0.8, bevel: 1.4 });
      if (c.mid) for (let i = 0; i < 8; i++) b.box(at(33 + i * 5), side * 6.2, after + 2.7, 2.6, 7, 0.24, slate);
    }
    for (const y of engines)
      turn(
        c,
        y,
        0,
        [
          [19.5, 10.1],
          [9, 10.9],
          [4.6, 10.3],
          [4.6, 9.7],
          [9, 10.3],
          [19.5, 9.5],
        ],
        shade(navy, -0.1),
        { seg: c.fine ? 24 : 12 },
      );
  }

  // Red to port and green to starboard on the radiator tips.
  const lights = sides.map((side) => beacon(c, 31, side * 47.2, -6.2, side > 0 ? red : green));
  return { engines, lights };
}
