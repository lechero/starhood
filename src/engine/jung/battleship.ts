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
  flame,
  lamp,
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

// The Jung dreadnought, our own design: a trident of three hulls. A deep
// spine carries the axe prow, the main battery and the command tower, and an
// armored outrigger rides on each side of it, joined by three wings.
// Everything is in thousandths of the length, measured from the bow.

// Station, half beam, crown and foot of the axe prow: a ram foot, then a
// stem raked back to the crown, then a ridge that fades into the spine.
const prow = [
  [0, 1.4, -68, -86],
  [12, 2.4, -65, -87],
  [22, 3.4, -60, -87],
  [27, 4, -44, -87],
  [46, 6.4, 8, -87],
  [66, 9, 52, -86],
  [74, 10, 60, -85],
  [106, 12, 60, -80],
  [150, 13, 48, -70],
  [190, 13, 40, -60],
];
// The prow is drawn about a line inside the ram foot.
const datum = -76;
// A blade with both edges bevelled to a narrow flat.
const axe = ([, half, top, bottom]: number[]) => {
  const bevel = Math.min(half * 1.5, (top - bottom) * 0.3);
  return fillet(
    mirror([
      [half * 0.3, bottom - datum],
      [half, bottom + bevel - datum],
      [half, top - bevel - datum],
      [half * 0.3, top - datum],
    ]),
    0.8,
    3,
  );
};

// Station, half beam, deck and keel of the spine hull.
const spine = [
  [72, 8.6, 40, -56],
  [86, 20, 42, -59],
  [110, 29, 44.5, -62],
  [180, 38, 47, -66],
  [300, 50, 50.5, -72],
  [450, 57, 56, -78],
  [900, 57, 56, -78],
  [950, 55, 54, -76],
];
// Flat keel, flared chine, upright belt, chamfered shoulder and flat deck.
const trunk = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.56, bottom],
      [half, bottom + Math.min(30, (top - bottom) * 0.26)],
      [half, top - 10],
      [half - 8, top],
    ]),
    3,
    3,
  );
// Ring points of the faces of the trunk, between their rounded corners.
const chine = (starboard: boolean): [number, number] => (starboard ? [27, 28] : [3, 4]);
const shoulder = (starboard: boolean): [number, number] => (starboard ? [19, 20] : [11, 12]);
const beam = (s: number) => ease(spine, s)[1];
const deck = (s: number) => ease(spine, s)[2];
const keel = (s: number) => ease(spine, s)[3];

// The drive block round the stern of the spine, squarer than the hull.
const collar = [
  [916, 57.6, 56.6, -78.6],
  [924, 60, 59, -81],
  [964, 60, 59, -81],
  [974, 57.5, 56.5, -78.5],
];
const casing = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 9, bottom],
      [half, bottom + 9],
      [half, top - 9],
      [half - 9, top],
    ]),
    2.4,
    3,
  );

// Each outrigger hull: its centre offset from the keel line, then station,
// half width, deck, bottom, the depth of the gun gallery in its flank, and
// how far the chisel bow is drawn inboard.
const berth = 93;
const floats = [
  [300, 17.5, 13, -24, 0, 7.5],
  [318, 22, 22, -38, 0, 3],
  [352, 25, 30, -50, 0, 0],
  [404, 25, 30, -50, 0, 0],
  [412, 25, 30, -50, 4, 0],
  [868, 25, 30, -50, 4, 0],
  [876, 25, 30, -50, 0, 0],
  [936, 25, 30, -50, 0, 0],
];
// The launch bay opens on the axis of the chisel bow.
const mouth = berth - 7.5;
const gallery = [-11, 2];
// The outline runs up the outer flank from the keel, across the deck and
// down the inner flank. Drawn in by an inset, it lines a bay.
const float =
  (side: number) =>
  ([, half, top, bottom, recess, inboard]: number[], inset = 0): P2[] => {
    const h = half - inset,
      t = top - inset,
      f = bottom + inset;
    const bilge = f + Math.min(16, (t - f) * 0.22),
      g0 = Math.max(gallery[0], bilge + 3),
      g1 = Math.min(gallery[1], t - 10),
      r = inset ? 0 : recess;
    const outline: P2[] = [
      [h * 0.62, f],
      [h, bilge],
      [h, g0 - 1.5],
      [h - r, g0],
      [h - r, g1],
      [h, g1 + 1.5],
      [h, t - 7],
      [h - 6, t],
      [6 - h, t],
      [-h, t - 7],
      [-h, bilge],
      [-h * 0.62, f],
    ];
    return fillet(
      outline.map(([y, z]): P2 => [side * (y - inboard), z]),
      2,
      3,
    );
  };
// Ring points of the faces of an outrigger.
const flank = {
  bilge: [3, 4],
  low: [7, 8],
  high: [23, 24],
  edge: [27, 28],
  deck: [31, 32],
  inner: [35, 36],
  keel: [47, 0],
} as const;

// The bridging wings: first and last station of each.
const wings = [
  [380, 450],
  [560, 660],
  [800, 900],
];

// The main battery on the centreline: station, barbette height and aim.
const battery = [
  [180, 58, 1],
  [250, 70, 1],
  [320, 82, 1],
  [720, 70, -1],
  [790, 58, -1],
];
const calibre = 16;
// The three forward turrets bear on the bow: six muzzles, in model units.
export const battleshipMuzzles: Vec3[] = battery.slice(0, 3).flatMap(([s, z]) => muzzles(s, 0, z, calibre));

// The tiers of the command tower: floor, roof, first and last station, width.
const tiers = [
  [54, 82, 516, 646, 86],
  [81, 106, 530, 638, 68],
  [105, 128, 544, 628, 52],
  [127, 147, 558, 616, 38],
];

// A raised strip on an upright wall. The wall gives its own offset from the
// keel line at each station, so the strip follows the beam.
function strake(
  b: HullBuilder,
  wall: (s: number) => number,
  s0: number,
  s1: number,
  z0: number,
  z1: number,
  paint: number,
  lift = 0.7,
  rim = paint,
) {
  const n = Math.max(1, Math.ceil((s1 - s0) / 8));
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const s = s0 + ((s1 - s0) * i) / n,
      y = wall(s),
      out = Math.sign(y);
    return [z0, z0 + 0.6, z1 - 0.6, z1].map((z, j): Vec3 => [at(s), (y + out * (j % 3 ? lift : -0.2)) * U, z * U]);
  });
  b.patch(
    rows.map((r) => [r[1], r[2]]),
    paint,
  );
  for (const j of [0, 2])
    b.patch(
      rows.map((r) => [r[j], r[j + 1]]),
      rim,
    );
  for (const r of [rows[0], rows[n]]) b.quad(r[0], r[1], r[2], r[3], rim);
}

// A wing skinned outboard through upright frames, each a rounded rectangle
// from s0 to s1 and z0 to z1 at its offset from the keel line.
type Frame = { y: number; s0: number; s1: number; z0: number; z1: number };
function strut(b: HullBuilder, frames: Frame[], side: number, paint: number, cap = paint, round = 3) {
  b.skin(
    frames.map(({ y, s0, s1, z0, z1 }) =>
      fillet(
        [
          [s0, z0],
          [s1, z0],
          [s1, z1],
          [s0, z1],
        ],
        round,
        2,
      ).map(([s, z]): Vec3 => [at(s), side * y * U, z * U]),
    ),
    paint,
    cap,
  );
}

// A deckhouse with upright walls and a chamfered roof edge. The shoulder is
// laid twice, so the edge between wall and chamfer stays crisp.
function house(
  b: HullBuilder,
  s0: number,
  s1: number,
  w: number,
  z0: number,
  z1: number,
  paint = lead,
  cap = ash,
  round = 4,
  chamfer = 3,
) {
  const level = (z: number, inset: number) => ({ z, s0: s0 + inset, s1: s1 - inset, y: 0, w: w - 2 * inset });
  pillar(b, [level(z0, 0), level(z1 - chamfer, 0), level(z1 - chamfer, 0), level(z1, chamfer)], paint, { cap, round });
}

// A band standing proud of a deckhouse all the way round.
function belt(b: HullBuilder, s0: number, s1: number, w: number, z0: number, z1: number, paint: number, round = 5) {
  pillar(
    b,
    [z0, z1].map((z) => ({ z, s0: s0 - 0.7, s1: s1 + 0.7, y: 0, w: w + 1.4 })),
    paint,
    { round },
  );
}

// A dark belt round a deckhouse with a row of lit windows on every face.
function glazing(b: HullBuilder, s0: number, s1: number, w: number, z: number, h: number, pitch = 6.5, round = 5) {
  belt(b, s0, s1, w, z - h / 2, z + h / 2, soot, round);
  const along = Math.max(2, Math.round((s1 - s0 - 14) / pitch)),
    across = Math.max(2, Math.round((w - 14) / pitch));
  for (const side of sides) lights(b, s0 + 7, s1 - 7, side * (w / 2 + 0.75), z, along, h * 0.5, flame, 6);
  for (const [s, face] of [
    [s0 - 0.7, 1],
    [s1 + 0.7, -1],
  ])
    for (let i = 0; i < across; i++) {
      if (i % 6 === 4) continue;
      const y = ((i + 0.5) / across - 0.5) * (w - 14);
      b.box(
        at(s) + face * 0.1 * U,
        y * U,
        z * U,
        0.7 * U,
        ((w - 14) / across) * 0.56 * U,
        h * 0.5 * U,
        i % 7 === 2 ? lamp : flame,
        1.7,
      );
    }
}

// A short barrel pointing outboard from the floor of the gun gallery.
function stub(b: HullBuilder, s: number, y: number, z: number, length: number, r = 1.5) {
  const out = Math.sign(y);
  const hoop = (d: number, radius: number): Vec3[] =>
    Array.from({ length: 10 }, (_, i): Vec3 => {
      const a = (i * Math.PI * 2) / 10;
      return [at(s) + radius * U * Math.cos(a), (y + out * d) * U, (z + radius * Math.sin(a)) * U];
    });
  b.skin(
    [
      hoop(0, r * 1.7),
      hoop(length * 0.3, r * 1.7),
      hoop(length * 0.36, r),
      hoop(length * 0.84, r),
      hoop(length * 0.86, r * 1.3),
      hoop(length, r * 1.3),
    ],
    gun,
    pit,
  );
}

export function battleshipGeometry() {
  const b = new HullBuilder();

  // The axe prow, with crimson on the ram foot, the stem and the ridge.
  b.skin(
    [...stops(prow.slice(0, 7), 3), ...stops(prow.slice(6), 8).slice(1)].map((s) =>
      ring(s, axe(ease(prow, s)), 0, datum),
    ),
    lead,
    crimson,
  );
  plate(b, prow, axe, 1, 74, [11, 20], crimson, { step: 3, lift: 0.45, cap: blood, z: datum });
  plate(b, prow, axe, 74, 130, [11, 20], crimson, { step: 8, lift: 0.45, cap: blood, z: datum });
  plate(b, prow, axe, 1, 70, [27, 4], crimson, { step: 3, lift: 0.45, cap: blood, z: datum });

  // The spine hull, with crimson along both deck edges, broken at the joints.
  b.skin(
    [...stops(spine.slice(0, 6), 8), 600, 750, ...stops(spine.slice(6), 8)].map((s) => ring(s, trunk(ease(spine, s)))),
    lead,
    gun,
  );
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [112, 150],
      [158, 212],
      [220, 284],
      [292, 352],
      [362, 444],
      [456, 554],
      [566, 654],
      [666, 794],
      [806, 894],
    ])
      plate(b, spine, trunk, from, to, shoulder(starboard), crimson, { lift: 0.5, cap: blood, step: 8 });
    for (const [from, to] of [
      [124, 204],
      [216, 292],
      [470, 552],
      [668, 792],
    ])
      plate(b, spine, trunk, from, to, chine(starboard), crimson, { lift: 0.45, cap: blood, step: 8 });
  }
  // The bow flanks ahead of the outriggers: an armor belt between two rows
  // of windows, over a light strake.
  for (const side of sides) {
    const wall = (s: number) => side * beam(s);
    for (const [from, to] of [
      [86, 110],
      [116, 172],
      [178, 234],
      [240, 294],
    ])
      strake(b, wall, from, to, -3, 13, crimson, 0.7, blood);
    strake(b, wall, 80, 296, -29, -26, ash, 0.6, gun);
    strake(b, (s) => side * ease(prow, s)[1], 40, 80, -29, -26, ash, 0.6, gun);
  }
  windows(b, spine, 118, 294, 24, 32, { size: 1.6 });
  windows(b, spine, 132, 294, -14, 28, { size: 1.3, skip: 4 });

  // Deck joints across the spine.
  for (const s of [122, 150, 216, 288, 356, 436, 516, 646, 760, 822])
    slab(b, s - 0.8, s + 0.8, 0, 2 * beam(s) - 17, deck(s) - 0.6, deck(s) + 0.8, gun, { round: 0.3, bevel: 0.2 });
  // The foredeck: a hatch either side of the ridge.
  for (const side of sides) {
    slab(b, 128, 146, side * 15, 14, 44, 46.8, crimson, { round: 1, bevel: 2 });
    slab(b, 108, 118, side * 13, 8, 43.4, 45.8, soot, { round: 0.8, bevel: 1.4 });
  }

  // Three barbette decks in steps, so each forward turret fires over the
  // one ahead of it.
  for (const [s0, s1, w, z0, z1] of [
    [154, 220, 48, 45, 58],
    [214, 292, 60, 46, 70],
    [286, 358, 70, 48, 82],
  ]) {
    house(b, s0, s1, w, z0, z1);
    // Armor on the face of each step.
    slab(b, s0 - 0.8, s0 + 1, 0, w - 14, z0 + 3.6, z1 - 4.4, crimson, { round: 1, bevel: 0.4 });
  }
  glazing(b, 214, 292, 60, 61, 4.4);
  glazing(b, 286, 358, 70, 72, 4.4);
  belt(b, 286, 358, 70, 56, 61, crimson);

  // The missile deck: four rows of hatches between the guns and the tower.
  house(b, 356, 519, 80, 50, 61, lead, ash, 4, 2);
  for (let i = 0; i < 8; i++)
    for (const y of [-27, -10, 10, 27]) {
      const s = 374 + i * 17.6;
      slab(b, s - 5.8, s + 5.8, y, 11.2, 61, 62.6, crimson, { round: 1, bevel: 1.2 });
    }
  for (const y of [-27, -10, 10, 27]) slab(b, 365, 507, y, 13.6, 60.2, 61.7, soot, { round: 1, bevel: 1 });
  slab(b, 362, 510, 0, 3.4, 60.6, 63, gun, { round: 0.6, bevel: 2 });

  // The command tower: four tiers, each with its window band.
  for (const [i, [z0, z1, s0, s1, w]] of tiers.entries()) {
    house(b, s0, s1, w, z0, z1, lead, ash, 3.5);
    glazing(b, s0, s1, w, z0 + (z1 - z0) * 0.58, i === 3 ? 6 : 4.6, i === 3 ? 5 : 6.5, 3.5);
  }
  belt(b, 516, 646, 86, 58, 63, crimson, 3.5);
  belt(b, 544, 628, 52, 107.6, 110.6, crimson, 3.5);
  // Buttresses lean in against its flanks, and a sensor array stands on the
  // after ledge of the third tier.
  for (const side of sides)
    for (const s of [548, 612])
      pillar(
        b,
        [
          { z: 54, s0: s - 6, s1: s + 6, y: side * 43, w: 9 },
          { z: 82, s0: s - 5, s1: s + 5, y: side * 40, w: 8 },
          { z: 103, s0: s - 3.4, s1: s + 3.4, y: side * 33, w: 5 },
        ],
        gun,
        { cap: crimson, round: 1.2 },
      );
  slab(b, 618.6, 621.4, 0, 30, 127, 138, soot, { round: 0.6, bevel: 0.6 });
  slab(b, 617.4, 622.6, 0, 6, 127, 133, gun, { round: 0.6, bevel: 0.6 });
  // Its crimson cap, a sensor house, and the mast with its one lamp.
  house(b, 561.4, 612.6, 32.8, 146.4, 150.6, crimson, crimson, 5, 1.8);
  slab(b, 572, 602, 0, 15, 150, 154, soot, { round: 1.4, bevel: 3 });
  pillar(
    b,
    [
      { z: 152, s0: 583, s1: 593, y: 0, w: 5 },
      { z: 166, s0: 585, s1: 591, y: 0, w: 3.2 },
      { z: 178, s0: 586.6, s1: 589.4, y: 0, w: 1.8 },
    ],
    gun,
    { round: 0.8 },
  );
  slab(b, 586.4, 589.6, 0, 26, 164, 165.4, gun, { round: 0.4, bevel: 0.4 });
  slab(b, 586.6, 589.4, 0, 2.6, 177.6, 180, ember, { round: 0.6, bevel: 0.4, glow: 1.8 });

  // The after house carries the upper aft turret. The lower one sits on the deck.
  house(b, 640, 754, 66, 54, 70);
  glazing(b, 646, 754, 66, 62, 4.4);
  slab(b, 654, 690, 0, 30, 69.4, 71.6, crimson, { round: 1.2, bevel: 2 });
  house(b, 764, 816, 48, 54, 58, lead, ash, 4, 1.6);
  // The engine deck between the vanes, with its vent louvres.
  house(b, 828, 914, 62, 54, 60, lead, ash, 4, 1.6);
  for (let i = 0; i < 6; i++) slab(b, 836 + i * 9, 841 + i * 9, 0, 42, 59.4, 61.2, soot, { round: 0.6, bevel: 1.4 });
  slab(b, 892, 908, 0, 34, 59.4, 61.6, crimson, { round: 1, bevel: 2 });

  // The drive block, plated in crimson above and below, and four nozzles.
  sweep(b, collar, casing, lead, { step: 8, cap: gun });
  plate(b, collar, casing, 928, 962, [11, 20], crimson, { lift: 0.5, cap: blood });
  plate(b, collar, casing, 928, 962, [27, 4], crimson, { lift: 0.5, cap: blood });
  for (const side of sides) {
    strake(b, () => side * 60, 930, 960, -44, 22, crimson, 0.7, blood);
    for (const z of [19, -41]) nozzle(b, 1000, side * 26, z, 46, 54, 30, ash);
  }

  // Four field vanes in an X round the drives, each with a lamp at its tip.
  for (const side of sides)
    for (const up of [1, -1]) {
      const root = up > 0 ? [46, 44] : [42, -58],
        lean = up > 0 ? [0.62, 0.78] : [0.66, -0.75],
        reach = up > 0 ? 80 : 70;
      const rib = (d: number, s0: number, s1: number, thick: number): Rib => {
        const y = side * (root[0] + lean[0] * d) * U,
          z = (root[1] + lean[1] * d) * U;
        return { lead: [at(s0), y, z], trail: [at(s1), y, z], thick: thick * U };
      };
      const across: Vec3 = [0, lean[1], -side * lean[0]];
      blade(b, [rib(0, 846, 952, 10), rib(reach, 928, 972, 3.4)], across, lead, crimson, 0.2);
      // A raised panel on each face.
      const panel = (t: number) => {
        const s0 = 846 + 82 * t,
          s1 = 952 + 20 * t;
        return rib(reach * t, s0 + (s1 - s0) * 0.34, s0 + (s1 - s0) * 0.9, 11.4 - 6.6 * t);
      };
      blade(b, [panel(0.2), panel(0.8)], across, crimson);
      const tip = rib(reach + 0.4, 950, 950, 0).lead;
      b.box(tip[0], tip[1], tip[2], 7 * U, 1.8 * U, 1.8 * U, ember, 1.8);
    }

  // Under the keel: a plank, crimson plates, shield domes and three turrets.
  slab(b, 456, 908, 0, 36, -81, -77, gun, { round: 1.2, bevel: 8 });
  for (const [from, to] of [
    [206, 300],
    [312, 440],
  ])
    plate(b, spine, trunk, from, to, [31, 0], crimson, { lift: 0.45, cap: blood, step: 8 });
  for (const s of [570, 610, 650])
    b.lathe(
      at(s),
      0,
      -80.8 * U,
      [
        [7.4 * U, 0],
        [7 * U, -1.6 * U],
        [5 * U, -4 * U],
        [2.4 * U, -5.4 * U],
        [0.02, -5.8 * U],
      ],
      ash,
    );
  for (const s of [254, 500, 730]) turret(b, s, 0, s < 456 ? keel(s) - 1 : -81, 9, { normal: [0, -1] });

  // The outrigger hulls.
  for (const side of sides) {
    const shape = float(side),
      y = side * berth,
      first = floats[0],
      last = floats.at(-1)!;
    const face = (n: readonly [number, number]) => n as [number, number];
    const armor = (from: number, to: number, n: readonly [number, number], lift = 0.5) =>
      plate(b, floats, shape, from, to, face(n), crimson, { y, lift, cap: blood, step: 8 });
    // The skin turns in at both ends: the launch bay at the bow, and at the
    // stern the well that holds the drive and the recovery bay. The lip
    // rings are laid twice to keep their edges crisp.
    const twice = (r: Vec3[]) => [r, r];
    b.skin(
      [
        ring(330, shape(first, 5.4), y),
        ...twice(ring(300.7, shape(first, 4), y)),
        ...twice(ring(300, shape(first, 1.2), y)),
        ring(301.4, shape(ease(floats, 301.4)), y),
        ...[...stops(floats.slice(0, 3), 6).slice(1), 404, 412, 868, 876].map((s) =>
          ring(s, shape(ease(floats, s)), y),
        ),
        ring(934.6, shape(last), y),
        ...twice(ring(936, shape(last, 1.2), y)),
        ...twice(ring(935.3, shape(last, 3.4), y)),
        ring(912, shape(last, 4.4), y),
      ],
      lead,
      pit,
    );
    const lining = (s0: number, s1: number, k: number[], i0: number, i1: number) =>
      b.patch(
        [
          [s0, i0],
          [s1, i1],
        ].map(([s, inset]) => {
          const r = ring(s, shape(k, inset), y);
          return [...r, r[0]];
        }),
        soot,
      );
    lining(300.9, 329.6, first, 4.15, 6.1);
    lining(935.1, 912.4, last, 3.55, 5.1);

    // The launch bay: a lit deck under a light bar.
    slab(b, 301.6, 331, side * mouth, 31, -17.6, -15, ash, { round: 0.4, bevel: 0.3 });
    for (const lane of [-7.5, -2.5, 2.5, 7.5])
      b.box(
        at(315),
        side * (mouth + lane) * U,
        -14.9 * U,
        22 * U,
        1 * U,
        0.5 * U,
        Math.abs(lane) > 5 ? flame : lamp,
        1.6,
      );
    b.box(at(309), side * mouth * U, 7.8 * U, 1.4 * U, 17 * U, 1 * U, lamp, 1.7);
    // The chisel bow is armored over the top and along both bilges.
    armor(303, 348, [flank.edge[0], flank.inner[1]]);
    armor(303, 348, flank.bilge);
    armor(303, 348, [43, 44]);

    // The deck: crimson stripes, raised plates, joints and four turrets.
    for (const [from, to] of [
      [356, 398],
      [406, 498],
      [506, 598],
      [606, 698],
      [706, 798],
      [806, 898],
      [906, 930],
    ]) {
      armor(from, to, flank.edge);
      for (const lane of [-13, 13])
        slab(b, from + 2, to - 2, side * (berth + lane), 4.4, 29.6, 30.9, crimson, { round: 0.3, bevel: 1.2 });
    }
    for (const s of [402, 502, 602, 702, 802, 902])
      slab(b, s - 0.8, s + 0.8, side * berth, 38, 29.4, 30.8, gun, { round: 0.3, bevel: 0.2 });
    for (const s of [452, 600, 760]) {
      slab(b, s - 26, s + 26, side * berth, 17, 29.4, 31.2, ash, { round: 1, bevel: 2.4 });
      slab(b, s - 14, s + 14, side * berth, 10, 30.4, 32, soot, { round: 0.8, bevel: 1.6 });
    }
    for (const [i, s] of [380, 520, 680, 840].entries()) {
      slab(b, s - 11, s + 11, side * berth, 22, 29.4, 31, gun, { round: 2, bevel: 2 });
      turret(b, s, side * berth, 30.8, 9, { aim: i < 2 ? 1 : -1 });
    }

    // The outer flank: a crimson stripe low on the side, and the broadside
    // battery of ten casemates in the gun gallery.
    const wall = () => side * (berth + 25);
    for (const [from, to] of [
      [360, 478],
      [486, 620],
      [628, 762],
      [770, 904],
    ])
      strake(b, wall, from, to, -29, -22, crimson, 0.7, blood);
    strake(b, wall, 356, 908, 19.4, 21.4, ash, 0.6, gun);
    for (let i = 0; i <= 10; i++) {
      const s = 412 + i * 45.6;
      slab(b, s - 7.6, s + 7.6, side * (berth + 23.3), 5.2, -12.8, 3.8, i % 5 ? ash : crimson, {
        round: 0.8,
        bevel: 1.6,
      });
      if (i === 10) break;
      slab(b, s + 7, s + 38.6, side * (berth + 21.4), 0.9, -10.4, 1.4, pit, { round: 0.5, bevel: 0.3 });
      slab(b, s + 17.8, s + 27.8, side * (berth + 21.9), 1.4, -8.4, -0.6, crimson, { round: 0.8, bevel: 0.6 });
      stub(b, s + 22.8, side * (berth + 21.4), -4.5, 5.4);
    }
    // The inner flank shows through the slots.
    for (const [from, to] of [
      [456, 554],
      [666, 794],
    ])
      armor(from, to, flank.inner);
    // Under each outrigger.
    for (const [from, to] of [
      [360, 470],
      [482, 640],
      [652, 800],
      [812, 920],
    ])
      armor(from, to, flank.keel, 0.45);
    for (const s of [520, 700]) slab(b, s - 24, s + 24, side * berth, 16, -51.4, -49.4, soot, { round: 1, bevel: 2 });

    // The drive, and the recovery bay under it with its doors drawn back.
    nozzle(b, 958, side * berth, 9, 36, 32, 44, ash);
    slab(b, 914, 935.6, side * berth, 42, -36, -33.4, ash, { round: 0.4, bevel: 0.3 });
    for (const lane of [-10, 0, 10])
      b.box(at(925), (y + lane) * U, -33.3 * U, 17 * U, 1 * U, 0.5 * U, lane ? flame : lamp, 1.6);
    b.box(at(928), y * U, -6 * U, 1.4 * U, 24 * U, 1.2 * U, lamp, 1.7);
    for (const door of sides)
      slab(b, 931, 933.4, side * berth + door * 18, 8, -34, -5, gun, { round: 0.6, bevel: 0.4 });
  }
  windows(b, floats, 420, 904, 11, 62, { size: 1.4, y: berth });

  // The bridging wings, each capped in crimson.
  for (const [s0, s1] of wings)
    for (const side of sides) {
      strut(
        b,
        [
          { y: 44, s0: s0 - 8, s1: s1 + 8, z0: -42, z1: 44 },
          { y: 56, s0: s0 - 5, s1: s1 + 5, z0: -38, z1: 41 },
          { y: 68.5, s0, s1, z0: -30, z1: 22 },
          { y: 80, s0, s1, z0: -30, z1: 22 },
        ],
        side,
        lead,
        gun,
      );
      strut(
        b,
        [
          { y: 58.4, s0: s0 + 2, s1: s1 - 2, z0: 30, z1: 38.2 },
          { y: 66.8, s0: s0 + 4.4, s1: s1 - 4.4, z0: 18, z1: 25.4 },
        ],
        side,
        crimson,
        blood,
        1.4,
      );
    }

  for (const [s, z, aim] of battery) turret(b, s, 0, z, calibre, { aim });
  return b.geometry();
}
