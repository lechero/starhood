import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  armored,
  at,
  beacon,
  bell,
  blade,
  box,
  cap,
  carbon,
  ease,
  glass,
  glazed,
  green,
  ice,
  navy,
  outline,
  oval,
  pearl,
  pillar,
  pit,
  plate,
  point,
  red,
  ring,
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
  windows,
  type Built,
  type Coat,
  type Corner,
  type Ctx,
  type P2,
  type Rib,
} from './kit';

// The Cruiser, the Earth Navy's armoured escort. A deep, broad hull behind a
// blunt wedge bow, with an armour belt standing proud of each side. Three
// engine rooms swell out of the stern, one behind each bell. A stepped
// citadel stands amidships and the guns are laid along the centreline.

// Station, half beam, deck and keel.
const hull = [
  [24, 32.5, 11.5, -11.5],
  [44, 35.4, 13.8, -14.4],
  [80, 36.5, 16, -18.4],
  [132, 36.5, 16.4, -19],
  [150, 35.2, 16.1, -18.8],
  [176, 27.4, 14.6, -17.4],
  [204, 18.2, 12.2, -14.6],
  [226, 10.6, 10, -11.6],
  [236, 6.8, 8.8, -10],
  [240, 3.8, 7, -8],
];
const beam = (s: number) => ease(hull, s)[1],
  deck = (s: number) => ease(hull, s)[2],
  keel = (s: number) => ease(hull, s)[3];
// The armoured section: the chine and the shoulder each take this share of
// the depth, and the upright wall between them carries the belt.
const slope = 0.27,
  flat = 0.62;
const round = (half: number) => Math.min(2.6, half * 0.3);
const section =
  (k: number) =>
  ([, half, top, bottom]: number[]) =>
    armored(half, top, bottom, { deck: flat, keel: 0.5, belt: slope, chine: slope, radius: round(half), k });
// Where the flats lie in a section of 8k + 8 points, port then starboard.
const shoulder = (k: number): [number, number][] => [
    [3 * k + 2, 3 * k + 3],
    [5 * k + 4, 5 * k + 5],
  ],
  chine = (k: number): [number, number][] => [
    [k, k + 1],
    [7 * k + 6, 7 * k + 7],
  ];

// Station and thickness of the belt strake. It covers the wall from chine to
// shoulder, and two marks on its face bound the recognition band.
const belt = [
  [34, 0.2],
  [44, 2.7],
  [150, 2.7],
  [192, 2.1],
  [204, 0.2],
];
const band = [0.36, 0.64];
const wall = (s: number) => {
  const [, , top, bottom] = ease(hull, s),
    h = top - bottom;
  return [bottom + h * (slope + 0.012), top - h * (slope + 0.012)];
};
const strake =
  (k: number, side: number) =>
  ([s, thick]: number[]) => {
    const half = beam(s),
      [z0, z1] = wall(s),
      out = half + thick,
      cut = Math.min(2.2, thick * 0.85);
    const corners: Corner[] = [
      [half - 1.6, z0, 0],
      [out, z0 + cut],
      [out, z0 + (z1 - z0) * band[0], 0],
      [out, z0 + (z1 - z0) * band[1], 0],
      [out, z1 - cut],
      [half - 1.6, z1, 0],
    ];
    return outline(
      corners.map(([y, z, r]): Corner => [side * y, z, r]),
      0.6,
      k,
    );
  };

// Station, half width and half height of an engine room's fairing.
const room = [
  [15, 9.6, 12],
  [20, 11.3, 15.4],
  [34, 11.8, 17],
  [56, 11.7, 16.8],
  [80, 9.5, 12.5],
];
// Station and depth of the bilge strakes under the keel.
const strakes = [
  [68, 0.1],
  [80, 1.5],
  [150, 1.5],
  [164, 0.1],
];
// Station, half width and height above the deck of the spinal gun's trunk.
const trunk = [
  [172, 7, 2.4],
  [193.5, 7, 2.4],
  [200, 4.2, 3.8],
  [207, 3.4, 3.8],
];

export function cruiser(c: Ctx): Built {
  const { b, paint, battery, module } = c;
  const engines = [-25, 0, 25];
  const k = c.fine ? 4 : c.mid ? 2 : 1,
    kb = c.fine ? 2 : 1;

  // The hull: pale shoulders over a grey wall, darker frames below the chine
  // and an armoured stem.
  const livery: Coat = (s, _y, z) => {
    const [, half, top, bottom] = ease(hull, s),
      h = top - bottom,
      f = (z - bottom) / h;
    if (s < 28 || f < 0.03) return slate;
    if (s > 232 || f < slope) return steel;
    if (f < 1 - slope) return silver;
    // How far down the rounded deck edge a cell lies: a dark waterway runs
    // round it.
    const run = Math.hypot(half * (1 - flat), h * slope),
      g = ((top - z) * run) / (Math.min(round(half), 0.46 * run) * h * slope);
    if (g > (c.mid ? 0.7 : 0.2)) return pearl;
    if (g > 0.2) return slate;
    return s < 90 ? steel : silver;
  };
  const shell = sweep(c, hull, section(k), livery);
  cap(c, shell[0], carbon);
  cap(c, shell.at(-1)!, steel);
  if (c.mid) beacon(c, 240.2, 0, -0.5, ice, 0.8);

  // The armour belts: a chamfered strake a side, thicker than the plating
  // it protects, with the operator's band along its face.
  const armour: Coat = (s, _y, z) => {
    const [z0, z1] = wall(s),
      f = (z - z0) / (z1 - z0);
    if (f < 0.11 || f > 0.89) return steel;
    return f > band[0] && f < band[1] && s > 58 && s < 186 ? paint : slate;
  };
  for (const side of sides) {
    const strip = sweep(c, belt, strake(kb, side), armour, { step: c.fine ? 6 : c.mid ? 14 : c.step });
    if (!c.mid) continue;
    cap(c, strip[0], steel);
    cap(c, strip.at(-1)!, steel);
    // The butts between the armour plates.
    if (c.fine)
      for (let s = 58; s < 190; s += 14.2) {
        const [z0, z1] = wall(s);
        b.box(at(s), side * (beam(s) + ease(belt, s)[1] - 0.1), (z0 + z1) / 2, 0.45, 0.36, (z1 - z0) * 0.7, navy);
      }
  }

  // Three engine rooms, each a fairing that swells out of the deck and the
  // keel and closes round the root of its bell.
  const n = c.fine ? 24 : c.mid ? 14 : 8;
  const fairing = ([, w, h]: number[]) => oval(w, h, -h, 2.8, n);
  const cladding: Coat = (s, _y, z) => (s < 18.5 ? carbon : s < 23 ? slate : z > 10 ? pearl : z > -6 ? silver : steel);
  for (const y of engines) {
    const pod = sweep(c, room, fairing, cladding, { y, step: c.fine ? 5 : c.step });
    if (c.fine) {
      // The bell stands in a well in the after face.
      const [s, w, h] = room[0];
      const well = [0.9, 0.84].map((grow, i) =>
        ring(s + 0.4 + i * 6.6, oval(w * grow, h * grow, -h * grow, 2.8, n), y),
      );
      b.shell([pod[0], ...well], carbon);
      cap(c, well[1], pit);
    } else cap(c, pod[0], carbon);
    bell(c, y, 11, { root: 24 });
    // Heat vents along the crown.
    if (c.fine && module !== 'Baffles')
      for (let i = 0; i < 4; i++) {
        const s = 31 + i * 4.6;
        b.box(at(s), y, ease(room, s)[2] - 0.05, 2.6, 7, 0.5, navy);
      }
  }

  // Four short, thick radiators stand out from the outer engine rooms, two
  // raised and two drooped, a heat pipe glowing along each.
  const lean = [0.819, 0.574];
  for (const side of sides)
    for (const rise of [1, -1]) {
      const up: Vec3 = [0, -side * lean[1], rise * lean[0]];
      const reach = (out: number, s: number) => point(s, side * (31 + out * lean[0]), rise * (10 + out * lean[1]));
      const ribs: Rib[] = [
        { lead: reach(0, 62), trail: reach(0, 24), thick: 4.6 },
        { lead: reach(22, 43), trail: reach(22, 23.5), thick: 1.8 },
      ];
      blade(c, ribs, up, shade(slate, -0.12), paint);
      if (c.fine)
        for (const chord of [0.4, 0.62]) {
          const on = ({ lead, trail, thick }: Rib, lift: number) =>
            lead.map((v, i) => v + (trail[i] - v) * chord + up[i] * (thick * 0.5 * lift + 0.05)) as Vec3;
          const lift = chord < 0.5 ? 0.98 : 0.8;
          tube(c, on(ribs[0], lift), on(ribs[1], lift), 0.3, amber, { glow: 0.7, seg: 5 });
        }
    }

  // The citadel: an armoured house with sloped walls, a lower step forward
  // for the second mount and the bridge tower above, glazed round its second
  // storey.
  pillar(
    c,
    [
      { z: 15, s0: 89, s1: 152, w: 39 },
      { z: 20.8, s0: 91.5, s1: 149.5, w: 35 },
      { z: 22.2, s0: 94, s1: 147, w: 31 },
    ],
    (level) => (level ? white : pearl),
    { roof: silver, round: 5 },
  );
  pillar(
    c,
    [
      { z: 13.6, s0: 147, s1: 175, w: 22 },
      { z: 19, s0: 147, s1: 173.2, w: 19.4 },
      { z: 20, s0: 147, s1: 172, w: 17.4 },
    ],
    (level) => (level ? white : pearl),
    { roof: silver, round: 4.5 },
  );
  pillar(
    c,
    [
      { z: 22, s0: 113, s1: 146.6, w: 24 },
      { z: 24.8, s0: 114, s1: 146.2, w: 23 },
      { z: 27.3, s0: 115, s1: 146.8, w: 22.6 },
      { z: 28.6, s0: 116.5, s1: 144.6, w: 20 },
      { z: 29.4, s0: 118.5, s1: 142, w: 16.4 },
    ],
    (level) => (level === 1 ? glass : level === 0 ? pearl : level === 2 ? white : silver),
    { roof: pearl, glow: glazed(1), round: 3.4 },
  );
  windows(c, () => 18.1, 97, 146, 19, 14, { size: 1.1 });
  if (c.mid) {
    // The fire control tower on the bridge roof and the foremast on it.
    pillar(
      c,
      [
        { z: 29.2, s0: 119.4, s1: 127, w: 9.4 },
        { z: 31.2, s0: 120.1, s1: 126.4, w: 8.2 },
        { z: 31.7, s0: 120.9, s1: 125.8, w: 6.8 },
      ],
      (level) => (level ? silver : white),
      { roof: silver, round: 2 },
    );
    tube(c, point(123.4, 0, 31.5), point(123.4, 0, 33.2), 0.45, silver);
    slab(c, 122.9, 123.9, 0, 10.4, 32.2, 32.9, white, { round: 0.3, bevel: 0.2 });
    beacon(c, 123.4, 0, 33.45, white, 0.7);
    // The after director tower under its dome.
    pillar(
      c,
      [
        { z: 22, s0: 99, s1: 111, w: 15 },
        { z: 25.2, s0: 100, s1: 110.6, w: 13.6 },
        { z: 26, s0: 101, s1: 109.8, w: 11.8 },
      ],
      (level) => (level ? pearl : silver),
      { roof: silver, round: 2.6 },
    );
    spin(
      c,
      105.4,
      0,
      25.9,
      [
        [3.4, 0],
        [3.4, 1],
        [2.6, 2.4],
        [1.1, 3.1],
        [0, 3.2],
      ],
      white,
    );
    // The mainmast abaft the tower, under a sensor dome.
    tube(c, point(96.6, 0, 22), point(96.6, 0, 30.6), 0.55, silver);
    slab(c, 96, 97.2, 0, 9, 27.4, 28.2, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      96.6,
      0,
      30.4,
      [
        [0.1, 0],
        [1.3, 0.5],
        [1.7, 1.3],
        [1.3, 2.2],
        [0.1, 2.6],
      ],
      white,
    );
  }
  if (c.fine) {
    for (const side of sides) {
      tube(c, point(96.6, 0, 27.8), point(102, side * 3.6, 25.9), 0.26, silver, { seg: 5 });
      spin(
        c,
        128,
        side * 13.7,
        22.1,
        [
          [1.8, 0],
          [1.8, 0.7],
          [1.3, 1.8],
          [0, 2.2],
        ],
        white,
        { seg: 14 },
      );
      b.box(at(118), side * 13.5, 22.3, 4, 2.4, 0.3, slate);
      b.box(at(134.5), side * 6.3, 29.65, 5, 1.2, 0.5, slate);
      // Escape hatches along the deck edge, and lights along the shoulder.
      for (let s = 98; s < 144; s += 10.5) b.box(at(s), side * 20.6, deck(s) + 0.02, 4, 1.4, 0.3, navy);
    }
    windows(c, (s) => beam(s) * 0.886 - 0.1, 94, 132, 9.65, 14, { size: 0.9 });
    b.box(at(134.5), 0, 29.46, 11, 8, 0.1, navy);
    stencil(c, 'CA', 134.5, 0, 29.54, 5.4);
  }

  // The guns: two mounts forward, the second raised to fire over the first,
  // one aft and one under the keel. A spinal gun lifts the first on its trunk.
  const lift = battery === 'mac' ? trunk[0][2] : 0;
  turret(c, 186, 0, deck(186) - 0.6 + lift, 7, { barrels: 3, reach: 1.8, paint: pearl, trim: slate });
  turret(c, 163.4, 0, 19.85, 7, { barrels: 3, reach: 1.8, paint: pearl, trim: slate });
  turret(c, 74, 0, deck(74) - 0.5, 6.4, { aim: -1, barrels: 3, reach: 1.7, paint: pearl, trim: slate });
  if (c.mid) {
    turret(c, 152, 0, keel(152) + 0.4, 5.2, { normal: [0, -1], reach: 1.6, paint: steel, trim: navy });
    // The keel fairing and the sensor blister under the forefoot.
    slab(c, 76, 132, 0, 15, -21.6, -18, navy, { round: 1.3, bevel: 3 });
    spin(
      c,
      204,
      0,
      keel(204) + 0.3,
      [
        [3.8, 0],
        [3.6, -1.6],
        [2.2, -2.9],
        [0, -3.2],
      ],
      navy,
    );
  }
  if (c.fine) {
    for (let i = 0; i < 5; i++) b.box(at(84 + i * 10), 0, -21.65, 6, 8, 0.3, i === 2 ? paint : slate);
    for (const side of sides) {
      // A bilge strake each side of the keel, and recognition bars forward.
      sweep(
        c,
        strakes,
        ([s, depth]) => box(2, depth + 1, 0.5, 1).map(([y, z]): P2 => [y, z + keel(s) + 0.5 - depth / 2]),
        steel,
        { y: side * 12.5, step: 9 },
      );
      b.box(at(178), side * 7.5, keel(178) - 0.02, 2, 6, 0.4, paint);
      // Capstans and recognition bars on the foredeck.
      spin(
        c,
        216,
        side * 5.6,
        deck(216) - 0.2,
        [
          [1.3, 0],
          [1.3, 0.9],
          [0.9, 1.3],
          [0, 1.3],
        ],
        slate,
        { seg: 10 },
      );
      b.box(at(207), side * 7, deck(207) + 0.02, 2, 5, 0.4, paint);
    }
  }

  // The fitted battery.
  if (battery === 'torpedo')
    // A tube bank standing out of each bow flank, two mouths to a side.
    for (const side of sides) {
      const y = side * 15.2;
      slab(c, 190, 222, y, 6.4, -6.3, 4.1, steel, { round: 1.5, bevel: 1, ends: carbon });
      if (c.mid)
        for (const z of [-3.2, 1]) {
          turn(
            c,
            y,
            z,
            [
              [221.6, 1.9],
              [223.2, 1.9],
              [223.2, 1.5],
              [221.2, 1.5],
            ],
            silver,
            { seg: c.fine ? 14 : 8 },
          );
          turn(
            c,
            y,
            z,
            [
              [221.4, 1.5],
              [221.6, 0],
            ],
            pit,
            { seg: c.fine ? 14 : 8 },
          );
        }
      if (c.fine) {
        b.box(at(214.5), side * 18.4, -1.1, 6.6, 0.3, 6, navy);
        b.box(at(219.6), side * 18.42, -1.1, 1, 0.34, 7.2, amber);
      }
    }
  if (battery === 'mac') {
    // The spinal gun: a trunk from the citadel under the first mount, and the
    // barrel along the foredeck to the stem.
    const casing = sweep(
      c,
      trunk,
      ([s, w, rise]) => box(2 * w, rise + 1.2, 1, kb).map(([y, z]): P2 => [y, z + deck(s) + (rise - 1.2) / 2]),
      (s, _y, z) => (z > deck(s) + 1.6 ? slate : steel),
    );
    cap(c, casing.at(-1)!, slate);
    const from = point(205, 0, deck(205) + 1.8),
      to = point(239.3, 0, 11),
      seg = c.fine ? 12 : c.mid ? 8 : 6;
    const along = (t: number): Vec3 => from.map((v, i) => v + (to[i] - v) * t) as Vec3;
    tube(c, from, to, 2, navy, { r2: 1.8, seg });
    tube(c, along(0.92), along(1), 2.5, silver, { seg, ends: pit });
    if (c.mid)
      for (let i = 0; i < (c.fine ? 6 : 3); i++) {
        const t = 0.12 + i * (c.fine ? 0.13 : 0.26);
        tube(c, along(t), along(t + 0.045), 2.45, i % 3 === 1 ? paint : pearl, { seg });
      }
    if (c.fine) {
      tube(c, along(0.03), along(0.07), 2.3, ice, { glow: 1.1, seg });
      for (const side of sides) b.box(at(176.5), side * 7.05, deck(176.5) + 0.9, 4, 0.5, 1.6, paint);
    }
  }

  // The fitted module.
  if (module === 'Plating') {
    // Appliqué plates on the bow, on the shoulders abreast the citadel and
    // on the citadel's own walls.
    const bow = [196, 216],
      abreast = [92, 112, 132];
    for (const run of shoulder(k))
      for (const s of [...bow, ...abreast])
        plate(c, hull, section(k), s, s + 18, run, white, { lift: 0.9, rim: silver });
    for (const run of chine(k))
      for (const s of bow) plate(c, hull, section(k), s, s + 18, run, pearl, { lift: 0.9, rim: steel });
    pillar(
      c,
      [
        { z: 16.8, s0: 98, s1: 143, w: 39.4 },
        { z: 20.2, s0: 98, s1: 143, w: 37.1 },
      ],
      white,
      { roof: silver, round: 0.7 },
    );
  }
  if (module === 'Screen')
    // Four emitter masts canted out from the shoulders, a projector glowing
    // along the head of each.
    for (const side of sides)
      for (const s of [86, 156]) {
        const y = side * (s < 100 ? 25.5 : 23),
          z = deck(s) - 3;
        blade(
          c,
          [
            { lead: point(s + 7, y, z), trail: point(s - 7, y, z), thick: 2.4 },
            { lead: point(s + 2.5, y + side * 5, z + 13), trail: point(s - 5, y + side * 5, z + 13), thick: 1.1 },
          ],
          [0, 0.933, -side * 0.359],
          steel,
        );
        if (c.mid)
          tube(c, point(s + 4, y + side * 5.2, z + 13.6), point(s - 6.5, y + side * 5.2, z + 13.6), 0.85, ice, {
            glow: 1.7,
            seg: 6,
          });
      }
  if (module === 'Magazine')
    // A bank of missile cells each side of the after mount.
    for (const side of sides) {
      const y = side * 14,
        top = deck(88) + 1.6;
      slab(c, 62, 88, y, 11, deck(62) - 1, top, pearl, { round: 0.8, bevel: 1 });
      if (!c.mid) continue;
      b.box(at(75), y, top + 0.04, 23, 9.4, 0.12, navy);
      const cells = c.fine ? 6 : 3;
      for (let i = 0; i < cells; i++)
        for (const row of sides)
          b.box(
            at(75 + (i - (cells - 1) / 2) * (22.8 / cells)),
            y + row * 2.3,
            top + 0.14,
            22.8 / cells - 0.9,
            3.7,
            0.2,
            (i + (row > 0 ? 1 : 0)) % 4 === 0 ? amber : white,
          );
    }
  if (module === 'Decoys')
    // Launcher boxes on the shoulders abreast the citadel, firing outboard.
    for (const side of sides) {
      const y = side * 25.6;
      for (const s of c.mid ? [104, 120, 136] : [120]) {
        const half = c.mid ? 5 : 21;
        slab(c, s - half, s + half, y, 6.4, 11.4, 18.2, paint, { round: 0.8, bevel: 0.6 });
        if (!c.mid) continue;
        b.box(at(s), y, 18.24, 7, 4, 0.14, navy);
        for (const u of [-2.8, 0, 2.8])
          for (const z of c.fine ? [14, 16.3] : [15.2]) b.box(at(s + u), side * 28.84, z, 2, 0.3, 1.6, pit);
      }
    }
  if (module === 'Baffles')
    // A cowl round each bell, and slatted exhaust baffles over and under
    // each engine room.
    for (const y of engines) {
      turn(
        c,
        y,
        0,
        c.mid
          ? [
              [17, 11.6],
              [9, 12.3],
              [4.4, 11.8],
              [4.4, 11.25],
              [9, 11.7],
              [17, 11],
            ]
          : [
              [17, 11.6],
              [9, 12.3],
              [4.4, 11.6],
            ],
        shade(navy, -0.1),
        { seg: c.fine ? 24 : c.mid ? 12 : 8 },
      );
      if (c.mid)
        for (const rise of [1, -1]) {
          slab(c, 24, 54, y, 13, rise > 0 ? 14.6 : -18.8, rise > 0 ? 18.8 : -14.6, navy, { round: 0.9, bevel: 1.6 });
          if (c.fine) for (let i = 0; i < 6; i++) b.box(at(28.5 + i * 4.2), y, rise * 18.86, 2.4, 10.6, 0.3, slate);
        }
    }

  // Red to port and green to starboard on the tips of the raised radiators.
  const lights = sides.map((side) => beacon(c, 32.5, side * 49.5, 23, side > 0 ? red : green));
  return { engines, lights };
}
