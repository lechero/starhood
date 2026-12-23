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
  sweep,
  plate,
  slab,
  pillar,
  turret,
  muzzles,
  nozzle,
  windows,
} from './kit';

// The Jung troopship. No picture of it exists, so the shape is ours: a deep,
// slab-sided transport from the battleship's yards, with two tiers of
// drop-shuttle bays down each flank and docking collars to join two hulls.
// Everything is in thousandths of the length, measured from the lip of the
// bow docking ring.

// The decks step up toward the stern, over a flat keel.
const fore = 100,
  aft = 110,
  poop = 120,
  floor = -130;
// Station, half beam, deck, bottom and the depth of the bay gallery cut into
// each flank.
const hull = [
  [6, 98, 75, -38, 0],
  [9, 101.5, 77.5, -41, 0],
  [40, 116, 87.5, -66, 0],
  [76, 134, 98.6, -96, 0],
  [84, 138, fore, -103, 0],
  [104, 138, fore, -119, 0],
  [122, 138, fore, -128.6, 0],
  [130, 138, fore, floor, 0],
  [146, 138, fore, floor, 0],
  [150, 138, fore, floor, 10],
  [440, 138, fore, floor, 10],
  [444, 138, fore, floor, 0],
  [450, 138, aft, floor, 0],
  [530, 138, aft, floor, 0],
  [534, 138, aft, floor, 10],
  [824, 138, aft, floor, 10],
  [828, 138, aft, floor, 0],
  [832, 138, aft, floor, 0],
  [838, 138, poop, floor, 0],
  [884, 138, poop, floor, 0],
  [932, 136, poop, -96, 0],
];
// The gallery runs between a sill and a lintel on the upright wall.
const sill = -66,
  lintel = 26,
  edge = 14;
// A box with chamfered deck edges and a flared chine. Where the gallery is
// cut, the wall steps in between the sill and the lintel.
const body = ([, half, top, bottom, cut]: number[]) => {
  const chine = bottom + Math.min(26, (top - bottom) * 0.26),
    shoulder = top - edge,
    low = Math.min(Math.max(sill, chine + 3), shoulder - 14),
    high = Math.max(Math.min(lintel, shoulder - 3), low + 8),
    ledge = Math.max(cut * 0.4, 1.5);
  return fillet(
    mirror([
      [half * 0.7, bottom],
      [half, chine],
      [half, low],
      [half - cut, low + ledge],
      [half - cut, high - ledge],
      [half, high],
      [half, shoulder],
      [half - edge, top],
    ]),
    2.4,
    3,
  );
};
// Ring points of one flat of the body, counted up the port side from the
// keel: 0 chine, 1 lower wall, 2 sill, 3 gallery wall, 4 lintel, 5 upper
// wall, 6 chamfer, 7 deck.
const flat = (n: number, starboard = false): [number, number] => {
  const f = starboard ? 14 - n : n;
  return [f * 4 + 3, (f + 1) * 4];
};
// The belt of one side between the sill and the lintel, where no gallery
// is cut.
const belt = (starboard: boolean): [number, number] =>
  starboard ? [flat(4, true)[0], flat(2, true)[1]] : [flat(2)[0], flat(4)[1]];
const keel: [number, number] = [63, 0];
// A band right round the hull: over the top from keel edge to keel edge,
// then across the keel.
const girdle: [number, number][] = [[0, 63], keel];
const deck = (s: number) => ease(hull, s)[2];

// Each gallery holds five bays between armored posts, in two tiers.
const galleries = [150, 534],
  run = 290,
  post = 11,
  mouth = (run - 4 * post) / 5,
  tiers = [-43.5, 3.5];
// What each bay shows, by gallery and tier from the bow: see bay below.
const berths = ['..ps.', 'p....', '.p...', '.s.p.'];
const bays = (from: number) => Array.from({ length: 5 }, (_, i) => from + mouth / 2 + i * (mouth + post));
const posts = (from: number) => Array.from({ length: 4 }, (_, i) => from + mouth + post / 2 + i * (mouth + post));
// Where a yard frame or a second hull takes hold: the wall, the decks, the
// flank collar (station, height, bore and rise) and the eight gallery posts.
export const troopshipLines = {
  beam: 138,
  fore,
  aft,
  floor,
  collar: [490, -20, 30, 6],
  posts: galleries.flatMap(posts),
};

// The drive block overhangs the transom.
const head = [
  [886, 126, 119, 32],
  [898, 134, 132, 34],
  [962, 134, 130, 36],
  [990, 130, 124, 40],
];
const brow = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 4, bottom],
      [half, bottom + 6],
      [half, top - 14],
      [half - 13, top],
    ]),
    3,
    3,
  );

// Two pairs of dorsal turrets: station, offset from the keel line and deck.
const dorsal = [
  [184, 82, fore - 0.4],
  [684, 96, aft - 0.4],
];
const size = 12.5;
// The forward pair bears on the bow: four muzzles, in model units.
export const troopshipMuzzles: Vec3[] = sides.flatMap((side) =>
  muzzles(dorsal[0][0], side * dorsal[0][1], dorsal[0][2], size),
);

// A surface to build on: its centre in model units, the way out of it and
// two directions across it.
export type Seat = { c: Vec3; n: Vec3; u: Vec3; v: Vec3 };
const hoop = ({ c, n, u, v }: Seat, r: number, h: number, count: number, turn = 0): Vec3[] =>
  Array.from({ length: count }, (_, i) => {
    const a = turn + (i * Math.PI * 2) / count,
      p = r * Math.cos(a) * U,
      q = r * Math.sin(a) * U;
    return [0, 1, 2].map((k) => c[k] + n[k] * h * U + u[k] * p + v[k] * q) as Vec3;
  });
// A small block on a seat, at an angle round it.
const stud = (seat: Seat, a: number, r0: number, r1: number, w: number, h0: number, h1: number): Vec3[][] => {
  const { c, n, u, v } = seat;
  const point = (r: number, l: number, h: number) =>
    [0, 1, 2].map(
      (k) =>
        c[k] +
        (n[k] * h + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * r + (v[k] * Math.cos(a) - u[k] * Math.sin(a)) * l) * U,
    ) as Vec3;
  return [h0, h1].map((h) => [point(r0, -w, h), point(r1, -w, h), point(r1, w, h), point(r0, w, h)]);
};
// A docking collar: an octagonal seat plate, a raised mating ring with four
// latches, a lit guide ring and a hatch. The ring stands `rise` proud.
export function collar(b: HullBuilder, seat: Seat, r: number, rise: number) {
  const eighth = Math.PI / 8;
  b.loft(
    [hoop(seat, r * 1.3, -1, 8, eighth), hoop(seat, r * 1.3, 2.2, 8, eighth), hoop(seat, r * 1.24, 2.8, 8, eighth)],
    gun,
  );
  b.skin(
    [
      hoop(seat, r * 1.05, 1, 24),
      hoop(seat, r * 1.05, rise - 1, 24),
      hoop(seat, r, rise, 24),
      hoop(seat, r * 0.84, rise, 24),
      hoop(seat, r * 0.8, rise - 1, 24),
      hoop(seat, r * 0.78, 3.4, 24),
    ],
    ash,
    soot,
  );
  const closed = (ring: Vec3[]) => [...ring, ring[0]];
  b.patch([closed(hoop(seat, r * 0.74, 4, 24)), closed(hoop(seat, r * 0.66, 4, 24))], flame, 1.5);
  b.loft(
    [hoop(seat, r * 0.56, 3, 8, eighth), hoop(seat, r * 0.56, 4.4, 8, eighth), hoop(seat, r * 0.48, 5, 8, eighth)],
    gun,
    lead,
  );
  b.loft(stud(seat, 0, -r * 0.4, r * 0.4, 0.9, 4.6, 5.6), pit);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (i % 2 === 0) b.loft(stud(seat, a, r * 0.96, r * 1.2, 3.2, 2, rise - 0.3), crimson, blood);
    else b.skin(stud(seat, a, r * 1.17, r * 1.26, 1.6, 2.6, 3.6), lamp, lamp, 1.7);
  }
}

// A raised plate on a flat face that the sweeps do not cover: four corners
// in thousandths, lifted toward the given side.
function panel(b: HullBuilder, corners: number[][], toward: Vec3, lift: number, paint: number, rim = paint) {
  const p = corners.map(([s, y, z]): Vec3 => [at(s), y * U, z * U]);
  const e = [1, 3].map((i) => p[i].map((v, k) => v - p[0][k]));
  const n = [
    e[0][1] * e[1][2] - e[0][2] * e[1][1],
    e[0][2] * e[1][0] - e[0][0] * e[1][2],
    e[0][0] * e[1][1] - e[0][1] * e[1][0],
  ];
  const out = ((Math.sign(n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2]) || 1) * lift * U) / Math.hypot(...n);
  const top = p.map((q) => q.map((v, k) => v + n[k] * out) as Vec3);
  b.quad(top[0], top[1], top[2], top[3], paint);
  for (let i = 0; i < 4; i++) b.quad(top[i], top[(i + 1) % 4], p[(i + 1) % 4], p[i], rim);
}

// One drop-shuttle bay in the gallery wall: a crimson door frame standing
// off the wall round a lit mouth, with a landing sill. A bay stands open
// (.), shows the nose of a shuttle (p) or has its door shut (s).
function bay(b: HullBuilder, s: number, side: number, z: number, state: string) {
  const w = 42,
    h = 30,
    back = 128;
  const rect = (y: number, inset: number, lower = inset, upper = inset): Vec3[] => [
    [at(s - w / 2 + inset), side * y * U, (z - h / 2 + lower) * U],
    [at(s + w / 2 - inset), side * y * U, (z - h / 2 + lower) * U],
    [at(s + w / 2 - inset), side * y * U, (z + h / 2 - upper) * U],
    [at(s - w / 2 + inset), side * y * U, (z + h / 2 - upper) * U],
  ];
  b.loft(
    [
      rect(back - 0.5, 0),
      rect(back + 4, 0),
      rect(back + 4, 0),
      rect(back + 4.7, 0.7),
      rect(back + 4.7, 0.7),
      rect(back + 4.7, 3.4),
      rect(back + 4.7, 3.4),
      rect(back + 1.4, 3.9),
    ],
    crimson,
    pit,
  );
  if (state === 's') {
    // A two-leaf door under a status lamp.
    for (const leaf of sides)
      slab(b, s - 17, s + 17, side * (back + 2.4), 2.4, z + leaf * 5.6 - 5.2, z + leaf * 5.6 + 5.2, gun, {
        round: 0.6,
        bevel: 0.8,
      });
    b.box(at(s), side * (back + 3.9) * U, (z + 8) * U, 6 * U, 0.8 * U, 1.4 * U, flame, 1.5);
    return;
  }
  // The lit deck inside, under a strip of ceiling lamps.
  const glow = (lower: number, upper: number, paint: number, light: number) => {
    const [p, q, r, t] = rect(back + 2.2, 5, lower, upper);
    b.quad(p, q, r, t, paint, light);
  };
  glow(5, 9.6, flame, 0.6);
  glow(21.4, 5, lamp, 1.6);
  b.box(at(s), side * (back + 4) * U, (z - h / 2 + 3.6) * U, (w - 9) * U, 6.4 * U, 1.2 * U, ash);
  if (state === 'p') {
    const y = side * (back + 3.4) * U,
      foot = z - h / 2 + 4.2;
    b.box(at(s), y, (foot + 3.2) * U, 9 * U, 2 * U, 6.4 * U, soot);
    b.box(at(s), y, (foot + 2.2) * U, 24 * U, 1.8 * U, 1.6 * U, soot);
    for (const wing of sides) b.box(at(s + wing * 11), y, (foot + 3.6) * U, 1.6 * U, 1.8 * U, 4.4 * U, soot);
  }
}

// A hull laid up in a station lands its guns.
export function troopshipGeometry(guns = true) {
  const b = new HullBuilder();

  sweep(b, hull, body, lead, { step: 24, cap: gun });
  // Crimson cargo bands right round the hull at the bow, amidships and the
  // stern.
  for (const [from, to] of [
    [92, 136],
    [462, 518],
    [842, 884],
  ])
    for (const range of girdle)
      plate(b, hull, body, from, to, range, crimson, {
        lift: 0.8,
        cap: blood,
        step: 12,
      });
  // Crimson along both deck edges, broken at the frames.
  const frames = galleries.flatMap((from) => [from + 2, ...posts(from), from + run + 2]);
  for (const starboard of [false, true]) {
    plate(b, hull, body, 20, 82, flat(6, starboard), crimson, {
      lift: 0.6,
      cap: blood,
      step: 12,
    });
    plate(b, hull, body, 890, 928, flat(6, starboard), crimson, {
      lift: 0.6,
      cap: blood,
      step: 20,
    });
    for (let i = 1; i < frames.length; i++)
      if (i !== 6)
        plate(b, hull, body, frames[i - 1] + 2.4, frames[i] - 2.4, flat(6, starboard), crimson, {
          lift: 0.6,
          cap: blood,
          step: 30,
        });
    // Belt armor on the bow and the quarter, in line with the galleries.
    plate(b, hull, body, 14, 88, belt(starboard), gun, {
      lift: 0.7,
      cap: soot,
      step: 12,
    });
    plate(b, hull, body, 888, 928, belt(starboard), gun, {
      lift: 0.7,
      cap: soot,
      step: 20,
    });
  }
  // The chin plate under the bow, and a hatch on the foredeck.
  plate(b, hull, body, 14, 84, keel, crimson, {
    lift: 0.6,
    cap: blood,
    step: 14,
  });
  const hatch = (s0: number, s1: number, half: number) => [
    [s0, -half, deck(s0)],
    [s1, -half, deck(s1)],
    [s1, half, deck(s1)],
    [s0, half, deck(s0)],
  ];
  panel(b, hatch(28, 68, 40), [0, 0, 1], 0.9, crimson, blood);
  panel(b, hatch(38, 58, 22), [0, 0, 1], 2, soot, gun);

  // The bow face: a stepped panel behind the docking collar, with a sensor
  // slot above it.
  slab(b, 5.2, 6.6, 0, 152, -26, 70, lead, { round: 8, bevel: 0.4 });
  slab(b, 4.4, 6.6, 0, 132, -22, 62, soot, { round: 6, bevel: 0.4 });
  slab(b, 4.2, 6.6, 0, 64, 64.2, 67.2, ember, {
    round: 0.8,
    bevel: 0.3,
    glow: 1.4,
  });
  collar(b, { c: [at(6), 0, 20 * U], n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, 30, 6);

  // The bay galleries: a dark wall behind armored posts, a rail between the
  // tiers, and ten bays a side in each.
  for (const from of galleries)
    for (const side of sides) {
      plate(b, hull, body, from + 1, from + run - 1, flat(3, side < 0), soot, {
        lift: 0.24,
        step: 60,
      });
      slab(b, from - 3, from + run + 3, side * 133.6, 11.6, -25, -15, ash, {
        round: 1.2,
        bevel: 3,
      });
      for (const s of posts(from))
        slab(b, s - post / 2, s + post / 2, side * 133.2, 10.8, sill - 1.5, lintel + 1.5, lead, { round: 1.2 });
      bays(from).forEach((s, i) =>
        tiers.forEach((z, tier) => bay(b, s, side, z, berths[(from > 400 ? 2 : 0) + tier][i])),
      );
    }
  // Troop decks above the galleries, and a rubbing strake below them.
  for (const [from, top] of [
    [150, fore],
    [534, aft],
  ]) {
    windows(b, hull, from + 6, from + run - 6, 44, 36, { size: 1.7, skip: 6 });
    windows(b, hull, from + 6, from + run - 6, top - 40, 36, {
      size: 1.7,
      skip: 4,
    });
    for (const side of sides)
      slab(b, from + 8, from + run - 8, side * 138.3, 1.4, -95, -85, crimson, {
        round: 0.4,
        bevel: 0.6,
      });
  }
  // A collar on each flank amidships, in line with the rail, and one on the
  // deck above.
  for (const side of sides)
    collar(
      b,
      {
        c: [at(490), side * 138 * U, -20 * U],
        n: [0, side, 0],
        u: [1, 0, 0],
        v: [0, 0, 1],
      },
      30,
      6,
    );
  collar(b, { c: [at(490), 0, aft * U], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, 30, 6);

  // Deck joints over the posts, then a raised spine with hatches on each
  // deck.
  for (const [from, top, s, gunned] of [
    [150, fore, 226, 0],
    [534, aft, 546, 2],
  ]) {
    for (const p of posts(from)) {
      slab(b, p - 0.8, p + 0.8, 0, 244, top - 0.6, top + 0.8, gun, {
        round: 0.3,
        bevel: 0.2,
      });
      // The joints run down the walls above and below the gallery, and
      // across the chine.
      for (const starboard of [false, true])
        plate(b, hull, body, p - 0.9, p + 0.9, flat(0, starboard), gun, {
          lift: 0.4,
        });
      for (const side of sides) {
        slab(b, p - 0.8, p + 0.8, side * 138, 1.8, lintel + 1.5, top - edge - 1, gun, { round: 0.3, bevel: 0.2 });
        slab(b, p - 0.8, p + 0.8, side * 138, 1.8, -83.6, sill - 1.5, gun, {
          round: 0.3,
          bevel: 0.2,
        });
      }
    }
    slab(b, s, s + 190, 0, 112, top - 1, top + 3.6, ash, {
      round: 1.4,
      bevel: 2,
    });
    slab(b, s + 12, s + 62, 0, 72, top + 2.8, top + 5.4, crimson, {
      round: 1,
      bevel: 1.2,
    });
    slab(b, s + 74, s + 116, 0, 40, top + 2.8, top + 5.8, soot, {
      round: 1,
      bevel: 1.4,
    });
    slab(b, s + 128, s + 178, 0, 72, top + 2.8, top + 5.4, crimson, {
      round: 1,
      bevel: 1.2,
    });
    // Lockers outboard, clear of the turrets.
    bays(from).forEach((c, i) => {
      if (i !== gunned)
        for (const side of sides)
          slab(b, c - 13, c + 13, side * 100, 20, top - 1, top + 1.6, i % 2 ? gun : ash, { round: 1, bevel: 1.2 });
    });
  }

  // A vent on the centreline between the forward turrets.
  slab(b, 158, 208, 0, 44, fore - 1, fore + 2.6, ash, {
    round: 1.2,
    bevel: 1.6,
  });
  slab(b, 165, 201, 0, 28, fore + 1.8, fore + 3.8, soot, {
    round: 0.8,
    bevel: 0.9,
  });

  // The command house aft: a window gallery under a heavy roof.
  pillar(
    b,
    [
      { z: aft - 1, s0: 750, s1: 828, y: 0, w: 96 },
      { z: aft + 14, s0: 753, s1: 827, y: 0, w: 93 },
      { z: aft + 18, s0: 757, s1: 825, y: 0, w: 86 },
    ],
    lead,
    { cap: gun, round: 6 },
  );
  pillar(
    b,
    [
      { z: aft + 17, s0: 759, s1: 823, y: 0, w: 82 },
      { z: aft + 29, s0: 761, s1: 823, y: 0, w: 82 },
    ],
    soot,
    { round: 5 },
  );
  pillar(
    b,
    [
      { z: aft + 28, s0: 755, s1: 827, y: 0, w: 92 },
      { z: aft + 33, s0: 754, s1: 828, y: 0, w: 94 },
      { z: aft + 37.5, s0: 760, s1: 824, y: 0, w: 84 },
      { z: aft + 40, s0: 766, s1: 820, y: 0, w: 72 },
    ],
    ash,
    { cap: gun, round: 6 },
  );
  for (const side of sides)
    for (let i = 0; i < 6; i++)
      slab(b, 767 + i * 9, 773.6 + i * 9, side * 41.4, 1.4, aft + 20, aft + 26, i === 4 ? flame : lamp, {
        round: 0.8,
        bevel: 0.5,
        glow: 1.6,
      });
  for (let i = -2; i <= 2; i++)
    slab(b, 758.6, 760.8, i * 13.5, 9, aft + 20, aft + 26, lamp, {
      round: 0.8,
      bevel: 0.3,
      glow: 1.6,
    });
  slab(b, 776, 808, 0, 40, aft + 39, aft + 41, crimson, {
    round: 0.8,
    bevel: 0.9,
  });
  // A crimson stripe along each side of its base.
  for (const side of sides)
    slab(b, 760, 822, side * 46.9, 1.4, aft + 7, aft + 12, crimson, {
      round: 0.4,
      bevel: 0.6,
    });

  // The drive block, with six nozzles in two groups of three.
  sweep(b, head, brow, lead, { step: 12, cap: soot });
  for (const starboard of [false, true])
    plate(b, head, brow, 902, 984, starboard ? [4 * 4 + 3, 5 * 4] : [2 * 4 + 3, 3 * 4], crimson, {
      lift: 0.6,
      cap: blood,
      step: 14,
    });
  for (const side of sides) for (let i = 0; i < 3; i++) nozzle(b, 1000, side * (30 + i * 36), 82, 32, 64, 14, ash);
  // A vent between the fins.
  slab(b, 902, 976, 0, 96, 122, 134.4, ash, { round: 1.6, bevel: 3 });
  slab(b, 912, 966, 0, 60, 133.6, 136, soot, { round: 1, bevel: 1 });

  // Two fins, canted outboard, each with a crimson panel on its outer face.
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 116, s0: 872, s1: 962, y: side * 98, w: 18 },
        { z: 140, s0: 892, s1: 960, y: side * 104, w: 14 },
        { z: 164, s0: 916, s1: 956, y: side * 110, w: 11 },
        { z: 176, s0: 930, s1: 950, y: side * 113, w: 9 },
      ],
      lead,
      { cap: ash, round: 2.6 },
    );
    const face = (z: number) => side * (111 + ((z - 140) * 4.5) / 24);
    panel(
      b,
      [
        [905, face(145), 145],
        [952, face(145), 145],
        [950, face(160), 160],
        [920, face(160), 160],
      ],
      [0, side, 0],
      0.7,
      crimson,
      blood,
    );
    slab(b, 936, 946, side * 113, 3, 175.6, 176.8, ember, {
      round: 0.4,
      glow: 1.8,
    });
  }

  // The blank transom under the drive block: two gussets carry the
  // overhang, under a row of lamps.
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 42, s0: 926, s1: 984, y: side * 66, w: 13 },
        { z: 24, s0: 926, s1: 960, y: side * 66, w: 13 },
        { z: -24, s0: 926, s1: 939, y: side * 66, w: 11 },
        { z: -52, s0: 926, s1: 935, y: side * 66, w: 10 },
      ],
      lead,
      { cap: gun, round: 2 },
    );
    for (let i = 0; i < 5; i++)
      if (i !== 2)
        slab(b, 927.6, 934, side * (14 + i * 26), 8, 22, 24.6, i === 3 ? lamp : flame, {
          round: 0.4,
          bevel: 0.3,
          glow: 1.5,
        });
  }

  // Two long ventral keels, with the lander doors between them.
  for (const side of sides) {
    pillar(
      b,
      [
        { z: floor + 4, s0: 200, s1: 862, y: side * 80, w: 18 },
        { z: floor - 12, s0: 216, s1: 852, y: side * 80, w: 14 },
        { z: floor - 22, s0: 240, s1: 838, y: side * 80, w: 9 },
      ],
      lead,
      { cap: gun, round: 3 },
    );
    slab(b, 260, 800, side * 88.2, 1.4, floor - 9, floor - 2.4, crimson, {
      round: 0.4,
      bevel: 0.6,
    });
  }
  for (const [s0, s1] of [
    [176, 286],
    [300, 410],
    [560, 670],
    [684, 794],
  ]) {
    slab(b, s0, s1, 0, 128, floor - 2.4, floor + 1, crimson, {
      round: 1.4,
      bevel: 1.5,
    });
    for (const side of sides) {
      slab(b, s0 + 5, s1 - 5, side * 30.5, 55, floor - 3.6, floor, gun, {
        round: 1,
        bevel: 1.6,
      });
      for (let i = 0; i < 3; i++)
        b.box(at(s0 + 28 + i * 27), side * 30.5 * U, (floor - 3.9) * U, 4 * U, 47 * U, 1.4 * U, lead);
      for (const s of [s0 + 2.5, s1 - 2.5])
        b.box(at(s), side * 58 * U, (floor - 2.9) * U, 2 * U, 5 * U, 0.8 * U, flame, 1.5);
    }
    slab(b, s0 + 6, s1 - 6, 0, 2.4, floor - 3.1, floor, pit, {
      round: 0.3,
      bevel: 1,
    });
  }

  if (guns) {
    for (const [s, y, z] of dorsal) for (const side of sides) turret(b, s, side * y, z, size);
    turret(b, 152, 0, floor + 0.4, size, { normal: [0, -1] });
    turret(b, 820, 0, floor + 0.4, size, { normal: [0, -1], aim: -1 });
  }
  return b.geometry();
}
