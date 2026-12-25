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
  plasma,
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
  windows,
  type Built,
  type Coat,
  type Ctx,
} from './kit';

// The Carrier, the Earth Navy's strike command ship. Three hulls abreast: the
// command hull under the tower, and a flight-deck hull on either side of it,
// joined to it by wing bridges. Each deck ends forward in an open launch bay,
// and the four bells close the three sterns.

// Station, half beam, deck and keel of the command hull.
const spine = [
  [18, 21.5, 11, -11],
  [28, 22.5, 11.8, -11.8],
  [58, 20.5, 12, -12],
  [96, 16.5, 12, -11.8],
  [150, 14, 11, -10.4],
  [196, 10, 8.4, -7.8],
  [224, 5.6, 5.2, -4.6],
  [236, 2.6, 2.8, -2.4],
];
const deck = (s: number) => ease(spine, s)[2],
  keel = (s: number) => ease(spine, s)[3];
// Flat keel, flared bilge, upright belt, chamfered shoulder and flat deck.
// Two marks on the belt bound the recognition band.
const band = [0.56, 0.66];
const section =
  (k: number) =>
  ([, half, top, bottom]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * 0.5, bottom],
        [half, bottom + h * 0.28],
        [half, bottom + h * band[0], 0],
        [half, bottom + h * band[1], 0],
        [half, top - h * 0.2],
        [half * 0.64, top],
      ]),
      Math.min(2.6, half * 0.34),
      k,
    );
  };

// Station, half width, deck and keel of a flight-deck hull about its own
// axis. The engine room stands a little proud of the deck it closes.
const axis = 38,
  flight = 8.6;
const flank = [
  [18, 12.8, 10.2, -10.4],
  [30, 14, 10.8, -10.8],
  [38, 14, 10.25, -10.5],
  [46, 14, 9.15, -10.1],
  [54, 14, flight, -9.8],
  [150, 14, flight, -9.2],
  [196, 14, flight, -7.4],
];
// A broad flat deck over upright walls. A mark on each wall tops the paint
// band above the chine, and a mark on each side of the deck bounds the
// stripe along its edge.
const stripe = 0.7,
  waist = 8.2;
const lane =
  (k: number) =>
  ([, half, top, bottom]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * 0.58, bottom],
        [half, bottom + h * 0.36],
        [half, top - waist, 0],
        [half, top - h * 0.14],
        [half * 0.9, top, 0.8],
        [half * stripe, top, 0],
      ]),
      2,
      k,
    );
  };

// A strike drone: a lifting dart with a lit drive and canted fins, set down
// on a deck with its nose along the heading.
function drone(c: Ctx, s: number, y: number, z: number, heading: number) {
  const cos = Math.cos(heading),
    sin = Math.sin(heading);
  const place = (u: number, v: number, w: number): Vec3 => [at(s) + u * cos - v * sin, y + u * sin + v * cos, z + w];
  // Distance ahead of the centre, half span and depth of each frame.
  const frames = c.fine
    ? [
        [4.8, 0, 0],
        [3.3, 0.75, 0.6],
        [0.8, 1.9, 1],
        [-2.2, 3.7, 0.9],
        [-3.8, 4.3, 0.42],
      ]
    : [
        [4.8, 0, 0],
        [1.2, 1.7, 0.95],
        [-3.8, 4.3, 0.45],
      ];
  const lens = c.fine
    ? [
        [1, 0],
        [0.7, 0.72],
        [0.28, 1],
        [-0.28, 1],
        [-0.7, 0.72],
        [-1, 0],
        [-0.55, -0.5],
        [0.55, -0.5],
      ]
    : [
        [1, 0],
        [0.4, 1],
        [-0.4, 1],
        [-1, 0],
        [-0.5, -0.5],
        [0.5, -0.5],
      ];
  const rings = frames.map(([u, span, depth]) => lens.map(([v, w]) => place(u, v * span, w * depth)));
  c.b.shell(rings, (j) => (j === frames.length - 2 ? c.paint : white));
  if (!c.mid) return;
  cap(c, rings.at(-1)!, carbon);
  c.b.quad(
    place(-3.84, -1.1, -0.08),
    place(-3.84, 1.1, -0.08),
    place(-3.84, 1.1, 0.3),
    place(-3.84, -1.1, 0.3),
    plasma,
    1.9,
  );
  for (const e of sides)
    c.b.quad(
      place(-1.4, e * 2.3, 0.6),
      place(-3.7, e * 2.9, 0.3),
      place(-4.4, e * 3.4, 2.2),
      place(-3.4, e * 3.2, 2.2),
      c.paint,
    );
  if (c.fine)
    spin(
      c,
      s + 1.9 * cos,
      y + 1.9 * sin,
      z + 0.62,
      [
        [0.62, 0],
        [0.5, 0.4],
        [0, 0.58],
      ],
      glass,
      { seg: 8, glow: 0.42 },
    );
}

export function carrier(c: Ctx): Built {
  const { b, paint, battery, module } = c;
  const engines = [-38, -13, 13, 38];
  // Points to a corner of the command hull and of a flight-deck hull, and the
  // spacing of their sections. The deck hulls are straight, so theirs is wide.
  const k = c.fine ? 4 : c.mid ? 2 : 1,
    kf = c.fine ? 3 : c.mid ? 2 : 1,
    seg = c.fine ? 16 : c.mid ? 10 : 6,
    step = c.fine ? 6 : c.mid ? 14 : 60,
    run = c.fine ? 12 : c.mid ? 24 : 200;
  const tarmac = shade(slate, -0.22);
  // A flat mark painted on a deck: one face, lifted clear of the plating.
  const mark = (s0: number, s1: number, y0: number, y1: number, z: number, tone: number, glow = 0) =>
    b.quad(point(s0, y0, z), point(s1, y0, z), point(s1, y1, z), point(s0, y1, z), tone, glow);

  // The command hull: pale above the belt, dark frames below it and the
  // operator's band along the belt.
  const livery: Coat = (s, y, z) => {
    const [, half, top, bottom] = ease(spine, s),
      f = (z - bottom) / (top - bottom);
    if (s < 24) return slate;
    // The deck and the keel are the two cells that span the centreline.
    if (Math.abs(y) < half * 0.2) return z > 0 ? shade(slate, 0.12) : navy;
    if (Math.abs(y) > half * 0.97 && f > band[0] && f < band[1]) return s > 66 && s < 210 ? paint : steel;
    if (f < 0.3) return slate;
    return f < band[0] ? silver : pearl;
  };
  const shell = sweep(c, spine, section(k), livery, { step });
  cap(c, shell[0], carbon);
  cap(c, shell.at(-1)!, pearl, 0, c.mid ? 1.8 : 0);
  // A collar of paint behind the nose.
  if (c.mid) plate(c, spine, section(k), 218.5, 223.5, [2 * k + 2, 6 * k + 9], paint, { lift: 0.14, step });

  // The flight-deck hulls: a dark deck between two paint stripes, from the
  // engine room to the launch bay at its head.
  const decking =
    (side: number): Coat =>
    (s, y, z) => {
      const [, half, top, bottom] = ease(flank, s),
        f = (z - bottom) / (top - bottom);
      if (s < 25) return slate;
      if (Math.abs(y) < half * 0.2) return z < 0 ? navy : s < 54 ? shade(slate, 0.12) : tarmac;
      if (z > top - 0.25) return s < 54 ? shade(slate, 0.12) : paint;
      if (f < 0.34) return slate;
      if (side * y > half * 0.97 && z < top - waist) return s > 58 && s < 190 ? paint : steel;
      return f > 0.9 ? white : f > 0.46 ? pearl : silver;
    };
  // The chart symbol leaves out the knots that only shape the ramp.
  const lines = c.mid ? flank : [flank[0], flank[1], flank[4], flank[6]];
  const [, , roof, floor] = flank.at(-1)!,
    mid = (roof + floor) / 2 + 0.5;
  for (const side of sides) {
    const y = side * axis;
    const hull = sweep(c, lines, lane(kf), decking(side), { y, step: run });
    cap(c, hull[0], carbon);
    // The bay: a rounded frame, a lit rim and a dark tunnel back into the hull.
    const edge = hull.at(-1)!;
    const inset = (ds: number, sy: number, sz: number) =>
      edge.map(([x, v, w]): Vec3 => [x + ds, y + (v - y) * sy, mid + (w - mid) * sz]);
    const mouth = inset(0.8, 0.86, 0.62),
      rim = inset(-0.7, 0.8, 0.55);
    b.shell(c.fine ? [edge, inset(1.2, 0.96, 0.93), mouth] : [edge, mouth], silver);
    b.shell([mouth, rim], ice, { glow: 1.7 });
    if (c.fine) {
      const back = inset(-24, 0.76, 0.5);
      b.shell([rim, back], pit);
      cap(c, back, carbon);
    } else cap(c, rim, pit);
    if (c.fine) {
      b.box(at(197.1), y, 7, 0.4, 15, 1.3, paint);
      for (const s of [180, 186, 192])
        for (const v of sides) b.box(at(s), y + v * 4.2, -3.44 + (195.3 - s) * 0.018, 2, 0.5, 0.2, amber, 1.5);
    }

    // The wing bridges, their roots in the command hull, and the web
    // between the engine rooms.
    blade(
      c,
      [
        { lead: point(108, side * 13, -2), trail: point(52, side * 18, -2), thick: 6.4 },
        { lead: point(100, side * 29, -2), trail: point(60, side * 29, -2), thick: 5.2 },
      ],
      [0, 0, 1],
      steel,
      paint,
      0.08,
    );
    blade(
      c,
      [
        { lead: point(182, side * 8, -2), trail: point(132, side * 13, -2), thick: 6.2 },
        { lead: point(172, side * 29, -2), trail: point(140, side * 29, -2), thick: 5 },
      ],
      [0, 0, 1],
      steel,
      paint,
      0.08,
    );
    if (c.mid) slab(c, 21, 56, side * 23, 6, -6, 4.5, navy, { round: 1.2, bevel: c.fine ? 1 : 0 });
    // A spar along the crown of each bridge and a trunk between the two.
    if (c.fine) {
      tube(c, point(84.5, side * 15.1, 1.2), point(83.2, side * 29, 0.6), 0.55, pearl, { seg: 8 });
      tube(c, point(161, side * 10.1, 1.1), point(158.6, side * 29, 0.5), 0.55, pearl, { seg: 8 });
      tube(c, point(120, side * 13, 1.6), point(120, side * 26, 1.6), 0.8, silver, { seg: 8 });
    }
  }
  for (const y of engines) bell(c, y, 11, { root: 25 });

  // The command tower: a glazed gallery under a glazed bridge, each stepped
  // in from the house below, and a deckhouse abaft it.
  pillar(
    c,
    [
      { z: 10.4, s0: 92, s1: 146, w: 16.6 },
      { z: 14.6, s0: 93.2, s1: 144, w: 15.8 },
      { z: 17.6, s0: 94.6, s1: 141, w: 14.6 },
      { z: 18.8, s0: 96.4, s1: 138.4, w: 13 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? pearl : silver),
    { roof: pearl, glow: glazed(1) },
  );
  pillar(
    c,
    [
      { z: 18.6, s0: 97.5, s1: 130, w: 11.6 },
      { z: 20.8, s0: 98.2, s1: 128.6, w: 11 },
      { z: 23.6, s0: 99.4, s1: 126, w: 10 },
      { z: 25.4, s0: 101.4, s1: 122.4, w: 8.2 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? paint : pearl),
    { roof: pearl, glow: glazed(1) },
  );
  pillar(
    c,
    [
      { z: 10.6, s0: 62, s1: 94, w: 13.6 },
      { z: 12.9, s0: 63.2, s1: 94, w: 12.6 },
      { z: 13.7, s0: 65, s1: 94, w: 10.8 },
    ],
    (level) => (level ? pearl : silver),
    { roof: pearl },
  );
  // The mast and its yard, the radar array and the domes.
  tube(c, point(104, 0, 25.2), point(104, 0, 32.6), 0.55, silver, { r2: 0.32 });
  if (c.mid) {
    blade(
      c,
      [
        { lead: point(115, -4.4, 30.6), trail: point(115, -4.4, 27), thick: 0.9 },
        { lead: point(115, 4.4, 30.6), trail: point(115, 4.4, 27), thick: 0.9 },
      ],
      [1, 0, 0],
      white,
    );
    tube(c, point(115, 0, 25.2), point(115, 0, 28), 0.6, steel);
    spin(
      c,
      134.4,
      0,
      18.7,
      [
        [2.7, 0],
        [2.6, 1.3],
        [1.9, 2.5],
        [0.9, 3.1],
        [0, 3.2],
      ],
      white,
      { seg },
    );
    spin(
      c,
      74,
      0,
      13.6,
      [
        [3.2, 0],
        [3.1, 1.6],
        [2.3, 3],
        [1.1, 3.7],
        [0, 3.8],
      ],
      white,
      { seg },
    );
    beacon(c, 104, 0, 33, white, 0.7);
  }
  if (c.fine) {
    slab(c, 103.4, 104.6, 0, 9, 29.2, 30, white, { round: 0.3, bevel: 0.2 });
    tube(c, point(67.5, 0, 13.5), point(67.5, 0, 21.5), 0.34, silver, { r2: 0.16, seg: 6 });
    for (const y of [-3, 0, 3]) b.box(at(115.4), y, 28.8, 0.4, 0.5, 2.6, slate);
    spin(
      c,
      108.5,
      2.2,
      25.3,
      [
        [1.1, 0],
        [1, 0.8],
        [0.5, 1.3],
        [0, 1.4],
      ],
      white,
      { seg: 10 },
    );
    for (const side of sides) {
      b.box(at(84), side * 3, 13.8, 5, 2.4, 0.3, slate);
      b.box(at(136), side * 5, 18.9, 2.4, 1.6, 0.5, slate);
    }
  }

  // Conduits down the centreline fore and aft, a sensor dome on the
  // foredeck, and the galleries along the belt and the outer walls.
  if (c.mid) {
    tube(c, point(145, 0, deck(145) + 0.2), point(206, 0, deck(206) + 0.2), 1.5, pearl, { r2: 1 });
    tube(c, point(27, 0, deck(27)), point(63, 0, deck(63)), 1.2, pearl);
    spin(
      c,
      213,
      0,
      deck(213) - 0.2,
      [
        [1.9, 0],
        [1.8, 0.9],
        [1.2, 1.7],
        [0, 2],
      ],
      white,
      { seg },
    );
  }
  windows(c, (s) => ease(spine, s)[1], 66, 166, 4.6, 26, { size: 0.9 });
  if (c.fine) {
    windows(c, () => axis + 14, 78, 170, 2.8, 20, { size: 0.9, skip: 4 });
    for (const side of sides) {
      for (const s of [156, 168, 180, 192]) b.box(at(s), side * 3.6, deck(s) + 0.05, 5, 2.2, 0.3, navy);
      for (const s of [35, 45, 55]) b.box(at(s), side * 7, deck(s) + 0.05, 6, 5, 0.3, navy);
    }
  }

  // The deck markings: threshold bars, a centreline, touchdown bars in the
  // operator's paint and a row of lights down each stripe.
  if (c.fine)
    for (const side of sides) {
      const y = side * axis,
        z = flight + 0.07;
      for (const v of [-8, -4.8, -1.6, 1.6, 4.8, 8]) mark(57, 65, y + v - 0.6, y + v + 0.6, z, white);
      for (let s = 104; s < 186; s += 14) mark(s, s + 7, y - 0.4, y + 0.4, z, white);
      for (const s of [100, 148]) for (const v of sides) mark(s, s + 2.2, y + v * 2.4, y + v * 8.6, z, paint);
      mark(190.4, 192, y - 9.4, y + 9.4, z, amber, 0.7);
      for (let s = 60; s < 194; s += 8)
        for (const v of sides) mark(s - 0.5, s + 0.5, y + v * 10.5, y + v * 11.1, z, ice, 1.5);
      // A grille over each engine room, and the recovery doors under the keel.
      b.box(at(27), y, 10.72, 7, 12, 0.4, navy);
      for (const s of [66, 100, 134]) {
        const z0 = ease(flank, s)[3] - 0.07,
          z1 = ease(flank, s + 28)[3] - 0.07;
        const door = (inset: number, drop: number, tone: number) =>
          b.quad(
            point(s + inset, y - 5.6 + inset, z0 - drop),
            point(s + 28 - inset, y - 5.6 + inset, z1 - drop),
            point(s + 28 - inset, y + 5.6 - inset, z1 - drop),
            point(s + inset, y + 5.6 - inset, z0 - drop),
            tone,
          );
        door(0, 0, steel);
        door(0.8, 0.04, carbon);
        b.box(at(s + 2.2), y, z0 - 0.1, 1, 7, 0.16, amber, 0.7);
      }
    }
  // The class code on the port deck and launch chevrons on the starboard one.
  if (c.fine) {
    b.box(at(86), axis, flight + 0.06, 22, 15, 0.1, navy);
    stencil(c, 'CV', 86, axis, flight + 0.14, 12);
    for (const s of [78, 87])
      for (const v of sides)
        b.quad(
          point(s, -axis + v * 8.4, flight + 0.07),
          point(s + 3, -axis + v * 8.4, flight + 0.07),
          point(s + 10, -axis, flight + 0.07),
          point(s + 7, -axis, flight + 0.07),
          paint,
        );
  }

  // Point defence: a mount at each end of each deck's outer edge and two
  // under the keel.
  if (c.mid)
    for (const side of sides) {
      turret(c, 72, side * (axis + 9.6), flight - 0.1, 2.4, { aim: -1, reach: 1.5 });
      turret(c, 184, side * (axis + 9.6), flight - 0.1, 2.4, { reach: 1.5 });
    }
  if (c.fine) {
    turret(c, 50, 0, keel(50) + 0.2, 2.5, { normal: [0, -1], aim: -1, reach: 1.5, paint: steel, trim: navy });
    turret(c, 176, 0, keel(176) + 0.2, 2.5, { normal: [0, -1], reach: 1.5, paint: steel, trim: navy });
  }
  // The keel fairing and the sensor blister under the bow.
  if (c.mid) slab(c, 64, 132, 0, 9, -13.4, -10.6, slate, { round: 1.2, bevel: c.fine ? 2.6 : 0 });
  if (c.mid)
    spin(
      c,
      206,
      0,
      keel(206) + 0.3,
      [
        [2.8, 0],
        [2.6, -1.2],
        [1.5, -2.1],
        [0, -2.4],
      ],
      navy,
      { seg },
    );
  if (c.fine) for (let i = 0; i < 6; i++) b.box(at(72 + i * 10.4), 0, -13.5, 6, 3.6, 0.3, i === 3 ? paint : navy);

  // The strike wings: a drone on each catapult and two more parked abaft
  // it, the rails running to the head of the deck.
  if (battery === 'drone')
    for (const side of sides) {
      const y = side * axis;
      if (c.mid)
        for (const v of sides)
          slab(c, 146, 195.4, y + v * 1.5, 0.8, flight - 0.2, flight + 0.5, steel, { round: 0.2, bevel: 0 });
      if (c.fine) slab(c, 155.4, 156.6, y, 9, flight - 0.2, flight + 2.6, navy, { round: 0.3, bevel: 0.3 });
      drone(c, 166, y, flight + 1.05, 0);
      for (const s of [112, 134]) drone(c, s, y - side * 4.4, flight + 0.6, side * 0.5);
    }

  // The fitted module, on the after deck, the wing bridges or the hulls.
  const after = deck(44);
  if (module === 'Plating')
    for (const starboard of [false, true]) {
      // The command hull from the band to the deck edge, and the outer wall
      // of each deck hull above its own band.
      const upper: [number, number] = starboard ? [5 * k + 6, 6 * k + 8] : [2 * k + 3, 3 * k + 5],
        wall: [number, number] = starboard ? [5 * kf + 7, 6 * kf + 9] : [2 * kf + 2, 3 * kf + 4];
      plate(c, spine, section(k), 68, 190, upper, white, { lift: 0.7, rim: silver, step });
      plate(c, lines, lane(kf), 62, 178, wall, white, {
        lift: 0.7,
        rim: silver,
        step: run,
        y: starboard ? -axis : axis,
      });
    }
  if (module === 'Screen')
    for (const side of sides) {
      // An emitter mast a side on the after deck and a projector on each
      // wing bridge.
      blade(
        c,
        [
          { lead: point(56, side * 8.5, after - 0.4), trail: point(38, side * 8.5, after - 0.4), thick: 1.8 },
          { lead: point(45, side * 8.5, after + 10), trail: point(36, side * 8.5, after + 10), thick: 1 },
        ],
        [0, 1, 0],
        steel,
      );
      tube(c, point(48, side * 8.5, after + 10.5), point(33, side * 8.5, after + 10.5), 0.9, ice, {
        glow: 1.7,
        seg: 8,
      });
      for (const [s, y, z] of [
        [83.9, 20.8, 0.85],
        [159.8, 19, 0.7],
      ]) {
        if (c.fine)
          spin(
            c,
            s,
            side * y,
            z,
            [
              [2.7, -0.5],
              [2.7, 0.5],
              [2.1, 0.8],
            ],
            slate,
            { seg },
          );
        spin(
          c,
          s,
          side * y,
          z,
          [
            [2, 0],
            [2, 0.9],
            [1.8, 1.9],
            [1.1, 2.8],
            [0, 3.1],
          ],
          ice,
          { seg, glow: 1.7 },
        );
      }
    }
  if (module === 'Magazine')
    for (const side of sides) {
      // A block of missile cells a side, their lids in two rows.
      const y = side * 7;
      slab(c, 29, 59, y, 9.6, after - 0.4, after + 2, pearl, { round: 0.7, bevel: 1 });
      if (c.mid)
        for (let i = 0; i < (c.fine ? 6 : 3); i++)
          for (const v of [-2.2, 2.2])
            b.box(
              at(c.fine ? 33 + i * 4.4 : 35 + i * 9),
              y + v,
              after + 2.06,
              3.2,
              3.2,
              0.3,
              i % 3 === 1 ? amber : navy,
            );
    }
  if (module === 'Decoys')
    for (const side of sides)
      for (const s of [34, 51]) {
        // Launcher boxes in the operator's paint, four mouths to each.
        const y = side * 8;
        slab(c, s - 4.5, s + 4.5, y, 7.4, after - 0.4, after + 4.2, paint, { round: 0.8, bevel: 0.7 });
        if (c.mid)
          for (const u of [-2.1, 2.1])
            for (const v of [-1.7, 1.7]) b.box(at(s + u), y + v, after + 4.26, 2.6, 2.2, 0.2, pit);
      }
  if (module === 'Baffles') {
    // A cowl round each bell and slatted baffles over the engine rooms.
    for (const y of engines)
      turn(
        c,
        y,
        0,
        c.fine
          ? [
              [17.8, 10.4],
              [15, 11.9],
              [10, 12.3],
              [5.4, 12],
              [5.4, 11.3],
              [10, 11.5],
              [15, 11.2],
            ]
          : [
              [17.8, 10.4],
              [10, 12.3],
              [5.4, 12],
              [5.4, 11.3],
            ],
        shade(navy, -0.1),
        { seg: c.fine ? 24 : c.mid ? 12 : 8 },
      );
    for (const side of sides) {
      if (c.mid)
        slab(c, 27, 60, side * 7, 10.4, after - 0.4, after + 1.9, navy, { round: 0.8, bevel: c.fine ? 1.4 : 0 });
      slab(c, 21.5, 40, side * axis, 17, 9.9, 12.3, navy, { round: 0.8, bevel: c.fine ? 1.4 : 0 });
      if (c.fine) {
        for (let i = 0; i < 6; i++) b.box(at(31 + i * 5), side * 7, after + 2, 2.6, 8.4, 0.24, slate);
        for (let i = 0; i < 4; i++) b.box(at(24.5 + i * 4.2), side * axis, 12.4, 2.2, 14.6, 0.24, slate);
      }
    }
  }

  // Red to port and green to starboard on the outer walls, by the bays.
  const lights = sides.map((side) => beacon(c, 186, side * (axis + 14.3), 3, side > 0 ? red : green));
  return { engines, lights };
}
