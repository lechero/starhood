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
  turret,
  muzzles,
  nozzle,
  windows,
  type P2,
} from './kit';

// The Jung cruiser, the line warship of the fleet. No picture of it exists,
// so the shape is ours: a lean sibling of the battleship, built round two
// rail guns that lie along the fore deck. Everything is in thousandths of
// the length, measured from the rail muzzles.

// Station, half beam, deck and bottom of the fore hull. The belly below it
// is a keel of its own.
const fore = [
  [8, 35, 33, -4],
  [16, 37.5, 34, -5],
  [24, 39.5, 34.6, -7],
  [58, 43.5, 35.6, -30],
  [100, 45.5, 36.4, -34],
  [108, 45.8, 40, -34],
  [240, 46.6, 41, -34],
  [352, 47, 41.6, -34],
  [360, 47, 45.6, -34],
  [408, 47.4, 46.4, -35],
  [452, 63, 49, -38],
  [468, 65, 49.4, -38],
];
// A box with chamfered deck edges. The side stands upright down to the
// waterline, then draws in to the keel.
const box = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.72, bottom],
      [half, Math.max(bottom + 3, Math.min(-10, bottom + 22))],
      [half, top - 7],
      [half - 6, top],
    ]),
    2.2,
    3,
  );
// The flat that follows corner n of a filleted outline, as ring points.
const flat = (n: number, k = 3): [number, number] => [n * (k + 1) + k, (n + 1) * (k + 1)];
const rect = (w: number, h: number, round: number): P2[] =>
  fillet(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    round,
    2,
  );

// Station, half beam and bottom of the belly.
const belly = [
  [50, 14, -27],
  [62, 20, -34],
  [130, 30, -52],
  [150, 32, -60],
  [420, 32, -60],
  [452, 34, -62],
  [470, 34, -62],
];
const keel = ([, half, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.7, bottom],
      [half, bottom + Math.min(11, (-30 - bottom) * 0.5)],
      [half, -30],
    ]),
    2,
    3,
  );

// The two rail guns lie level along the fore deck, 8 either side of the
// centreline. Station, top and sill of the shroud over each barrel.
const rail = { y: 8, z: 43 };
const spine = [
  [60, 46.6, 32],
  [66, 49, 32],
  [100, 49, 33],
  [108, 49, 37],
  [352, 49, 38.6],
  [360, 49, 42.6],
  [444, 49, 43],
];
const shroud = ([, top, sill]: number[]) =>
  fillet(
    [
      [-5.6, sill],
      [5.6, sill],
      [5.6, top - 2.6],
      [3, top],
      [-3, top],
      [-5.6, top - 2.6],
    ],
    1,
    2,
  );
// The cheeks either side of the muzzles: station, outer edge and top.
const cheek = [
  [9, 27.6, 38.5],
  [20, 31.4, 44.6],
  [54, 36.4, 44.6],
  [72, 38, 40],
];
const bulwark =
  (side: number) =>
  ([, outer, top]: number[]) => {
    const port = fillet(
      [
        [14.2, 31],
        [outer, 31],
        [outer, top - 3.4],
        [outer - 3.4, top],
        [16.2, top],
        [14.2, top - 2],
      ],
      1,
      2,
    );
    return side > 0 ? port : port.map(([y, z]): P2 => [-y, z]).reverse();
  };

// The stern block: station, half beam, deck and bottom. The bottom climbs to
// the transom under the drives.
const aft = [
  [450, 63.5, 54, -50],
  [458, 70, 59.4, -62],
  [470, 74.5, 60.4, -70],
  [492, 76, 61, -86],
  [500, 76, 61.2, -88],
  [640, 76, 63.4, -88],
  [648, 76, 63.5, -86],
  [668, 76, 63.8, -74],
  [676, 76, 64, -72],
  [690, 76, 64, -72],
  [742, 86, 65, -71],
  [860, 86, 66, -64],
  [872, 86, 66, -58],
  [884, 85.6, 66, -38],
  [904, 84.6, 66, -5],
  [925, 83, 66, 30],
];
const quarter = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.64, bottom],
      [half, bottom + Math.min(30, (top - bottom) * 0.3)],
      [half, top - 9],
      [half - 8, top],
    ]),
    2.6,
    3,
  );
// Deckhouses: station, half beam and roof.
const bridge = [
  [546, 40.5, 79.5],
  [551, 44, 83],
  [680, 44, 83],
  [688, 41, 80],
];
const hump = [
  [684, 41, 76],
  [700, 49, 88],
  [716, 52, 95],
  [760, 52, 96.5],
  [925, 52, 98],
];
const house =
  (inset: number, sill: number, lift = 0, cut = 7) =>
  ([, half, top]: number[]) =>
    fillet(
      mirror([
        [half - inset, sill],
        [half - inset, top + lift - cut],
        [half - inset - cut, top + lift],
      ]),
      2,
      3,
    );
// The drive block overhangs the transom.
const head = [
  [914, 70, 99.5, 52],
  [922, 75.5, 108, 50],
  [940, 76, 107, 50],
  [962, 76, 105, 51],
  [992, 74, 100, 53],
];
const brow = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 4, bottom],
      [half, bottom + 6],
      [half, top - 12],
      [half - 11, top],
    ]),
    3,
    3,
  );

// A raised strip that follows an upright wall of a swept hull, on both sides.
function band(
  b: HullBuilder,
  knots: number[][],
  s0: number,
  s1: number,
  z0: number,
  z1: number,
  paint: number,
  o: { lift?: number; glow?: number; cap?: number } = {},
) {
  const lift = o.lift ?? 0.8;
  for (const side of sides)
    b.skin(
      stops(knots, 10, s0, s1).map((s) => {
        const half = ease(knots, s)[1];
        return ring(
          s,
          [
            [half - 0.6, z0],
            [half + lift, z0],
            [half + lift, z1],
            [half - 0.6, z1],
          ].map(([y, z]): P2 => [side * y, z]),
        );
      }),
      paint,
      o.cap ?? paint,
      o.glow,
    );
}

// A flat raised panel on any face: four corners as station, y and z, lifted
// along the face normal on the side that out points to.
function panel(b: HullBuilder, corners: number[][], out: number[], paint: number, lift = 0.3, rim = paint) {
  const feet = corners.map(([s, y, z]): Vec3 => [at(s), y * U, z * U]);
  const [a, c, d] = [feet[0], feet[1], feet[3]];
  const u = c.map((v, i) => v - a[i]),
    w = d.map((v, i) => v - a[i]);
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const sign = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1,
    length = Math.hypot(...n) || 1;
  const tops = feet.map((p): Vec3 => [0, 1, 2].map((i) => p[i] + (n[i] * sign * lift) / length) as Vec3);
  b.quad(tops[0], tops[1], tops[2], tops[3], paint);
  for (let i = 0; i < 4; i++) b.quad(tops[i], tops[(i + 1) % 4], feet[(i + 1) % 4], feet[i], rim);
}

// A square hatch lid on a deck, with a bevelled rim.
function lid(b: HullBuilder, s: number, y: number, z: number, w: number, h: number, paint: number) {
  const square = (inset: number, lift: number) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]): Vec3 => [at(s) + i * (w / 2 - inset) * U, (y + j * (w / 2 - inset)) * U, (z + lift) * U]);
  b.skin([square(0, 0), square(0, h * 0.6), square(0.6, h)], paint);
}

// One rail gun barrel from its shroud to the muzzle: a square barrel in a
// heavy shoe, with the slot between the rails open at the tip.
function barrel(b: HullBuilder, y: number) {
  b.skin(
    [
      ring(66, rect(5, 5.4, 0.9), y, rail.z),
      ring(15, rect(5, 5.4, 0.9), y, rail.z),
      ring(13, rect(6.8, 7.2, 1.2), y, rail.z),
      ring(1, rect(6.8, 7.2, 1.2), y, rail.z),
      ring(0, rect(6, 6.4, 1), y, rail.z),
      ring(0, rect(2.6, 4.6, 0.6), y, rail.z),
      ring(5, rect(2.2, 4.2, 0.5), y, rail.z),
    ],
    gun,
    pit,
  );
  slab(b, 17, 60, y, 1.8, rail.z + 2.4, rail.z + 3.3, ash, {
    round: 0.3,
    bevel: 0.6,
  });
}

// Three pairs of dorsal turrets: station, offset from the keel line and deck.
const dorsal = [
  [250, 27.2, 44.2],
  [500, 42, 61.2],
  [740, 27, 95.6],
];
const size = 13;
// The two rail guns and the forward pair of turrets bear on the bow.
export const cruiserMuzzles: Vec3[] = [
  ...sides.map((side): Vec3 => [at(0), side * rail.y * U, rail.z * U]),
  ...sides.flatMap((side) => muzzles(dorsal[0][0], side * dorsal[0][1], dorsal[0][2], size)),
];

export function cruiserGeometry() {
  const b = new HullBuilder();

  sweep(b, fore, box, lead, { step: 9, cap: gun });
  // Crimson along both deck edges, broken at the hull joints.
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [26, 98],
      [110, 166],
      [174, 228],
      [236, 296],
      [304, 350],
      [362, 446],
    ])
      plate(b, fore, box, from, to, flat(starboard ? 4 : 2), crimson, {
        lift: 0.5,
        cap: blood,
      });
    // The chin plate under the bow.
    plate(b, fore, box, 28, 100, flat(starboard ? 6 : 0), crimson, {
      lift: 0.45,
      cap: blood,
    });
  }
  // A long stripe and a rubbing strake on each side.
  band(b, fore, 112, 404, -8, -1.5, crimson);
  band(b, fore, 132, 336, 17, 21, ash);

  // The bow face: a recessed frame round two armored doors.
  slab(b, 6.8, 9.4, 0, 56, 0.5, 26.5, gun, { round: 3.4, bevel: 0.4 });
  slab(b, 6.4, 9, 0, 47, 4, 23, soot, { round: 2.6, bevel: 0.3 });
  for (const side of sides)
    slab(b, 5.6, 8.6, side * 11.2, 19.6, 6, 21, crimson, {
      round: 1.6,
      bevel: 0.5,
      cap: blood,
    });
  slab(b, 5.2, 8.4, 0, 2.2, 3.4, 23.6, gun, { round: 0.6, bevel: 0.3 });

  // The muzzles lie on a bed between two armored cheeks.
  slab(b, 9, 64, 0, 29.6, 31, 39.2, soot, { round: 1, bevel: 0.6 });
  for (const side of sides) {
    sweep(b, cheek, bulwark(side), lead, { step: 9, cap: gun });
    plate(b, cheek, bulwark(side), 23, 52, side > 0 ? [11, 12] : [5, 6], crimson, { lift: 0.4, cap: blood });
    barrel(b, side * rail.y);
    for (const s of [24, 46])
      slab(b, s, s + 4, side * rail.y, 8.4, 38.6, 41.6, gun, {
        round: 0.6,
        bevel: 0.5,
      });
  }

  // The shrouds over the barrels, clamped to the deck, with a trough between.
  for (const side of sides) {
    sweep(b, spine, shroud, lead, { y: side * rail.y, step: 16, cap: gun });
    for (const [from, to] of [
      [70, 97],
      [180, 226],
      [276, 346],
    ])
      plate(b, spine, shroud, from, to, [11, 12], crimson, {
        y: side * rail.y,
        lift: 0.4,
        cap: blood,
      });
    for (const s of [114, 172, 232, 270, 354, 386])
      slab(b, s - 2, s + 2, side * rail.y, 13, 36, 50, gun, {
        round: 1.4,
        bevel: 0.6,
      });
  }
  slab(b, 62, 444, 0, 6, 32, 45.2, soot, { round: 0.4, bevel: 0.5 });
  for (let s = 84; s < 440; s += 29) b.box(at(s), 0, 44 * U, 2.4 * U, 6.4 * U, 7.6 * U, gun);
  // The breech house, where the guns run into the stern block.
  pillar(
    b,
    [
      { z: 43, s0: 388, s1: 456, y: 0, w: 46 },
      { z: 52, s0: 396, s1: 456, y: 0, w: 42 },
      { z: 56.5, s0: 406, s1: 456, y: 0, w: 34 },
    ],
    ash,
    { cap: lead, round: 3 },
  );
  slab(b, 414, 446, 0, 22, 56, 57.6, crimson, { round: 1, bevel: 2 });

  // Deck joints, hatches either side of the guns, and the forward gun decks.
  const deck = (s: number) => ease(fore, s)[2];
  for (const s of [104, 170, 232, 300, 356]) {
    const half = ease(fore, s)[1];
    slab(b, s - 0.8, s + 0.8, 0, 2 * half - 14, deck(s) - 0.6, deck(s) + 0.8, gun, { round: 0.3, bevel: 0.2 });
    for (const side of sides)
      b.box(
        at(s),
        side * (half + 0.4) * U,
        (deck(s) - 19.4) * 0.5 * U,
        1.6 * U,
        1.5 * U,
        (deck(s) - 7.6 + 11.8) * U,
        gun,
      );
  }
  for (const side of sides) {
    for (const [s0, s1, w, paint] of [
      [118, 162, 22, crimson],
      [180, 222, 14, soot],
      [308, 346, 22, crimson],
      [368, 386, 18, soot],
    ]) {
      const top = deck((s0 + s1) / 2);
      slab(b, s0, s1, side * 27.2, w, top - 1, top + (paint === soot ? 2.2 : 1.6), paint, { round: 1.2, bevel: 2 });
    }
    slab(b, 231, 271, side * 27.2, 26, 39, 44.2, ash, { round: 2, bevel: 3 });
  }

  sweep(b, belly, keel, gun, { step: 9, cap: soot });
  for (const [from, to] of [
    [160, 262],
    [280, 404],
  ])
    for (const n of [0, 4])
      plate(b, belly, keel, from, to, flat(n), crimson, {
        lift: 0.45,
        cap: blood,
      });
  windows(b, belly, 166, 404, -41, 26, { size: 1.8, skip: 6 });
  for (const side of sides) turret(b, 236, side * 12, -60, 10, { normal: [0, -1] });
  slab(b, 292, 392, 0, 26, -61.2, -59.4, soot, { round: 0.8, bevel: 3 });
  for (const s of [162, 272, 410]) slab(b, s - 1, s + 1, 0, 45, -60.9, -59.3, gun, { round: 0.3, bevel: 0.3 });

  // The stern block, with crimson on its deck edges and its quarters.
  sweep(b, aft, quarter, lead, { step: 9, cap: gun });
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [470, 540],
      [552, 684],
      [750, 884],
      [892, 921],
    ])
      plate(b, aft, quarter, from, to, flat(starboard ? 4 : 2), crimson, {
        lift: 0.5,
        cap: blood,
      });
    plate(b, aft, quarter, 770, 884, flat(starboard ? 5 : 1), crimson, {
      lift: 0.5,
      cap: blood,
      step: 12,
    });
    plate(b, aft, quarter, 506, 636, flat(starboard ? 6 : 0), crimson, {
      lift: 0.45,
      cap: blood,
      step: 12,
    });
    plate(b, aft, quarter, 700, 760, flat(starboard ? 6 : 0), crimson, {
      lift: 0.45,
      cap: blood,
      step: 12,
    });
  }
  band(b, aft, 560, 736, -8, -1.5, crimson);
  band(b, aft, 562, 688, 10, 30, ash, { lift: 1.4 });
  windows(b, aft, 570, 680, 20, 16, { size: 2.2, y: 1.4 });
  windows(b, aft, 690, 760, -22, 10, { size: 1.8, skip: 6 });
  for (const side of sides) {
    // The hangar mouth, low on the flank.
    slab(b, 500, 552, side * 76.2, 1.6, -53, -23, crimson, {
      round: 1,
      bevel: 2,
    });
    slab(b, 504, 548, side * 76.6, 1.6, -49.5, -26.5, pit, {
      round: 0.8,
      bevel: 1.5,
    });
    for (let i = 0; i < 3; i++)
      slab(b, 509 + i * 14, 517 + i * 14, side * 77, 1.2, -47.5, -43, i === 1 ? lamp : flame, {
        round: 0.4,
        glow: 1.6,
      });
    slab(b, 506, 546, side * 77, 1.2, -30.6, -29, flame, {
      round: 0.3,
      glow: 1.4,
    });
    // Armor over the bay, and the frames either end of the gallery.
    slab(b, 478, 552, side * 76.3, 1.6, 6, 34, crimson, {
      round: 0.6,
      bevel: 4,
    });
    for (const s of [557, 693])
      slab(b, s - 1.2, s + 1.2, side * 76.2, 2, -52, 53, gun, {
        round: 0.4,
        bevel: 0.4,
      });
    slab(b, 566, 684, side * 76.2, 1.4, -50, -18, gun, {
      round: 0.8,
      bevel: 3,
    });
    turret(b, 604, side * 24, -88, 10, { normal: [0, -1] });
    // Strakes along the deep keel.
    slab(b, 506, 634, side * 41, 7, -89.6, -87.2, crimson, {
      round: 0.6,
      bevel: 3,
      cap: blood,
    });
  }
  windows(b, aft, 574, 678, -34, 14, { size: 1.8, skip: 6, y: 0.9 });
  slab(b, 516, 572, 0, 46, -89.4, -87.4, soot, { round: 1, bevel: 2 });
  for (const s of [640, 500]) slab(b, s - 1.5, s + 1.5, 0, 92, -89, -87, gun, { round: 0.4, bevel: 0.4 });
  plate(b, aft, quarter, 808, 852, flat(7), soot, {
    lift: 0.4,
    cap: gun,
    step: 12,
  });

  // The bridge house: one window band under a cornice.
  sweep(b, bridge, house(0, 60), lead, { step: 10, cap: gun });
  sweep(b, bridge, house(-2, 79.4, 1.2, 3.4), ash, {
    step: 10,
    cap: gun,
    from: 551,
    to: 680,
  });
  for (const side of sides) {
    slab(b, 556, 676, side * 44.3, 1.4, 68.5, 77, soot, {
      round: 0.8,
      bevel: 2,
    });
    for (let i = 0; i < 8; i++)
      slab(b, 562 + i * 14, 571.5 + i * 14, side * 44.9, 1.2, 70.2, 75.4, i === 5 ? flame : lamp, {
        round: 1,
        glow: 1.6,
      });
    slab(b, 555, 676, side * 44.4, 1.6, 62.4, 66, crimson, {
      round: 0.5,
      bevel: 3,
    });
    slab(b, 578, 640, side * 58, 16, 62, 64.6, crimson, {
      round: 1.2,
      bevel: 2,
    });
  }
  slab(b, 544.8, 547, 0, 62, 65, 72.4, soot, { round: 1, bevel: 0.4 });
  for (const y of [-24, -12, 0, 12, 24])
    slab(b, 544.2, 546.6, y, 8.4, 66.6, 70.8, y ? lamp : flame, {
      round: 0.8,
      bevel: 0.3,
      glow: 1.6,
    });
  slab(b, 562, 644, 0, 42, 83, 85.6, gun, { round: 1.4, bevel: 3 });
  slab(b, 600, 634, 0, 20, 85, 86.8, crimson, { round: 1, bevel: 2 });
  slab(b, 570, 590, 0, 24, 85, 87.2, soot, { round: 1, bevel: 2 });
  pillar(
    b,
    [
      { z: 83, s0: 650, s1: 676, y: 0, w: 18 },
      { z: 90, s0: 654, s1: 672, y: 0, w: 12 },
      { z: 93, s0: 657, s1: 669, y: 0, w: 8 },
    ],
    ash,
    { cap: soot },
  );
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 83, s0: 566, s1: 584, y: side * 31, w: 11 },
        { z: 86.6, s0: 568, s1: 582, y: side * 31, w: 8 },
      ],
      gun,
      { cap: soot },
    );
    slab(b, 600, 672, side * 34, 5, 83, 85.2, lead, { round: 0.8, bevel: 2 });
  }
  slab(b, 470, 532, 0, 30, 60, 63.4, ash, { round: 1.4, bevel: 3 });
  slab(b, 480, 522, 0, 18, 63, 64.6, crimson, { round: 1, bevel: 2 });

  // The hump, and the missile hatches along the shoulders beside it.
  sweep(b, hump, house(0, 62, 0, 8), lead, { step: 9, cap: gun });
  for (const n of [1, 3])
    plate(b, hump, house(0, 62, 0, 8), 722, 852, flat(n), crimson, {
      lift: 0.5,
      cap: blood,
    });
  windows(b, hump, 728, 850, 79, 16, { size: 2 });
  for (const side of sides)
    for (const y of [58.4, 67.6]) {
      slab(b, 749, 883, side * y, 8.6, 64, 66.5, soot, {
        round: 0.6,
        bevel: 1,
      });
      for (let i = 0; i < 14; i++) lid(b, 755.1 + i * 9.3, side * y, 66, 7.2, 1.5, crimson);
    }
  slab(b, 764, 850, 0, 34, 95.6, 99.6, ash, { round: 1.4, bevel: 4 });
  slab(b, 774, 842, 0, 14, 99, 100.8, soot, { round: 0.8, bevel: 3 });
  pillar(
    b,
    [
      { z: 96.6, s0: 858, s1: 914, y: 0, w: 40 },
      { z: 102, s0: 864, s1: 909, y: 0, w: 32 },
      { z: 106, s0: 870, s1: 904, y: 0, w: 23 },
    ],
    ash,
    { cap: soot },
  );
  slab(b, 878, 896, 0, 12, 105.6, 106.7, ember, { round: 1, glow: 1.3 });

  // Two fins, canted outboard.
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 95, s0: 858, s1: 922, y: side * 35, w: 14 },
        { z: 108, s0: 873, s1: 921, y: side * 38.2, w: 11.6 },
        { z: 120, s0: 888, s1: 918, y: side * 41.2, w: 9.6 },
        { z: 127.5, s0: 897, s1: 911, y: side * 43, w: 8.4 },
      ],
      lead,
      { cap: ash, round: 2.6 },
    );
    panel(
      b,
      [
        [881, side * 44.2, 109.4],
        [917, side * 44.2, 109.4],
        [914.5, side * 45.8, 119],
        [892.5, side * 45.8, 119],
      ],
      [0, side, 0],
      crimson,
      0.3,
      blood,
    );
    slab(b, 901, 907, side * 43, 2.2, 127.4, 128.3, ember, {
      round: 0.4,
      glow: 1.8,
    });
  }

  // The drive block, with four upright nozzles in two groups of two. Brackets
  // carry its overhang past the transom.
  slab(b, 898, 954, 0, 152, 26, 60, lead, { round: 5, bevel: 5 });
  sweep(b, head, brow, lead, { step: 9, cap: soot });
  for (const n of [2, 3, 4]) plate(b, head, brow, 926, 988, flat(n), crimson, { lift: 0.5, cap: blood });
  for (const side of sides) for (const y of [18.5, 48]) nozzle(b, 1000, side * y, 76.5, 27, 36, 13, ash);
  for (const y of [-64, -33, 0, 33, 64])
    pillar(
      b,
      [
        { z: 29, s0: 948, s1: 958, y, w: 7 },
        { z: 47, s0: 948, s1: 984, y, w: 7 },
        { z: 54, s0: 948, s1: 988, y, w: 7 },
      ],
      ash,
      { cap: gun, round: 1.2 },
    );
  slab(b, 978, 998.6, 0, 4.4, 55, 98.5, lead, { round: 1, bevel: 1.5 });

  // The transom: two armor doors either side of a spine.
  const rake = (s: number) => ease(aft, s)[3];
  for (const side of sides)
    panel(
      b,
      [
        [879, side * 9, rake(879)],
        [879, side * 47, rake(879)],
        [919, side * 47, rake(919)],
        [919, side * 9, rake(919)],
      ],
      [-1, 0, -1],
      crimson,
      0.4,
      blood,
    );
  panel(
    b,
    [
      [874, -3.4, rake(874)],
      [874, 3.4, rake(874)],
      [924, 3.4, rake(924)],
      [924, -3.4, rake(924)],
    ],
    [-1, 0, -1],
    gun,
    0.8,
  );

  // The keel fin, with a gun under its foot.
  pillar(
    b,
    [
      { z: -64, s0: 654, s1: 798, y: 0, w: 28 },
      { z: -100, s0: 680, s1: 782, y: 0, w: 23 },
      { z: -116, s0: 694, s1: 766, y: 0, w: 19 },
      { z: -124, s0: 702, s1: 754, y: 0, w: 17 },
    ],
    lead,
    { cap: gun, round: 3 },
  );
  for (const side of sides)
    panel(
      b,
      [
        [676, side * 13.1, -77],
        [786, side * 13.1, -77],
        [776, side * 11.7, -97],
        [686, side * 11.7, -97],
      ],
      [0, side, 0],
      crimson,
      0.3,
      blood,
    );
  turret(b, 728, 0, -124, 8.5, { normal: [0, -1] });

  for (const [s, y, z] of dorsal) for (const side of sides) turret(b, s, side * y, z, size);
  return b.geometry();
}
