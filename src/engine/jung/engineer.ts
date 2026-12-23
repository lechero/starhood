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
  fillet,
  mirror,
  ease,
  face,
  sweep,
  plate,
  slab,
  pillar,
  blade,
  turret,
  muzzles,
  nozzle,
  lights,
  windows,
  type P2,
  type Rib,
} from './kit';

// The Jung engineering ship. No picture of it exists, so the shape is ours: a
// floating dry dock. Two armored arms reach forward of a workshop block and
// hold a damaged ship in the open slot between them, under three portal
// cranes. Everything is in thousandths of the length, measured from the arm
// tips.

// The arm decks, the floor of the slot and the workshop roof.
const deck = 42,
  floor = -30,
  roof = 66;
// The slot is 130 wide. Each arm is drawn about its own line, and its
// section about a datum inside it.
const slot = 65,
  line = 87.5,
  datum = 30;

// Station, reach inboard and outboard of the arm's line, deck and bottom.
// The tip is a chisel: the sole rakes up and the slot mouth flares.
const arm = [
  [0, 9, 15, 38, 12],
  [5, 11, 17, 41.4, 8],
  [12, 13.6, 19, 42, 2],
  [40, 20.5, 22.5, 42, -22],
  [62, 22.3, 22.5, 42, -41],
  [74, 22.5, 22.5, 42, -47],
  [84, 22.5, 22.5, 42, -48],
  [96, 22.5, 22.5, 42, -48],
  [656, 22.5, 22.5, 42, -48],
];
// An upright wall to the slot, a flat deck, a chamfered outer shoulder and a
// chine drawn in to the sole. The starboard arm is the mirror of the port.
const limb =
  (side: number) =>
  ([, inner, outer, top, bottom]: number[]) => {
    const chine = Math.min(26, (top - bottom) * 0.3);
    const corners: P2[] = [
      [-inner, bottom + 5],
      [-inner, top - 4],
      [4 - inner, top],
      [outer - 9, top],
      [outer, top - 9],
      [outer, bottom + chine],
      [outer - Math.min(12, outer * 0.55), bottom],
      [5 - inner, bottom],
    ];
    return fillet(
      corners.map(([y, z]): P2 => [side * y, z - datum]),
      2.4,
      3,
    );
  };
// Ring points of one flat of the arm: 0 slot wall, 1 slot lip, 2 deck,
// 3 shoulder, 4 belt, 5 chine, 6 sole.
const flat = (n: number): [number, number] => [n * 4 + 3, (n + 1) * 4];

// The keel deck that floors the slot: station, half width, top and bottom.
const bed = [
  [78, 69, -43, -46.5],
  [88, 69, -31.6, -46.5],
  [97, 69, floor, -46.5],
  [110, 69, floor, -46.5],
  [656, 69, floor, -46.5],
];
const tray = ([, half, top, bottom]: number[]) =>
  fillet(
    [
      [-half, bottom],
      [half, bottom],
      [half, top],
      [-half, top],
    ],
    1.2,
    2,
  );

// The workshop block: station, half beam, roof and bottom.
const shop = [
  [650, 110, roof, -64],
  [668, 110, roof, -66],
  [862, 110, roof, -66],
  [884, 108, 64, -63],
  [900, 98, 55, -55],
  [906, 91, 47.5, -47.5],
];
const works = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.62, bottom],
      [half, bottom + 24],
      [half, top - 13],
      [half - 11, top],
    ]),
    2.6,
    3,
  );
// The drive block behind it.
const drive = [
  [892, 94, 50, -50],
  [960, 93, 49, -49],
  [976, 92, 48, -48],
  [984, 88, 45, -45],
];
const transom = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 9, bottom],
      [half, bottom + 9],
      [half, top - 9],
      [half - 9, top],
    ]),
    3,
    3,
  );

// The part-built hull section on the cradle floor: station, half beam,
// crown and keel. It tapers toward its own bow.
const hulk = [
  [212, 24, 36, -10],
  [250, 36, 46, -19],
  [300, 44, 51, -23],
  [352, 47, 53, -24],
  [438, 47, 53, -24],
];
// Its frames stop short of the centreline, so the crown is still open.
const frame = ([, half, top, bottom]: number[]) => {
  const h = top - bottom;
  return fillet(
    mirror([
      [half * 0.48, bottom],
      [half, bottom + h * 0.3],
      [half, top - h * 0.3],
      [half * 0.7, top],
      [half * 0.32, top],
    ]),
    3,
    3,
  );
};
const ribs = [224, 276, 328, 380, 432];
// The way out of the frame outline at one ring point.
const out = (outline: P2[], i: number): P2 => {
  const n = outline.length,
    [y, z] = outline[i],
    a = outline[(i + n - 1) % n],
    c = outline[(i + 1) % n],
    d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
    ny = (c[1] - a[1]) / d,
    nz = (a[0] - c[0]) / d;
  return ny * y + nz * (z - 15) < 0 ? [-ny, -nz] : [ny, nz];
};
// One frame: a square bar bent round the outline, open at the crown.
function rib(b: HullBuilder, s: number, thick: number, depth: number, paint: number) {
  const outline = frame(ease(hulk, s)),
    n = outline.length;
  b.loft(
    Array.from({ length: n }, (_, j) => {
      const i = (j + n / 2) % n,
        [y, z] = outline[i],
        [ny, nz] = out(outline, i);
      return [
        [s - thick / 2, 0],
        [s + thick / 2, 0],
        [s + thick / 2, depth],
        [s - thick / 2, depth],
      ].map(([x, d]) => point([x, y - ny * d, z - nz * d]));
    }),
    paint,
  );
}
// A stringer that follows one ring point of the frames, set inside them.
const stringer =
  (index: number, size = 1.8) =>
  (k: number[]): P2[] => {
    const outline = frame(k),
      [y, z] = outline[index],
      [ny, nz] = out(outline, index),
      cy = y - ny * (size + 0.9),
      cz = z - nz * (size + 0.9);
    return [
      [cy - size, cz - size],
      [cy + size, cz - size],
      [cy + size, cz + size],
      [cy - size, cz + size],
    ];
  };

// A point in thousandths, and a line between two of them: where a distance
// along it and two offsets across it fall in model units.
type P3 = [s: number, y: number, z: number];
const point = ([s, y, z]: P3 | number[]): Vec3 => [at(s), y * U, z * U];
const shift = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const member = (a: P3, c: P3) => {
  const p = point(a),
    run = shift(point(c), p, -1),
    length = Math.hypot(...run),
    along = run.map((v) => v / length) as Vec3;
  // The width lies across the keel unless the member runs that way.
  const ref: Vec3 = Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
    raw = shift(ref, along, -(ref[0] * along[0] + ref[1] * along[1] + ref[2] * along[2])),
    size = Math.hypot(...raw),
    wide = raw.map((v) => v / size) as Vec3,
    deep: Vec3 = [
      along[1] * wide[2] - along[2] * wide[1],
      along[2] * wide[0] - along[0] * wide[2],
      along[0] * wide[1] - along[1] * wide[0],
    ];
  return {
    length: length / U,
    place: (d: number, i: number, j: number) => shift(shift(shift(p, along, d * U), wide, i * U), deep, j * U),
  };
};
// A straight rounded bar between two points, w across and h deep, with its
// ends drawn in.
function strut(b: HullBuilder, a: P3, c: P3, w: number, h: number, paint: number, cap = paint) {
  const { length, place } = member(a, c),
    r = Math.min(w, h) * 0.2,
    e = Math.min(r, length * 0.3);
  const section = (d: number, inset: number) =>
    fillet(
      [
        [-w / 2 + inset, -h / 2 + inset],
        [w / 2 - inset, -h / 2 + inset],
        [w / 2 - inset, h / 2 - inset],
        [-w / 2 + inset, h / 2 - inset],
      ],
      r,
      2,
    ).map(([i, j]) => place(d, i, j));
  b.skin([section(0, e), section(e, 0), section(length - e, 0), section(length, e)], paint, cap);
}
// A round member turned about the line between two points. The profile
// lists a distance along and a radius.
function turned(
  b: HullBuilder,
  a: P3,
  c: P3,
  profile: (length: number) => number[][],
  paint: number,
  cap = paint,
  n = 10,
) {
  const { length, place } = member(a, c);
  b.skin(
    profile(length).map(([d, r]) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i * Math.PI * 2) / n;
        return place(d, r * Math.cos(t), r * Math.sin(t));
      }),
    ),
    paint,
    cap,
  );
}
const rod = (b: HullBuilder, a: P3, c: P3, r: number, paint: number, cap = paint, n = 8) =>
  turned(
    b,
    a,
    c,
    (l) => [
      [0, r],
      [l, r],
    ],
    paint,
    cap,
    n,
  );
// A pressure tank with domed ends.
const tank = (r: number) => (l: number) => [
  [0, r * 0.45],
  [r * 0.25, r * 0.82],
  [r * 0.7, r],
  [l - r * 0.7, r],
  [l - r * 0.25, r * 0.82],
  [l, r * 0.45],
];
// A slab whose end bevel never runs deeper than its section allows.
function pad(
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z0: number,
  z1: number,
  paint: number,
  o: { round?: number; bevel?: number; cap?: number; glow?: number } = {},
) {
  const thin = Math.min(w, z1 - z0);
  slab(b, s0, s1, y, w, z0, z1, paint, { ...o, bevel: Math.min(o.bevel ?? o.round ?? thin * 0.18, thin * 0.4) });
}
// A welding lamp: a bright point with a hotter core.
function spark(b: HullBuilder, [s, y, z]: P3, tint: number) {
  b.box(at(s), y * U, z * U, 2.6 * U, 2.6 * U, 2.2 * U, tint, 2.4);
  b.box(at(s), y * U, (z + 1.3) * U, 1.2 * U, 1.2 * U, 1.2 * U, lamp, 3);
}

// A portal crane across the slot at one station: two A-frame legs on trucks,
// a bridge beam with hazard sleeves, a trolley with its cab, and a hook block
// on a cable. The middle crane carries an armor plate on a spreader.
const reach = 85,
  under = 108,
  over = 121;
function crane(b: HullBuilder, s: number, hook: number, load = false) {
  for (const side of sides) {
    const y = side * reach;
    for (const rail of [-6.5, 6.5]) b.box(at(s), (y + rail) * U, (deck + 0.5) * U, 68 * U, 1.8 * U, 1.8 * U, soot);
    pad(b, s - 17, s + 17, y, 18, deck + 0.8, deck + 6, gun, { round: 1.4, bevel: 3 });
    for (const end of [-1, 1])
      strut(b, [s + end * 13, y, deck + 4.5], [s + end * 3, side * (reach - 3), under + 3], 9, 6, lead);
    strut(b, [s - 9.6, side * (reach - 1.4), 76], [s + 9.6, side * (reach - 1.4), 76], 6, 4.6, gun);
    pad(b, s - 6.6, s + 6.6, side * (reach + 6.2), 1.6, under - 0.7, over + 0.7, crimson, { round: 1.4, bevel: 1 });
    for (const band of [30, 50, 70])
      pad(b, s - 6.8, s + 6.8, side * band, 9, under - 0.8, over + 0.8, crimson, { round: 1.8, bevel: 1.2 });
  }
  pad(b, s - 6, s + 6, 0, 2 * (reach + 6), under, over, lead, { round: 2, bevel: 1.4 });
  // The trolley straddles the beam, with the hoist under it.
  pad(b, s - 9, s + 9, 0, 24, over - 1, over + 3.4, soot, { round: 1, bevel: 2 });
  pad(b, s - 10, s + 10, 0, 20, under - 5, under + 1, gun, { round: 1.2, bevel: 2 });
  for (const end of [-1, 1])
    pad(b, s + end * 6.6 - 1.1, s + end * 6.6 + 1.1, 0, 22, under - 2, over + 1, gun, { round: 0.8, bevel: 0.4 });
  // The cab hangs from the forward side of the trolley.
  pad(b, s - 23, s - 9, 0, 17, under - 13, under - 1.5, ash, { round: 2, bevel: 2 });
  pad(b, s - 23.6, s - 22, 0, 12, under - 9.6, under - 5, lamp, { round: 0.6, bevel: 0.3, glow: 1.6 });
  for (const side of sides)
    pad(b, s - 20.4, s - 12, side * 8.7, 1, under - 9.6, under - 5, flame, { round: 0.4, bevel: 0.3, glow: 1.5 });
  rod(b, [s, 0, hook + 6], [s, 0, under - 4], 0.9, soot, soot, 6);
  pad(b, s - 4, s + 4, 0, 10, hook, hook + 7, crimson, { round: 1.6, bevel: 1.2, cap: blood });
  rod(b, [s, 0, hook - 5], [s, 0, hook + 0.5], 1.2, gun);
  pad(b, s - 3.2, s + 1.2, 0, 2.4, hook - 7, hook - 4.4, gun, { round: 0.6, bevel: 0.5 });
  if (!load) return;
  pad(b, s - 20, s + 20, 0, 3.4, hook - 10, hook - 6.4, gun, { round: 0.8, bevel: 1.5 });
  for (const end of [-1, 1]) {
    rod(b, [s + end * 15, 0, hook - 16], [s + end * 15, 0, hook - 9], 1, soot, soot, 6);
    for (const side of sides)
      rod(b, [s + end * 18, 0, hook - 8.4], [s + end * 19, side * 14, hook - 15.6], 0.5, soot, soot, 4);
  }
  pad(b, s - 22, s + 22, 0, 34, hook - 18.8, hook - 15.6, crimson, { round: 1.2, bevel: 2.4, cap: blood });
}

// One twin turret on the deck at each arm tip: station, offset and size.
const prow = [60, 85, 15];
// Their four muzzles bear on the bow, in model units.
export const engineerMuzzles: Vec3[] = sides.flatMap((side) => muzzles(prow[0], side * prow[1], deck, prow[2]));

export function engineerGeometry() {
  const b = new HullBuilder();

  for (const side of sides) {
    const shape = limb(side),
      o = { y: side * line, z: datum },
      wall = side * (line + 22.5),
      inner = side * slot,
      y = side * reach;
    sweep(b, arm, shape, lead, { ...o, step: 6, to: 96, cap: crimson });
    sweep(b, arm, shape, lead, { ...o, step: 40, from: 96, cap: gun });
    // Hazard bands round each prow, from the belt under the sole to the slot
    // wall.
    for (const from of [4, 22, 40])
      plate(b, arm, shape, from, from + 10, [19, 4], crimson, { ...o, lift: 0.5, cap: blood, step: 3 });
    // Crimson along the outer shoulder, broken where the cranes stand, and
    // hazard dashes along the lip of the slot.
    for (const [from, to] of [
      [80, 126],
      [174, 306],
      [354, 486],
      [534, 614],
    ])
      plate(b, arm, shape, from, to, flat(3), crimson, { ...o, lift: 0.5, cap: blood, step: 40 });
    for (let s = 74; s < 606; s += 24)
      plate(b, arm, shape, s, s + 14, flat(1), crimson, { ...o, lift: 0.45, cap: blood, step: 14 });
    for (const [from, to] of [
      [112, 300],
      [330, 600],
    ])
      plate(b, arm, shape, from, to, flat(6), crimson, { ...o, lift: 0.45, cap: blood, step: 50 });

    // The outer wall: a lit gallery, a workboat bay with a landing sill, a
    // service trunk and the joints between hull modules.
    lights(b, 100, 612, wall, 25.5, 64, 1.6, flame, 6);
    pad(b, 172, 272, wall + side * 0.2, 1.8, -19, 13, gun, { round: 1.2, bevel: 0.7 });
    pad(b, 177, 267, wall + side * 0.9, 1.6, -15, 9, pit, { round: 1, bevel: 0.6 });
    for (let i = 0; i < 5; i++)
      pad(b, 183 + i * 17, 190 + i * 17, wall + side * 1.7, 1.2, -11.5, -8, i === 3 ? lamp : flame, {
        round: 0.4,
        glow: 1.6,
      });
    pad(b, 174, 270, wall + side * 2, 5, -21.5, -18.6, ash, { round: 1, bevel: 1.1 });
    pad(b, 300, 600, wall + side * 0.9, 4.6, -6, 12, lead, { round: 1.4, bevel: 1.8 });
    pad(b, 316, 584, wall + side * 3.3, 1, 0.5, 5.5, crimson, { round: 0.4, bevel: 0.4 });
    for (const s of [96, 284, 472])
      pad(b, s - 0.9, s + 0.9, wall + side * 0.1, 1.2, -21, 32, gun, { round: 0.3, bevel: 0.2 });

    turret(b, prow[0], side * prow[1], deck, prow[2]);
    // A mooring winch behind the turret.
    for (const cheek of [-8, 8]) pad(b, 90, 106, y + cheek, 2.4, deck - 0.4, deck + 9, gun, { round: 0.8, bevel: 2 });
    rod(b, [98, y - 7, deck + 5.4], [98, y + 7, deck + 5.4], 3.4, pale, pale, 10);

    // Stores on the deck: two stacks of spare armor plates, a rack of pipes
    // and a pile of girders on bearers.
    for (const [s0, n] of [
      [194, 4],
      [240, 3],
    ])
      for (let j = 0; j < n; j++) {
        const jog = j % 2 ? 1.2 : -0.8;
        pad(
          b,
          s0 + jog,
          s0 + 38 + jog,
          y + side * jog * 0.6,
          22 - (j % 2),
          deck - 0.2 + j * 2.7,
          deck + 2.2 + j * 2.7,
          j % 2 ? blood : crimson,
          { round: 0.7, bevel: 1.2 },
        );
      }
    for (const s of [382, 420, 458]) {
      pad(b, s - 2, s + 2, y, 25, deck - 0.4, deck + 2, gun, { round: 0.6, bevel: 0.6 });
      for (const post of [-11.2, 11.2])
        pad(b, s - 1.6, s + 1.6, y + post, 2.6, deck, deck + 12.5, gun, { round: 0.6, bevel: 0.5 });
    }
    for (let i = 0; i < 4; i++)
      rod(b, [372, y + (i - 1.5) * 4.9, deck + 4.3], [468, y + (i - 1.5) * 4.9, deck + 4.3], 2.3, pale, pit);
    for (let i = 0; i < 3; i++)
      rod(
        b,
        [376, y + (i - 1) * 4.9, deck + 8.4],
        [464, y + (i - 1) * 4.9, deck + 8.4],
        2.3,
        i === 1 ? ash : pale,
        pit,
      );
    for (const s of [560, 600]) pad(b, s - 1.5, s + 1.5, y, 22, deck - 0.4, deck + 1.6, gun, { round: 0.5 });
    for (let i = 0; i < 3; i++)
      pad(b, 552, 610, y + (i - 1) * 6.4, 4.6, deck + 1.4, deck + 6, i === 1 ? gun : ash, {
        round: 0.5,
        bevel: 0.8,
      });
    for (let i = 0; i < 2; i++)
      pad(b, 556, 606, y + (i - 0.5) * 6.4, 4.6, deck + 6.3, deck + 10.8, ash, { round: 0.5, bevel: 0.8 });

    // The slot wall: a lit gallery band, fender posts, gas lines and a row
    // of lamps at the foot.
    pad(b, 106, 604, inner - side * 0.3, 1.4, 20, 27.5, soot, { round: 0.4, bevel: 2 });
    lights(b, 112, 598, side * 63.5, 23.8, 54, 1.8, flame, 5);
    for (let s = 128; s < 600; s += 47)
      pad(b, s - 3.5, s + 3.5, inner - side * 0.9, 3.2, -27, 34, soot, { round: 1, bevel: 1.5 });
    rod(b, [106, side * 63.2, 7], [486, side * 63.2, 7], 1.5, pale, pit, 6);
    rod(b, [106, side * 63.2, 11.4], [486, side * 63.2, 11.4], 1.5, ash, pit, 6);
    lights(b, 104, 608, side * 64.6, -27, 28, 1.4, flame, 4);

    // A manipulator folded against the slot wall: shoulder drum, upper arm,
    // elbow, forearm laid back over it, wrist and claw.
    const hand = side * 58;
    rod(b, [564, side * 66, 6], [564, side * 53.5, 6], 7.5, gun, soot, 12);
    strut(b, [564, hand, 6], [500, hand, 24], 6, 8, ash);
    rod(b, [556, side * 55.6, 12.6], [522, side * 55.6, 22], 1.3, pale, pit, 6);
    rod(b, [500, side * 62, 24], [500, side * 54, 24], 5.5, gun, soot, 10);
    strut(b, [500, hand, 24], [552, hand, 34], 5, 6.4, ash);
    pad(b, 514, 524, hand, 6, 26.2, 34.2, crimson, { round: 1, bevel: 1 });
    rod(b, [552, side * 61, 34], [552, side * 55, 34], 3.6, gun, soot, 10);
    for (const jaw of [-1, 1]) strut(b, [552, hand, 34], [567, hand, 34 + jaw * 4.6], 3, 2.4, gun);
  }

  // The floor of the slot, with a hazard ramp at its mouth, a keel track,
  // two shore tracks and deck joints.
  sweep(b, bed, tray, gun, { step: 80, cap: soot });
  plate(b, bed, tray, 79, 96, [8, 9], crimson, { lift: 0.4, cap: blood, step: 4 });
  pad(b, 100, 614, 0, 20, floor - 0.6, floor + 1.4, lead, { round: 0.5, bevel: 4 });
  for (const side of sides) {
    pad(b, 104, 610, side * 44, 6, floor - 0.6, floor + 1.2, lead, { round: 0.5, bevel: 3 });
    pad(b, 112, 200, side * 27, 16, floor - 0.6, floor + 0.7, ash, { round: 0.4, bevel: 3 });
    pad(b, 452, 540, side * 27, 16, floor - 0.6, floor + 0.7, ash, { round: 0.4, bevel: 3 });
    pad(b, 556, 604, side * 27, 16, floor - 0.6, floor + 0.9, crimson, { round: 0.4, bevel: 3 });
  }
  for (let s = 150; s < 610; s += 92)
    pad(b, s - 0.8, s + 0.8, 0, 130, floor - 0.6, floor + 0.6, soot, { round: 0.2, bevel: 0.2 });
  // Under it: a spine, cross girders and belly plates.
  pad(b, 100, 644, 0, 18, -54, -45, gun, { round: 2, bevel: 3.6 });
  for (let s = 124; s < 620; s += 70) {
    pad(b, s - 3, s + 3, 0, 142, -47.4, -45.5, lead, { round: 0.6, bevel: 0.8 });
    if (s % 140 === 124)
      for (const side of sides)
        pad(b, s + 10, s + 60, side * 38, 44, -47.3, -46, crimson, { round: 0.5, bevel: 2, cap: blood });
  }

  for (const [s, hook, load] of [
    [150, 92, false],
    [330, 80, true],
    [510, 66, false],
  ] as [number, number, boolean][])
    crane(b, s, hook, load);

  // The hull section in the cradle: frames, stringers and a keel on blocks,
  // shored from the floor, plated from its after end forward.
  for (const s of ribs) {
    rib(b, s, 5, 6, pale);
    pad(b, s - 6, s + 6, 0, 18, floor - 0.5, ease(hulk, s)[3] + 0.4, gun, { round: 1, bevel: 1.5 });
  }
  for (const index of [6, 9, 17, 22, 30, 33]) sweep(b, hulk, stringer(index), gun, { step: 30, from: 222, to: 434 });
  sweep(
    b,
    hulk,
    ([, , , bottom]) => [
      [-3.5, bottom + 0.6],
      [3.5, bottom + 0.6],
      [3.5, bottom + 6],
      [-3.5, bottom + 6],
    ],
    gun,
    { step: 30, from: 216, to: 436 },
  );
  for (const s of ribs.slice(1))
    for (const side of sides) {
      const [, half, top, bottom] = ease(hulk, s);
      strut(b, [s, side * 59, floor - 0.5], [s, side * (half - 1), bottom + (top - bottom) * 0.3 + 3], 2.6, 2.6, ash);
    }
  for (const [from, range, paint] of [
    [304, [37, 2], gun],
    [340, [3, 5], crimson],
    [340, [34, 36], crimson],
    [372, [6, 9], lead],
    [372, [30, 33], lead],
    [402, [10, 13], ash],
    [402, [26, 29], ash],
  ] as [number, [number, number], number][])
    plate(b, hulk, frame, from, 436, range, paint, { lift: 0.7, cap: paint === crimson ? blood : soot, step: 12 });
  pad(b, 404, 436, 0, 38, 52.4, 54.8, lead, { round: 0.8, bevel: 1.5 });
  const crown = ease(hulk, ribs[0])[2];
  pad(b, ribs[0] - 3, ribs[0] + 3, 0, 16, crown - 1.2, crown + 1, gun, { round: 0.6, bevel: 0.8 });
  // Two welding lamps on the centreline: at the edge of the crown plate and
  // on the tie across the first frame.
  spark(b, [403, 0, 55.8], ember);
  spark(b, [ribs[0], 0, crown + 2], flame);

  // The workshop: a tower each side where the arms join it, a lintel across
  // the slot and a pier between two deep door bays.
  for (const side of sides) pad(b, 618, 656, side * 89, 50, -62, 70, lead, { round: 5, bevel: 3, cap: gun });
  pad(b, 622, 656, 0, 132, 36, 68, lead, { round: 2, bevel: 1, cap: gun });
  pad(b, 624, 656, 0, 132, -62, -44, gun, { round: 4, bevel: 6 });
  pad(b, 620, 652, 0, 10, floor - 1, 37, lead, { round: 1.5, bevel: 1 });
  sweep(b, shop, works, lead, { step: 24, cap: pit });
  pad(b, 620.6, 623, 0, 124, 37, 43, crimson, { round: 1, bevel: 1, cap: blood });
  for (const side of sides) {
    const door = side * 34.75;
    // A roller shutter two thirds down, with a hazard bar along its foot.
    pad(b, 630.6, 632, door, 60.5, -8.6, 36.5, soot, { round: 0.6, bevel: 0.3 });
    for (let i = 0; i < 9; i++)
      pad(b, 628, 631.4, door, 60.5, 32.2 - i * 5, 36.5 - i * 5, ash, { round: 1.2, bevel: 0.6 });
    pad(b, 627, 632.4, door, 60.5, -12.5, -7.5, crimson, { round: 1, bevel: 0.6, cap: blood });
    // Lamps on the back wall of the bay, seen under the shutter.
    for (let i = 0; i < 4; i++)
      pad(b, 648.8, 650.5, side * (12 + i * 15), 8, -21.5, -17.5, i === 2 ? lamp : flame, {
        round: 0.8,
        bevel: 0.3,
        glow: 1.6,
      });
    pad(b, 640, 650.4, side * 34, 30, floor - 0.4, floor + 6, soot, { round: 1, bevel: 1 });
    for (let i = 0; i < 3; i++)
      pad(b, 620.8, 622.8, side * (16 + i * 20), 6, 57, 59.8, flame, { round: 0.6, bevel: 0.3, glow: 1.5 });
    // A vent panel on the face of each tower.
    pad(b, 617.2, 619.4, side * 89, 30, 48, 63, soot, { round: 1, bevel: 0.5 });
    for (let i = 0; i < 3; i++)
      pad(b, 616.5, 619, side * 89, 26, 50 + i * 4.2, 52.4 + i * 4.2, gun, { round: 0.6, bevel: 0.4 });
  }

  // The crimson band round the workshop, armor on the chines and a belt
  // sponson each side with a shuttered stores hatch.
  plate(b, shop, works, 804, 824, [0, 31], crimson, { lift: 0.55, cap: blood, step: 20 });
  plate(b, shop, works, 804, 824, [31, 0], crimson, { lift: 0.55, cap: blood, step: 20 });
  for (const starboard of [false, true])
    plate(b, shop, works, 676, 796, face(0, 3, starboard), crimson, { lift: 0.5, cap: blood, step: 40 });
  windows(b, shop, 664, 798, 40, 24, { size: 1.8, skip: 6 });
  for (const side of sides) {
    pad(b, 668, 796, side * 110.4, 6, -36, 24, lead, { round: 2.4, bevel: 2.4 });
    pad(b, 682, 782, side * 113.5, 1.2, -28, 16, crimson, { round: 0.8, bevel: 0.5, cap: blood });
    pad(b, 706, 758, side * 114.1, 1.2, -22, 8, soot, { round: 0.8, bevel: 0.5 });
    for (let i = 0; i < 5; i++)
      pad(b, 708, 756, side * 114.6, 1.4, -20.4 + i * 5.4, -17 + i * 5.4, gun, { round: 0.4, bevel: 0.4 });
    for (let i = 0; i < 4; i++)
      pad(b, 834 + i * 11, 841 + i * 11, side * 110.3, 1.4, -20, 30, soot, { round: 0.6, bevel: 1.5 });
    // Landing skids under the block.
    pad(b, 676, 880, side * 40, 12, -68.5, -64, gun, { round: 1.6, bevel: 1.8 });
  }
  pad(b, 716, 800, 0, 40, -67.2, -65, soot, { round: 1.4, bevel: 3 });

  // The roof: a turret forward, the bridge tower on a raised deck, then a
  // vent house between gas tanks.
  turret(b, 672, 0, roof, 14);
  pad(b, 694, 800, 0, 150, roof - 0.6, roof + 1.4, ash, { round: 0.8, bevel: 3 });
  pillar(
    b,
    [
      { z: roof, s0: 704, s1: 792, y: 0, w: 56 },
      { z: 78, s0: 708, s1: 790, y: 0, w: 50 },
      { z: 91, s0: 712, s1: 788, y: 0, w: 46 },
    ],
    lead,
    { cap: gun },
  );
  pad(b, 692, 790, 0, 66, 89, 108, lead, { round: 4, bevel: 3, cap: gun });
  // One window band round the front and sides of the bridge.
  pad(b, 691.3, 693.2, 0, 58, 95.5, 103, soot, { round: 0.8, bevel: 0.4 });
  for (let i = -3; i <= 3; i++)
    pad(b, 690.6, 692.9, i * 8, 6.2, 96.8, 101.7, i === 1 ? flame : lamp, { round: 0.8, bevel: 0.3, glow: 1.6 });
  for (const side of sides) {
    pad(b, 698, 786, side * 33.2, 1.4, 95.5, 103, soot, { round: 0.6, bevel: 1 });
    for (let i = 0; i < 7; i++)
      pad(b, 702 + i * 12, 711 + i * 12, side * 34, 1.2, 96.8, 101.7, i === 5 ? flame : lamp, {
        round: 0.6,
        bevel: 0.3,
        glow: 1.6,
      });
    strut(b, [714, side * 17, 74], [696, side * 17, 91], 4, 4, gun);
    pad(b, 716, 762, side * 60, 28, roof + 0.9, roof + 2.8, crimson, { round: 1, bevel: 3, cap: blood });
    // Gas tanks in their saddles.
    for (const s of [842, 868])
      pad(b, s - 2, s + 2, side * 48.5, 36, roof - 3, roof + 5, gun, { round: 1, bevel: 0.6 });
    for (const offset of [40, 57])
      turned(b, [828, side * offset, roof + 9], [882, side * offset, roof + 9], tank(7.4), ash, gun, 12);
  }
  pad(b, 716, 776, 0, 44, 107.4, 110, ash, { round: 1, bevel: 3 });
  pad(b, 742, 750, 0, 56, 109.4, 111.6, gun, { round: 0.8, bevel: 1 });
  rod(b, [770, 0, 109], [770, 0, 111.6], 0.9, soot, soot, 6);
  b.box(at(770), 0, 112 * U, 1.2 * U, 1.2 * U, 1.2 * U, ember, 2);
  pillar(
    b,
    [
      { z: roof - 3, s0: 830, s1: 884, y: 0, w: 40 },
      { z: roof + 8, s0: 834, s1: 880, y: 0, w: 34 },
    ],
    gun,
    { cap: soot },
  );
  for (let i = 0; i < 4; i++)
    pad(b, 838 + i * 10.4, 844 + i * 10.4, 0, 28, roof + 7.4, roof + 9.4, ash, { round: 0.6, bevel: 1 });

  // Two short fins, canted outboard, with crimson leading edges.
  const cant = 0.39;
  for (const side of sides) {
    const fin = (s0: number, s1: number, z: number, thick: number): Rib => {
      const y = side * (88 + (z - 44) * Math.tan(cant));
      return { lead: point([s0, y, z]), trail: point([s1, y, z]), thick: thick * U };
    };
    blade(
      b,
      [fin(834, 918, 44, 12), fin(850, 920, 72, 9), fin(868, 922, 98, 6)],
      [0, Math.cos(cant), -side * Math.sin(cant)],
      lead,
      crimson,
      0.16,
    );
  }

  // The drive block, with four square nozzles in a row and cooling louvres
  // above and below them.
  sweep(b, drive, transom, lead, { step: 30, cap: soot });
  plate(b, drive, transom, 900, 972, face(3), ash, { lift: 0.5, cap: gun, step: 40 });
  plate(b, drive, transom, 900, 972, [31, 0], gun, { lift: 0.5, cap: soot, step: 40 });
  for (let i = 0; i < 3; i++) pad(b, 910 + i * 20, 922 + i * 20, 0, 110, 50.2, 52, soot, { round: 0.6, bevel: 0.7 });
  for (const starboard of [false, true])
    plate(b, drive, transom, 906, 970, face(1, 3, starboard), ash, { lift: 0.45, cap: gun, step: 40 });
  for (const side of sides) {
    for (const offset of [22, 66]) nozzle(b, 1000, side * offset, 0, 40, 40, 18, ash);
    for (const z of [26.5, 33])
      pad(b, 983, 988, 0, 150, side * z - 1.7, side * z + 1.7, ash, { round: 0.8, bevel: 1.2 });
    lights(b, 912, 964, side * 94.6, 0, 12, 1.6, flame, 4);
  }
  return b.geometry();
}
