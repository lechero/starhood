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
  lamp,
  mirror,
  navy,
  outline,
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
  white,
  windows,
  type Built,
  type Ctx,
} from './kit';

// The Liner, Meridian Lines' passenger ship. Three observation decks stand
// in terraces on a long hull, each glazed all the way round, under a dome
// for the promenade. Below the paint line the hull is the shielded service
// keel. The express hold is the open rack on the fantail, between the fins,
// where the parcels for the next terminal ride in view.

// Station, half beam, crown and keel.
const hull = [
  [18, 28, 9.4, -11],
  [30, 31.5, 10, -13],
  [70, 35, 10, -14],
  [150, 32, 10, -14],
  [200, 22, 9, -11.5],
  [226, 10, 6, -6.5],
  [237.5, 1.2, 1, -1],
];
// The decks: each a plan of stations and half beams between two heights.
const decks = [
  {
    z0: 7,
    z1: 13.4,
    plan: [
      [50, 12],
      [56, 26],
      [76, 30],
      [150, 28],
      [188, 20.5],
      [203, 11],
      [207, 4],
    ],
  },
  {
    z0: 13.4,
    z1: 18.8,
    plan: [
      [62, 10],
      [68, 20.5],
      [86, 24],
      [146, 22.5],
      [176, 16],
      [189, 8.5],
      [192.5, 3],
    ],
  },
  {
    z0: 18.8,
    z1: 24,
    plan: [
      [76, 8],
      [82, 15],
      [98, 17.6],
      [140, 16.6],
      [162, 11.5],
      [172, 6],
      [175, 2.4],
    ],
  },
];

export function liner(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-22, 0, 22];
  const round = c.fine ? 44 : c.mid ? 22 : 12;

  // The hull: white above the paint line, the shielded keel dark below it.
  const shell = sweep(
    c,
    hull,
    ([, half, top, bottom]) => oval(half, top, bottom, 3, round),
    (s, _y, z) => {
      const [, , top, bottom] = ease(hull, s),
        f = (z - bottom) / (top - bottom);
      if (s < 24) return slate;
      // The band is the first strake above the turn of the bilge.
      if (f > 0.5 && f < 0.62) return paint;
      return f < 0.16 ? navy : f < 0.5 ? slate : f > 0.93 ? pearl : white;
    },
  );
  cap(c, shell[0], carbon);
  for (const y of engines) bell(c, y, 9.4, { root: 22.5 });
  const beam = (s: number) => ease(hull, s)[1];
  windows(c, (s) => beam(s) * 0.972, 48, 204, 3.4, 44, { size: 1.1, skip: 6 });
  windows(c, (s) => beam(s) * 0.995, 60, 190, -5, 26, { size: 0.9, skip: 4, tint: lamp });

  // The observation decks. Each is one smooth wall: a bulwark, a band of
  // glass lit from within, an eave and a flat roof.
  decks.forEach(({ z0, z1, plan }, level) => {
    const sill = z0 + 1.5,
      head = z1 - 0.9;
    const wall = sweep(
      c,
      plan,
      ([, half]) =>
        outline(
          mirror([
            [half, z0, 0],
            [half, sill, 0],
            [half * 0.985, head, 0],
            [half * 0.97, z1, 0.7],
          ]),
          0,
          c.fine ? 3 : 2,
        ),
      (_s, _y, z) => (z > z1 - 0.06 ? pearl : z > sill && z < head ? glass : white),
      { glow: (_s, _y, z) => (z > sill && z < head ? 0.5 : 0), step: c.fine ? 3 : c.mid ? 6 : 16 },
    );
    cap(c, wall[0], white);
    cap(c, wall.at(-1)!, white);
    if (!c.fine) return;
    // Mullions between the panes, and a handrail round the terrace above.
    const from = plan[1][0] + 2,
      to = plan.at(-2)![0] - 4;
    for (let s = from; s <= to; s += 5.5)
      for (const side of sides)
        b.box(at(s), side * (ease(plan, s)[1] * 0.992 + 0.05), (sill + head) / 2, 0.5, 0.4, head - sill, white);
    if (level < 2)
      for (const side of sides)
        tube(
          c,
          point(plan[2][0], side * (plan[2][1] - 1.2), z1 + 1.3),
          point(plan[3][0], side * (plan[3][1] - 1.2), z1 + 1.3),
          0.22,
          silver,
          { seg: 4 },
        );
  });

  // Boats on the first terrace, five a side.
  if (c.mid)
    for (const side of sides)
      for (let i = 0; i < 5; i++) {
        const s = 90 + i * 12,
          y = side * (ease(decks[1].plan, s + 4)[1] + 2.5);
        drum(c, s, s + 8.4, y, 14.9, 1.5, i % 2 ? white : amber, { seg: c.fine ? 10 : 6, head: 1.6 });
      }

  // The promenade dome on the upper deck, and the bridge forward of the decks.
  const ribs = c.fine ? 24 : c.mid ? 12 : 8;
  spin(
    c,
    118,
    0,
    24,
    c.mid
      ? [
          [7, 0],
          [6.7, 2.2],
          [5.5, 4.4],
          [3.3, 6],
          [0, 6.6],
        ]
      : [
          [7, 0],
          [5, 4.6],
          [0, 6.6],
        ],
    glass,
    {
      seg: ribs,
      glow: 0.5,
    },
  );
  if (c.mid)
    spin(
      c,
      118,
      0,
      24,
      [
        [7.4, 0],
        [7.4, 0.7],
        [6.9, 0.7],
      ],
      white,
      { seg: ribs },
    );
  if (c.fine)
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 4;
      tube(c, [at(118) - 6.9 * Math.cos(a), -6.9 * Math.sin(a), 24.4], [at(118), 0, 30.7], 0.2, white, { seg: 4 });
      tube(c, [at(118) + 6.9 * Math.cos(a), 6.9 * Math.sin(a), 24.4], [at(118), 0, 30.7], 0.2, white, { seg: 4 });
    }
  pillar(
    c,
    [
      { z: 8, s0: 206, s1: 224, w: 17 },
      { z: 10, s0: 206.6, s1: 223.2, w: 16 },
      { z: 12.6, s0: 207.4, s1: 221.4, w: 14.4 },
      { z: 14, s0: 209, s1: 219, w: 11 },
    ],
    (level) => (level === 1 ? glass : white),
    { roof: pearl, glow: glazed(1, 0.5) },
  );
  tube(c, point(148, 0, 23.8), point(148, 0, 32.2), 0.5, silver);
  if (c.mid) {
    slab(c, 147.4, 148.6, 0, 9, 28.6, 29.4, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      158,
      0,
      24,
      [
        [0.5, 0],
        [0.7, 1.3],
        [3, 2.3],
        [3.2, 2.7],
        [0.6, 1.8],
        [0, 1.8],
      ],
      white,
    );
    beacon(c, 148, 0, 32.8, red, 0.9);
    beacon(c, 235, 0, 2.4, ice, 0.8);
  }
  if (c.fine) {
    b.box(at(133), 0, 24.06, 11.6, 9, 0.1, navy);
    stencil(c, 'PL', 133, -3, 24.14, 6);
  }

  // The fantail: the express rack between two swept fins. A parcel shows
  // for each eighth of the hold that is filled.
  slab(c, 26, 48, 0, 30, 9.2, 10.8, steel, { round: 0.6, bevel: 1 });
  for (let i = 0; i < 8; i++) {
    if (i >= c.racks) continue;
    const s = i % 2 ? 40 : 32,
      y = [-3.3, 3.3, -9.9, 9.9][i >> 1];
    slab(c, s - 2.8, s + 2.8, y, 5.4, 10.8, 15, [paint, white, amber, pearl][i % 4], { round: 0.7, bevel: 0.6 });
    if (c.fine) b.box(at(s), y, 15.06, 3, 3, 0.16, navy);
  }
  for (const side of sides) {
    blade(
      c,
      [
        { lead: point(54, side * 21, 9), trail: point(22, side * 21, 9), thick: 1.8 },
        { lead: point(34, side * 30, 27), trail: point(20, side * 30, 27), thick: 0.7 },
      ],
      [0, -side * 0.894, 0.447],
      white,
      paint,
    );
    // Long radiators swept out from the quarters, a heat pipe along each.
    blade(
      c,
      [
        { lead: point(76, side * 32.5, -3), trail: point(30, side * 30, -3), thick: 2.6 },
        { lead: point(40, side * 53, -1), trail: point(24, side * 53, -1), thick: 0.8 },
      ],
      [0, 0, 1],
      shade(slate, -0.12),
      paint,
    );
    if (c.fine) tube(c, point(52, side * 33, -1.6), point(30, side * 52, -0.5), 0.3, amber, { glow: 0.7, seg: 5 });
  }

  // The service keel: a shielded duct along the bottom with its hatches.
  slab(c, 44, 190, 0, 17, -17.4, -12.6, navy, { round: 1.6, bevel: 3 });
  if (c.fine) {
    for (let s = 56; s < 184; s += 14) b.box(at(s), 0, -17.5, 6, 5, 0.3, s % 28 ? steel : paint);
    for (const side of sides) for (const s of [30, 42]) b.box(at(s), side * (beam(s) + 0.05), -2, 5, 0.6, 4, pit);
    spin(
      c,
      196,
      0,
      -11.6,
      [
        [4, 0],
        [4, -1.1],
        [3, -1.5],
        [0, -1.5],
      ],
      steel,
    );
  }

  // Red to port and green to starboard on the radiator tips.
  const lights = sides.map((side) => beacon(c, 31, side * 53.2, -0.8, side > 0 ? red : green));
  return { engines, lights };
}
