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
  glass,
  fillet,
  mirror,
  ease,
  stops,
  face,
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
} from './kit';

// The Jung carrier. No picture of it exists, so the shape is ours: a wide,
// flat-roofed hull with two flight tunnels running fore and aft under an
// armored roof, open at the bow either side of a solid prow. A bridge arch
// spans the roof deck and the drives sit low, under a recovery bay.
// Everything is in thousandths of the length, measured from the prow tip.

// The flight deck, the gun galleries either side of it and the keel.
const roof = 60,
  ledge = 52,
  floor = -100;
// Each flight tunnel lies this far off the keel line.
const lane = 74;

// Station, half beam, bottom and the depth of the catwalk gallery cut into
// each flank.
const hull = [
  [48, 118, -44, 0],
  [90, 124.5, -64, 0],
  [140, 129.5, -90, 0],
  [176, 132, floor, 0],
  [212, 132, floor, 0],
  [220, 132, floor, 7],
  [840, 132, floor, 7],
  [848, 132, floor, 0],
  [880, 132, floor, 0],
  [932, 124, -94, 0],
];
// Flat keel, broad chine, upright belt with the gallery let into it,
// chamfered shoulder and flat top.
const section = (half: number, top: number, bottom: number, cut = 0) => {
  const chine = -28 + (bottom + 44) * 0.43,
    belt = top - 12,
    h = belt - chine;
  return fillet(
    mirror([
      [half * 0.64, bottom],
      [half, chine],
      [half, chine + h * 0.11],
      [half - cut, chine + h * 0.11],
      [half - cut, chine + h * 0.25],
      [half, chine + h * 0.25],
      [half, belt],
      [half - 12, top],
    ]),
    2.4,
    3,
  );
};
const body = ([, half, bottom, cut]: number[]) => section(half, ledge, bottom, cut);
// The flats of the section, for face(): the chine, the wall over the gallery,
// the chamfer and the keel.
const chine = 0,
  chamfer = 6,
  keel: [number, number] = [63, 0];

// Each tunnel: station, half width, deck and overhead. It draws in toward
// the back, so the deck shows from ahead.
const bore = [
  [43, 36, -20, 38],
  [50, 36, -20, 38],
  [84, 34.4, -19, 36.2],
  [404, 27, -11, 27],
];
// The recovery bay in the transom, on the centreline.
const dock = [
  [890, 25, -23, 13],
  [932, 31.6, -27.7, 19.7],
  [936, 32, -28, 20],
  [940, 32, -28, 20],
];
const stem = 46,
  transom = 934;
// The outline of an opening at a station, grown or shrunk all round.
const mouth = (knots: number[][], s: number, y: number, grow = 0) => {
  const [, w, lo, hi] = ease(knots, s);
  return ring(
    s,
    fillet(
      [
        [-w - grow, lo - grow],
        [w + grow, lo - grow],
        [w + grow, hi + grow],
        [-w - grow, hi + grow],
      ],
      3,
      3,
    ),
    y,
  );
};
const tube = (s: number, side: number, grow = 0) => mouth(bore, s, side * lane, grow);
const hatch = (s: number, grow = 0) => mouth(dock, s, 0, grow);

// The prow between the tunnel mouths, a tall stem with an undercut chin:
// station, half beam, top and bottom.
const prow = [
  [1, 5, 44, -6],
  [10, 10.5, 46, -17],
  [46, 27, 49, -40],
  [60, 28, 49.4, -42],
];
const ram = ([, half, top, bottom]: number[]) => {
  const h = top - bottom;
  return fillet(
    mirror([
      [half * 0.45, bottom],
      [half, bottom + h * 0.3],
      [half, top - h * 0.2],
      [half * 0.55, top],
    ]),
    1.8,
    3,
  );
};

// The bridge house, carried across the deck: station, half span, top and
// underside.
const arch = [
  [676, 110, 99, 87],
  [684, 120, 103, 84],
  [752, 120, 103, 84],
  [760, 112, 100, 86],
];
const span = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 5, bottom],
      [half, bottom + 5],
      [half, top - 6],
      [half - 8, top],
    ]),
    1.6,
    3,
  );

// The drive block under the transom.
const drive = [
  [846, 118, -42, -98],
  [858, 128, -34, -110],
  [976, 128, -34, -110],
  [987, 123, -38, -106],
];
const engine = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 12, bottom],
      [half, bottom + 12],
      [half, top - 7],
      [half - 7, top],
    ]),
    3,
    3,
  );

// The flight deck is laid in armor tiles between these stations. A lift well
// is left open in the bays that hold one.
const seams = [43, 118, 196, 226, 330, 448, 566, 596, 684, 762, 850, 936];
const wells = [211, 581],
  well = { y: 69, half: 15 };

// Four twin turrets down each gun gallery, on pedestals level with the deck.
const battery = [138, 330, 540, 822];
const mount = { y: 106, z: 57.6, size: 10.5 };
// The forward pair bears on the bow: four muzzles, in model units.
export const carrierMuzzles: Vec3[] = sides.flatMap((side) => muzzles(battery[0], side * mount.y, mount.z, mount.size));

const point = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
const loop = <T>(r: T[]) => [...r, r[0]];
// A flat face closing a ring.
function shut(b: HullBuilder, r: Vec3[], paint: number) {
  for (let i = 1; i < r.length - 1; i += 2) b.quad(r[0], r[i], r[i + 1], r[(i + 2) % r.length], paint);
}
// The end of a hull with an opening left in it: a face from the outline in
// to the edges of a rectangle.
function holed(b: HullBuilder, s: number, outline: P2[], [y0, y1, z0, z1]: number[], paint: number) {
  const inner = outline.map(([y, z]): P2 => [Math.min(y1, Math.max(y0, y)), Math.min(z1, Math.max(z0, z))]);
  b.patch([loop(ring(s, outline)), loop(ring(s, inner))], paint);
}
// A raised strip between two heights on the upright wall of the hull. It
// follows the beam, so it lies flush from bow to stern.
function band(
  b: HullBuilder,
  from: number,
  to: number,
  z0: number,
  z1: number,
  side: number,
  paint: number,
  rim = paint,
  lift = 1.2,
) {
  const e = Math.min(1, (z1 - z0) / 4);
  const rows = stops(hull, 15, from, to).map((s) => {
    const half = side * ease(hull, s)[1];
    return [
      point(s, half, z0),
      point(s, half + side * lift, z0 + e),
      point(s, half + side * lift, z1 - e),
      point(s, half, z1),
    ];
  });
  b.patch(
    rows.map((r) => r.slice(1, 3)),
    paint,
  );
  b.patch(
    rows.map((r) => r.slice(0, 2)),
    rim,
  );
  b.patch(
    rows.map((r) => r.slice(2)),
    rim,
  );
  for (const r of [rows[0], rows.at(-1)!]) b.quad(r[0], r[1], r[2], r[3], rim);
}
// A light strip that follows a tunnel: a small box section swept along it.
function strip(
  b: HullBuilder,
  knots: number[][],
  from: number,
  to: number,
  centre: (k: number[]) => P2,
  w: number,
  h: number,
  paint: number,
  glow: number,
) {
  b.skin(
    stops(knots, 24, from, to).map((s) => {
      const [y, z] = centre(ease(knots, s));
      return ring(
        s,
        [
          [-w / 2, -h / 2],
          [w / 2, -h / 2],
          [w / 2, h / 2],
          [-w / 2, h / 2],
        ],
        y,
        z,
      );
    }),
    paint,
    paint,
    glow,
  );
}

// A dart: a wedge body with a canopy and two canted tail fins, about
// fourteen long. It stands at a height, turned in the plane of the deck.
function dart(b: HullBuilder, s: number, y: number, z: number, turn = 0) {
  const c = Math.cos(turn),
    d = Math.sin(turn);
  const local = (f: number, l: number, u: number): Vec3 => [
    at(s) + (f * c - l * d) * U,
    (y + f * d + l * c) * U,
    (z + u) * U,
  ];
  const hoop = (f: number, w: number, top: number): Vec3[] =>
    [
      [-w, 0.6],
      [-w * 0.6, 0],
      [w * 0.6, 0],
      [w, 0.6],
      [w * 0.5, top],
      [-w * 0.5, top],
    ].map(([l, u]) => local(f, l, u));
  b.skin([hoop(7, 0.5, 1), hoop(1.5, 2.4, 2.4), hoop(-5.6, 4, 2.1), hoop(-7, 3.5, 1.7)], pale, soot);
  const hood = (f: number, w: number, base: number, top: number): Vec3[] =>
    [
      [-w, base],
      [w, base],
      [w * 0.5, top],
      [-w * 0.5, top],
    ].map(([l, u]) => local(f, l, u));
  b.skin([hood(3.6, 0.5, 1.3, 1.9), hood(1.6, 1, 2, 3.1), hood(-1, 0.9, 2, 2.7)], glass);
  b.skin([hood(-6.4, 2.4, 0.5, 1.5), hood(-7.7, 2.2, 0.6, 1.4)], ember, ember, 1.2);
  for (const side of sides) {
    const fin = (t: number): Vec3[] => [
      local(-2, side * 2.8 + t, 0.5),
      local(-6.9, side * 3 + t, 0.5),
      local(-7.6, side * 5.2 + t, 5.2),
      local(-5.8, side * 5.2 + t, 5.2),
    ];
    b.skin([fin(-0.35), fin(0.35)], crimson);
  }
}

export function carrierGeometry() {
  const b = new HullBuilder();

  // The hull, open at both ends. The long parallel body needs few rings.
  const marks = [...stops(hull, 10, 48, 220), ...stops(hull, 62, 220, 840).slice(1), ...stops(hull, 10, 840).slice(1)];
  const shell = marks.map((s) => ring(s, body(ease(hull, s))));
  b.patch(shell.map(loop), lead);

  // The bow face, cut for the two tunnel mouths either side of the pier.
  const brow = section(116.4, ledge - 1.6, -42.4);
  b.patch([loop(shell[0]), loop(ring(stem, brow))], lead);
  holed(b, stem, brow, [-lane - 36, lane + 36, -20, 38], gun);
  b.quad(
    point(stem, 36 - lane, -20),
    point(stem, lane - 36, -20),
    point(stem, lane - 36, 38),
    point(stem, 36 - lane, 38),
    gun,
  );

  for (const side of sides) {
    // A flight tunnel: a pale deck under dark walls, and a crimson frame
    // standing off the bow face round its mouth.
    const run = stops(bore, 16, 44).map((s) => tube(s, side));
    b.patch(
      run.map((r) => r.slice(1, 7)),
      ash,
    );
    b.patch(
      run.map((r) => [...r.slice(6), ...r.slice(0, 2)]),
      soot,
    );
    shut(b, run.at(-1)!, pit);
    b.patch([loop(tube(stem, side, 5.5)), loop(tube(44, side, 5.5))], blood);
    b.patch(
      [loop(tube(44, side, 5.5)), loop(tube(43.2, side, 4.6)), loop(tube(43.2, side, 0.9)), loop(tube(44, side))],
      crimson,
    );
    // Frames up the walls and across the overhead.
    for (const s of [104, 156, 208, 260, 312, 364]) {
      const arcs = [tube(s, side), tube(s, side, -2), tube(s + 3.4, side, -2), tube(s + 3.4, side)].map((r) => [
        ...r.slice(5),
        ...r.slice(0, 3),
      ]);
      b.patch(arcs, gun);
      for (const end of [0, arcs[0].length - 1]) b.quad(arcs[0][end], arcs[1][end], arcs[2][end], arcs[3][end], gun);
    }
    // Lit strips down both edges of the deck and along the overhead, and a
    // dashed centreline.
    for (const edge of sides) {
      strip(b, bore, 47, 398, ([, w, lo]) => [side * lane + edge * (w - 4.6), lo + 0.3], 1.8, 0.9, lamp, 1.5);
      strip(b, bore, 52, 398, ([, w, , hi]) => [side * lane + edge * (w - 9), hi - 0.3], 2.4, 1, flame, 1.2);
    }
    for (let s = 56; s < 394; s += 13)
      b.box(at(s), side * lane * U, (ease(bore, s)[2] + 0.3) * U, 6 * U, 1.6 * U, 0.9 * U, flame, 1.6);
    // The inner door at the back, under a light bar.
    slab(b, 398, 405, side * lane, 42, -10.4, 21, gun, { round: 2, bevel: 0.6 });
    slab(b, 397.2, 399, side * lane, 1.6, -10.4, 20.6, soot, { round: 0.3, bevel: 0.3 });
    slab(b, 397.2, 399.2, side * lane, 34, 22.6, 24.8, flame, { round: 0.5, bevel: 0.3, glow: 1.2 });
    // A landing sill under the mouth, and a dart taxiing out.
    slab(b, 36, 50, side * lane, 76, -31, -25.9, gun, { round: 1.2, bevel: 1.2 });
    dart(b, 72, side * (lane - 13), ease(bore, 72)[2] - 0.1);
  }

  // The prow, armored on its flanks, with a sensor slit up the stem.
  sweep(b, prow, ram, lead, { step: 9, cap: gun });
  for (const starboard of [false, true]) {
    plate(b, prow, ram, 7, 42, face(1, 3, starboard, 8), crimson, { lift: 0.45, cap: blood, step: 9 });
    plate(b, prow, ram, 7, 42, face(2, 3, starboard, 8), crimson, { lift: 0.45, cap: blood, step: 9 });
  }
  slab(b, 0.7, 3, 0, 5, 10, 32, soot, { round: 0.8, bevel: 0.3 });
  slab(b, 0, 2, 0, 1.8, 13, 29, ember, { round: 0.4, bevel: 0.3, glow: 1.4 });

  // The flight deck: a dark runway down the middle between paler aprons.
  const tile = (s0: number, s1: number, y: number, w: number, paint: number) =>
    slab(b, s0 + 0.2, s1 - 0.2, y, w - 0.4, 50, roof, paint, { round: 0.7, bevel: 0.7 });
  seams.slice(1).forEach((s1, i) => {
    const s0 = seams[i],
      lift = wells.some((s) => s > s0 && s < s1);
    tile(s0, s1, 0, 60, lead);
    for (const side of sides)
      if (lift) {
        tile(s0, s1, side * 42, 24, ash);
        tile(s0, s1, side * 89, 10, ash);
      } else tile(s0, s1, side * 62, 64, ash);
  });
  // Crimson landing stripes: the runway edges, a dashed centreline and the
  // threshold bars at the stern.
  const mark = (s0: number, s1: number, y: number, w: number, paint = crimson) =>
    slab(b, s0, s1, y, w, roof - 0.6, roof + 0.7, paint, { round: 0.3, bevel: 0.4 });
  seams.slice(2).forEach((s1, i) => {
    for (const side of sides) mark(seams[i + 1] + 4, s1 - 4, side * 30, 3.4);
  });
  for (let s = 126; s < 856; s += 30) mark(s, s + 16, 0, 2.4);
  for (const y of [-20, -10, 0, 10, 20]) mark(874, 924, y, 4.8);
  for (let s = 124; s < 868; s += 18)
    for (const side of sides)
      b.box(at(s), side * 25.6 * U, (roof + 0.2) * U, 1.8 * U, 1.6 * U, 0.9 * U, s % 4 ? flame : lamp, 1.6);
  for (const side of sides) {
    // Armor over the tunnel mouths and either side of the threshold, and a
    // curb along the deck edge.
    slab(b, 52, 110, side * 62, 54, roof - 0.6, roof + 1.2, crimson, { round: 0.5, bevel: 0.8 });
    slab(b, 868, 928, side * 64, 50, roof - 0.6, roof + 1.2, crimson, { round: 0.5, bevel: 0.8 });
    slab(b, 44, 935, side * 92.4, 2.4, roof - 0.6, roof + 1.4, lead, { round: 0.5, bevel: 0.8 });
    lights(b, 160, 680, side * 93.9, 56, 64, 1.5, flame, 6);
    // A service hatch in the after apron and three vent grilles amidships.
    slab(b, 776, 838, side * 62, 40, roof - 0.6, roof + 0.8, gun, { round: 0.5, bevel: 0.6 });
    slab(b, 780, 834, side * 62, 32, roof - 0.4, roof + 1.5, lead, { round: 0.5, bevel: 0.6 });
    slab(b, 806, 808, side * 62, 33, roof, roof + 2.1, gun, { round: 0.3, bevel: 0.3 });
    for (const s of [470, 500, 530])
      slab(b, s, s + 20, side * 82, 8, roof - 0.6, roof + 0.7, soot, { round: 0.3, bevel: 0.4 });
  }
  slab(b, 60, 104, 0, 34, roof - 0.6, roof + 1.6, gun, { round: 1, bevel: 1 });
  slab(b, 66, 98, 0, 22, roof, roof + 2.2, soot, { round: 0.6, bevel: 0.6 });

  // Four lift wells, sunk to the roof under a crimson rim, each with its
  // platform at the bottom.
  for (const s of wells)
    for (const side of sides) {
      const y = side * well.y;
      const rim = (half: number, z: number) =>
        fillet(
          [
            [s - half, y - half],
            [s + half, y - half],
            [s + half, y + half],
            [s - half, y + half],
          ],
          1.6,
          2,
        ).map(([u, v]) => point(u, v, z));
      b.patch(
        [
          loop(rim(well.half + 4, roof - 0.4)),
          loop(rim(well.half + 3.4, roof + 0.9)),
          loop(rim(well.half + 0.2, roof + 0.9)),
          loop(rim(well.half - 0.6, roof - 0.2)),
        ],
        crimson,
      );
      b.patch([loop(rim(well.half - 0.6, roof - 0.2)), loop(rim(well.half - 1, ledge + 0.9))], soot);
      shut(b, rim(well.half - 1, ledge + 0.9), gun);
      slab(b, s - 11, s + 11, y, 22, ledge + 0.5, ledge + 2.4, lead, { round: 1.5, bevel: 1.5 });
      slab(b, s - 7, s + 7, y, 3, ledge + 1.4, ledge + 3.1, crimson, { round: 0.3, bevel: 0.5 });
      for (const end of sides) b.box(at(s + end * 13.7), y * U, (ledge + 4) * U, U, 18 * U, 1.2 * U, flame, 1.3);
    }

  // Ten darts parked in two rows, noses in toward the runway.
  for (const side of sides) for (let i = 0; i < 5; i++) dart(b, 258 + i * 29, side * 64, roof - 0.1, -side * 0.5);

  // The gun galleries: a pedestal and a twin turret at each mount.
  for (const s of battery)
    for (const side of sides) {
      pillar(
        b,
        [
          { z: 51, s0: s - 13, s1: s + 13, y: side * mount.y, w: 24 },
          { z: 55.4, s0: s - 13, s1: s + 13, y: side * mount.y, w: 24 },
          { z: mount.z, s0: s - 11.4, s1: s + 11.4, y: side * mount.y, w: 21.4 },
        ],
        gun,
        { cap: soot, round: 5 },
      );
      turret(b, s, side * mount.y, mount.z, mount.size);
    }

  // The bridge arch: two legs on the gun galleries and the house across them.
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 51, s0: 690, s1: 748, y: side * 107, w: 22 },
        { z: 58, s0: 694, s1: 744, y: side * 107, w: 19 },
        { z: 86, s0: 694, s1: 744, y: side * 107, w: 17 },
      ],
      lead,
      { cap: gun, round: 4 },
    );
    slab(b, 700, 738, side * 115.6, 1.8, 61, 80, crimson, { round: 0.5, bevel: 0.6 });
    for (const z of [64, 70, 76])
      slab(b, 693.2, 695, side * 107, 9, z - 1.1, z + 1.1, flame, { round: 0.3, bevel: 0.3, glow: 1.5 });
  }
  sweep(b, arch, span, lead, { step: 24, cap: gun });
  plate(b, arch, span, 688, 748, [15, 16], crimson, { lift: 0.5, cap: blood, step: 30 });
  for (const starboard of [false, true])
    plate(b, arch, span, 688, 748, face(2, 3, starboard, 8), crimson, { lift: 0.5, cap: blood, step: 30 });
  // A band of windows looks forward over the deck, and a shorter one aft.
  slab(b, 674.4, 677, 0, 204, 89.4, 97, soot, { round: 1, bevel: 0.4 });
  for (let i = 0; i < 16; i++)
    slab(b, 673.6, 675.6, (i - 7.5) * 12.5, 8.6, 91, 95.4, Math.abs(i - 7.5) === 2.5 ? flame : lamp, {
      round: 0.8,
      bevel: 0.3,
      glow: 1.6,
    });
  slab(b, 759, 761.6, 0, 112, 90, 96.4, soot, { round: 1, bevel: 0.4 });
  for (let i = 0; i < 8; i++) b.box(at(761.4), (i - 3.5) * 13 * U, 93.2 * U, 2 * U, 8.6 * U, 4 * U, flame, 1.5);
  // The flag bridge on the roof of the house, and the sensor mast.
  pillar(
    b,
    [
      { z: 102, s0: 696, s1: 746, y: 0, w: 66 },
      { z: 107, s0: 698, s1: 744, y: 0, w: 62 },
      { z: 112, s0: 705, s1: 740, y: 0, w: 48 },
    ],
    ash,
    { cap: gun, round: 5 },
  );
  for (let i = 0; i < 6; i++) b.box(at(697.6), (i - 2.5) * 9.4 * U, 105.2 * U, 2.2 * U, 6 * U, 2.4 * U, lamp, 1.5);
  pillar(
    b,
    [
      { z: 111, s0: 714, s1: 732, y: 0, w: 13 },
      { z: 125, s0: 718, s1: 730, y: 0, w: 7 },
      { z: 138, s0: 722, s1: 728, y: 0, w: 3.6 },
    ],
    gun,
    { cap: soot, round: 1.6 },
  );
  slab(b, 722.6, 727.4, 0, 44, 123.4, 125.4, gun, { round: 0.5, bevel: 0.6 });
  for (const side of sides) slab(b, 720, 730, side * 21, 4.4, 122.4, 128.4, ash, { round: 1, bevel: 1.4 });
  slab(b, 716, 733, 0, 2.4, 130.6, 132, gun, { round: 0.4, bevel: 0.5 });
  slab(b, 723.6, 726.4, 0, 2, 137.4, 139, ember, { round: 0.4, bevel: 0.4, glow: 1.8 });

  for (const side of sides) {
    const starboard = side < 0;
    // A crimson stripe along each deck edge, broken at the guns and the arch.
    for (const [from, to] of [
      [56, 122],
      [154, 314],
      [346, 524],
      [556, 684],
      [756, 806],
      [838, 926],
    ])
      plate(b, hull, body, from, to, face(chamfer, 3, starboard, 16), crimson, { lift: 0.5, cap: blood, step: 62 });
    // Armor over the tunnel mouths and over the after hangar, and a rub
    // rail over the launch ports between them.
    band(b, 62, 200, -6, 30, side, crimson, blood);
    band(b, 706, 874, -14, 30, side, crimson, blood);
    band(b, 228, 676, 21, 24.4, side, ash);
    // A row of lit launch ports, each in a heavy frame.
    for (let i = 0; i < 14; i++) {
      const s = 246 + i * 31;
      slab(b, s - 8, s + 8, side * 132.2, 1.8, 2, 16, gun, { round: 0.6, bevel: 0.8 });
      b.box(at(s), side * 133.1 * U, 9 * U, 11.2 * U, 1.4 * U, 8 * U, i % 5 === 2 ? lamp : flame, 1.5);
    }
    // The catwalk gallery: a dark lit wall behind posts and a hand rail.
    slab(b, 223, 837, side * 125.4, 1.2, -40.4, -30.6, soot, { round: 0.4, bevel: 0.5 });
    lights(b, 228, 832, side * 126.1, -33.6, 76, 1.3, flame, 6);
    slab(b, 222, 838, side * 131.5, 0.9, -38.2, -37.1, ash, { round: 0.2, bevel: 0.3 });
    for (let s = 242; s < 838; s += 44)
      slab(b, s - 1.6, s + 1.6, side * 128.7, 8.2, -42.6, -28.4, gun, { round: 0.8, bevel: 0.6 });
    // Armor on the chine under the bow and amidships.
    for (const [from, to] of [
      [58, 168],
      [300, 440],
      [520, 660],
    ])
      plate(b, hull, body, from, to, face(chine, 3, starboard, 16), crimson, { lift: 0.45, cap: blood, step: 20 });
  }
  windows(b, hull, 236, 668, 31, 48, { size: 1.5, skip: 6 });
  windows(b, hull, 716, 866, -22, 16, { size: 1.5, skip: 5, y: 1.2 });
  windows(b, hull, 240, 830, -47, 60, { size: 1.3, skip: 4 });

  // Under the keel: a spine with two turrets, armor fore and aft and four
  // pairs of ordnance doors.
  plate(b, hull, body, 190, 262, keel, crimson, { lift: 0.45, cap: blood, step: 40 });
  plate(b, hull, body, 708, 834, keel, crimson, { lift: 0.45, cap: blood, step: 70 });
  slab(b, 204, 842, 0, 24, floor - 3.4, floor + 1, gun, { round: 1.4, bevel: 3 });
  for (const s of [300, 660]) turret(b, s, 0, floor - 3.4, 11, { normal: [0, -1] });
  for (const s of [352, 414, 476, 538])
    for (const side of sides) {
      slab(b, s, s + 54, side * 48, 44, floor - 1.4, floor + 0.6, gun, { round: 0.5, bevel: 0.5 });
      slab(b, s + 3, s + 51, side * 48, 38, floor - 2.1, floor, soot, { round: 0.4, bevel: 0.4 });
      slab(b, s + 26, s + 28, side * 48, 39, floor - 2.8, floor - 1, gun, { round: 0.3, bevel: 0.3 });
    }

  // The transom, cut for the recovery bay, and the bay behind its frame.
  const tail = section(122.4, ledge - 1.6, -92.4);
  b.patch([loop(shell.at(-1)!), loop(ring(transom, tail))], lead);
  holed(b, transom, tail, [-32, 32, -28, 20], gun);
  const bay = stops(dock, 14, 890, 936).map((s) => hatch(s));
  b.patch(
    bay.map((r) => r.slice(1, 7)),
    ash,
  );
  b.patch(
    bay.map((r) => [...r.slice(6), ...r.slice(0, 2)]),
    soot,
  );
  shut(b, bay[0], pit);
  b.patch([loop(hatch(transom, 5.5)), loop(hatch(936, 5.5))], blood);
  b.patch([loop(hatch(936, 5.5)), loop(hatch(936.8, 4.6)), loop(hatch(936.8, 0.9)), loop(hatch(936))], crimson);
  slab(b, 889, 895, 0, 40, -22.4, 8, gun, { round: 2, bevel: 0.6 });
  slab(b, 894.4, 896, 0, 1.6, -22.4, 7.6, soot, { round: 0.3, bevel: 0.3 });
  slab(b, 894.4, 896.4, 0, 30, 9.4, 11.4, flame, { round: 0.5, bevel: 0.3, glow: 1.2 });
  for (const edge of sides) strip(b, dock, 897, 934, ([, w, lo]) => [edge * (w - 4.6), lo + 0.3], 1.8, 0.9, lamp, 1.5);
  // A light bar over the bay, two long rows of windows and a low armor belt.
  slab(b, 933.2, 935.6, 0, 52, 28, 30.4, lamp, { round: 0.5, bevel: 0.4, glow: 1.3 });
  for (const side of sides) {
    slab(b, 933, 935.8, side * 80, 70, -27, -13, crimson, { round: 1.2, bevel: 0.6 });
    slab(b, 933, 935.4, side * 80, 74, 15, 18, ash, { round: 0.6, bevel: 0.6 });
    for (const z of [33, 3])
      for (let i = 0; i < 8; i++)
        b.box(at(934.2), side * (44 + i * 9.6) * U, z * U, 1.8 * U, 5 * U, 1.8 * U, i % 3 === 1 ? lamp : flame, 1.6);
  }

  // The drive block overhangs the transom. Its roof is the approach to the
  // recovery bay, between two radiator beds.
  sweep(b, drive, engine, lead, { step: 14, cap: soot });
  for (const starboard of [false, true]) {
    plate(b, drive, engine, 868, 970, face(1, 3, starboard, 8), crimson, { lift: 0.5, cap: blood, step: 40 });
    plate(b, drive, engine, 940, 980, face(2, 3, starboard, 8), crimson, { lift: 0.5, cap: blood, step: 40 });
    plate(b, drive, engine, 872, 966, face(0, 3, starboard, 8), crimson, { lift: 0.5, cap: blood, step: 50 });
  }
  // Coolant vents under the block.
  for (const side of sides) {
    slab(b, 884, 958, side * 56, 46, -111.4, -109.4, gun, { round: 0.5, bevel: 0.6 });
    slab(b, 888, 954, side * 56, 38, -112.1, -110, soot, { round: 0.4, bevel: 0.4 });
  }
  slab(b, 931, 984, 0, 60, -35, -28.5, ash, { round: 1.2, bevel: 2 });
  for (const side of sides) {
    slab(b, 940, 980, side * 27, 3, -29.1, -27.9, crimson, { round: 0.3, bevel: 0.3 });
    slab(b, 940, 982, side * 82, 62, -35, -31.4, gun, { round: 1, bevel: 2 });
    for (let i = 0; i < 6; i++)
      slab(b, 944 + i * 6, 947 + i * 6, side * 82, 54, -32, -29.8, soot, { round: 0.3, bevel: 0.4 });
  }
  for (let s = 942; s < 980; s += 9) b.box(at(s), 0, -28.3 * U, 4 * U, 1.6 * U, 0.9 * U, flame, 1.6);
  // Six square nozzles in two groups of three, with an armored strip between.
  for (const side of sides) for (const y of [28, 61, 94]) nozzle(b, 1000, side * y, -72, 28, 46, 15, ash);
  slab(b, 985.4, 989.4, 0, 14, -100, -44, crimson, { round: 1.5, bevel: 0.8 });

  // Two fins at the stern corners, canted outboard, each with a tip lamp.
  const cant = 0.31;
  for (const side of sides) {
    const spar = (s: number, t: number) => point(s, side * (104 + t * Math.sin(cant)), 48 + t * Math.cos(cant));
    blade(
      b,
      [
        { lead: spar(852, 0), trail: spar(946, 0), thick: 9 * U },
        { lead: spar(880, 30), trail: spar(948, 30), thick: 7 * U },
        { lead: spar(910, 62), trail: spar(950, 62), thick: 4.4 * U },
        { lead: spar(918, 70), trail: spar(948, 70), thick: 3.4 * U },
      ],
      [0, Math.cos(cant), -side * Math.sin(cant)],
      lead,
      crimson,
      0.2,
    );
    const [x, y, z] = spar(934, 70.4);
    b.box(x, y, z, 7 * U, 1.6 * U, 1.2 * U, ember, 1.8);
  }

  return b.geometry();
}
