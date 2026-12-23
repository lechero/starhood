import type { Vec3 } from '../../lib/astro/kepler';
import type { HullBuilder } from '../aurora/mesh';

// Jung hulls are 400 units long with the bow at x = 200 and +Y to port, like
// the hulls in canon-hulls.ts. Positions are thousandths of the length.
export const U = 0.4;
export const at = (s: number) => 200 - s * U;
export const sides = [-1, 1];

// Gunmetal under crimson plates: the Jung livery. The ash, crimson and ember
// match the Jung fighter in jung-fighter.ts.
export const pale = 0xb9bcc2,
  ash = 0x858a92,
  lead = 0x666a72,
  gun = 0x4a4e57,
  soot = 0x26272e,
  pit = 0x0b0c11,
  crimson = 0xa8361f,
  blood = 0x6f1d12,
  ember = 0xff6a2a,
  flame = 0xffa64a,
  lamp = 0xffd9a0,
  glass = 0x1b2230;

export type P2 = [y: number, z: number];
type Paint = { cap?: number; glow?: number; step?: number; y?: number; z?: number; from?: number; to?: number };

// Monotone between knots, so flat decks stay flat.
export function ease(knots: number[][], s: number) {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < s) i++;
  const a = knots[i - 1],
    b = knots[i],
    d = b[0] - a[0],
    t = Math.min(1, Math.max(0, (s - a[0]) / d));
  const slope = (j: number, k: number) => {
    const l = knots[j - 1],
      m = knots[j],
      r = knots[j + 1];
    if (!l || !r) return (b[k] - a[k]) / d;
    const p = (m[k] - l[k]) / (m[0] - l[0]),
      q = (r[k] - m[k]) / (r[0] - m[0]);
    return p * q > 0 ? (2 * p * q) / (p + q) : 0;
  };
  return a.map((_, k) => {
    if (!k) return s;
    const u = 1 - t;
    return (
      a[k] * u * u * (1 + 2 * t) + b[k] * t * t * (1 + 2 * u) + d * t * u * (u * slope(i - 1, k) - t * slope(i, k))
    );
  });
}

// Every knot, with the spans between them divided to at most one step.
export function stops(knots: number[][], step = 8, from = knots[0][0], to = knots.at(-1)![0]) {
  const marks = [from, ...knots.map((k) => k[0]).filter((s) => s > from && s < to), to];
  return marks.flatMap((s, i) => {
    if (!i) return [s];
    const n = Math.max(1, Math.ceil((s - marks[i - 1]) / step));
    return Array.from({ length: n }, (_, j) => marks[i - 1] + ((s - marks[i - 1]) * (j + 1)) / n);
  });
}

// Round every corner of a closed outline. Each corner becomes k + 1 points,
// so two outlines with the same corners always match point for point.
export function fillet(corners: P2[], radius: number, k = 3): P2[] {
  const n = corners.length;
  return corners.flatMap((p, i) => {
    const a = corners[(i + n - 1) % n],
      c = corners[(i + 1) % n];
    const reach = (q: P2): P2 => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        t = Math.min(Math.max(radius, 0.05), 0.46 * d) / d;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const start = reach(a),
      end = reach(c);
    return Array.from({ length: k + 1 }, (_, j): P2 => {
      const u = j / k,
        v = 1 - u;
      return [
        v * v * start[0] + 2 * u * v * p[0] + u * u * end[0],
        v * v * start[1] + 2 * u * v * p[1] + u * u * end[1],
      ];
    });
  });
}
// A half outline runs up the port side from keel to crown. Neither end sits
// on the centreline, so the keel and the crown are flats of their own.
export const mirror = (half: P2[]): P2[] => [...half, ...half.map(([y, z]): P2 => [-y, z]).reverse()];
// Flat keel, flared chine, upright belt, chamfered shoulder and flat deck.
// The beam is widest at the belt, between the chine and the shoulder.
export const armored = (
  half: number,
  top: number,
  bottom: number,
  deck = 0.6,
  keel = 0.5,
  belt = 0.3,
  chine = 0.3,
  radius = 2,
  k = 3,
) => {
  const h = top - bottom;
  return fillet(
    mirror([
      [half * keel, bottom],
      [half, bottom + h * chine],
      [half, top - h * belt],
      [half * deck, top],
    ]),
    radius,
    k,
  );
};
// The points of one face of an armored section, counted from the keel up the
// port side (0 chine, 1 belt, 2 shoulder), then 3 for the deck. Pass the
// starboard flag for the mirrored face.
export const face = (n: number, k = 3, starboard = false, corners = 8): [number, number] => {
  const first = starboard ? corners - 2 - n : n;
  return [first * (k + 1) + k, (first + 1) * (k + 1)];
};

export const ring = (s: number, outline: P2[], y = 0, z = 0): Vec3[] =>
  outline.map(([v, w]) => [at(s), (y + v) * U, (z + w) * U]);

// A hull swept through its knots as one smooth surface. Each knot is a
// station followed by the numbers its outline is drawn from.
export function sweep(b: HullBuilder, knots: number[][], shape: (k: number[]) => P2[], paint: number, o: Paint = {}) {
  const rings = stops(knots, o.step, o.from, o.to).map((s) => ring(s, shape(ease(knots, s)), o.y, o.z));
  b.skin(rings, paint, o.cap ?? paint, o.glow);
  return rings;
}

// A raised plate laid on a swept surface: ring points first to last, between
// two stations. Its rim drops back to the hull, so it reads as applied armor.
export function plate(
  b: HullBuilder,
  knots: number[][],
  shape: (k: number[]) => P2[],
  from: number,
  to: number,
  [first, last]: [number, number],
  paint: number,
  o: Paint & { lift?: number } = {},
) {
  const lift = o.lift ?? 0.5;
  const rows = stops(knots, o.step ?? 6, from, to).map((s) => {
    const outline = shape(ease(knots, s)),
      n = outline.length;
    const span = (last - first + n) % n;
    return Array.from({ length: span + 1 }, (_, j) => {
      const i = (first + j) % n,
        p = outline[i],
        a = outline[(i + n - 1) % n],
        c = outline[(i + 1) % n];
      // Push each point out along the outline normal.
      const ty = c[0] - a[0],
        tz = c[1] - a[1],
        d = Math.hypot(ty, tz) || 1;
      let ny = tz / d,
        nz = -ty / d;
      if (ny * p[0] + nz * p[1] < 0) {
        ny = -ny;
        nz = -nz;
      }
      const foot: Vec3 = [at(s), ((o.y ?? 0) + p[0]) * U, ((o.z ?? 0) + p[1]) * U];
      return { foot, top: [foot[0], foot[1] + ny * lift, foot[2] + nz * lift] as Vec3 };
    });
  });
  b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
    o.glow,
  );
  const rim = o.cap ?? paint;
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim);
  for (const edge of [0, rows[0].length - 1])
    b.patch([rows.map((r) => r[edge].top), rows.map((r) => r[edge].foot)], rim);
}

// A block with every long edge rounded and both ends drawn in, in thousandths.
export function slab(
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z0: number,
  z1: number,
  paint: number,
  o: Paint & { round?: number; bevel?: number } = {},
) {
  const r = o.round ?? Math.min(w, z1 - z0) * 0.18,
    e = Math.min(o.bevel ?? r, (s1 - s0) * 0.3);
  const box = (inset: number) =>
    fillet(
      [
        [-w / 2 + inset, z0 + inset],
        [w / 2 - inset, z0 + inset],
        [w / 2 - inset, z1 - inset],
        [-w / 2 + inset, z1 - inset],
      ],
      r,
      2,
    );
  b.skin(
    [ring(s0, box(e), y), ring(s0 + e, box(0), y), ring(s1 - e, box(0), y), ring(s1, box(e), y)],
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

// A blade through ribs, each a leading and a trailing point in model units
// with a thickness. The section is a lens, sharp at both edges.
export type Rib = { lead: Vec3; trail: Vec3; thick: number };
const lens = [
  [0, 0],
  [0.06, 0.55],
  [0.2, 0.92],
  [0.42, 1],
  [0.7, 0.72],
  [0.9, 0.34],
  [1, 0],
];
export function blade(b: HullBuilder, ribs: Rib[], up: Vec3, paint: number, edge?: number, band = 0.14) {
  const section = ({ lead, trail, thick }: Rib, from = 0, to = 1, lift = 0): Vec3[] => {
    const chord = lens.filter(([c]) => c > from && c < to);
    const run = [[from, 0], ...chord, [to, 0]].map(([c]) => {
      // Thickness of the lens at any chord, between its listed points.
      let j = 1;
      while (j < lens.length - 1 && lens[j][0] < c) j++;
      const [c0, t0] = lens[j - 1],
        [c1, t1] = lens[j];
      return [c, t0 + ((t1 - t0) * (c - c0)) / (c1 - c0)];
    });
    const point = ([c, t]: number[], side: number): Vec3 =>
      lead.map((v, i) => v + (trail[i] - v) * c + up[i] * side * (t * thick * 0.5 + lift)) as Vec3;
    return [...run.map((p) => point(p, 1)), ...run.reverse().map((p) => point(p, -1))];
  };
  b.skin(
    ribs.map((r) => section(r)),
    paint,
  );
  if (edge !== undefined)
    b.skin(
      ribs.map((r) => section(r, 0, band, 0.05)),
      edge,
    );
}

// A square drive in a bevelled frame, facing aft at station s.
export function nozzle(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  w: number,
  h: number,
  depth: number,
  frame = lead,
  glow = ember,
) {
  const rect = (inset: number, round: number) =>
    fillet(
      [
        [-w / 2 + inset, -h / 2 + inset],
        [w / 2 - inset, -h / 2 + inset],
        [w / 2 - inset, h / 2 - inset],
        [-w / 2 + inset, h / 2 - inset],
      ],
      round,
      2,
    );
  const t = Math.min(w, h) * 0.16;
  // Outer shroud, flared lip, then the throat falling back into the hull.
  b.skin(
    [
      ring(s - depth, rect(t * 0.5, t), y, z),
      ring(s - depth * 0.25, rect(0, t), y, z),
      ring(s, rect(t * 0.2, t), y, z),
      ring(s, rect(t * 0.9, t * 0.6), y, z),
      ring(s - depth * 0.55, rect(t * 1.7, t * 0.5), y, z),
    ],
    frame,
    soot,
  );
  // The plasma bed glows from a hot core out to a dull rim.
  const bed = s - depth * 0.5;
  b.skin([ring(bed, rect(t * 1.7, t * 0.5), y, z), ring(bed + 0.2, rect(t * 1.9, t * 0.5), y, z)], glow, glow, 1.5);
  b.skin(
    [ring(bed + 0.3, rect(t * 2.3, t * 0.4), y, z), ring(bed + 0.5, rect(t * 2.5, t * 0.4), y, z)],
    lamp,
    lamp,
    2.4,
  );
  // Flow vanes across the throat.
  for (const v of [-0.2, 0.2])
    slab(b, s - depth * 0.42, s - depth * 0.08, y, w - t * 2.2, z + v * h - t * 0.1, z + v * h + t * 0.1, gun, {
      round: 0.2,
    });
}

// A row of recessed lamps or windows along a side, in thousandths.
export function lights(
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  z: number,
  n: number,
  size = 1.4,
  tint = flame,
  skip = 5,
) {
  const out = Math.sign(y) || 1;
  for (let i = 0; i < n; i++) {
    if (i % skip === skip - 2) continue;
    const s = s0 + ((i + 0.5) * (s1 - s0)) / n,
      w = ((s1 - s0) / n) * 0.3;
    b.box(at(s), (y + out * 0.2) * U, z * U, 2 * w * U, 0.7 * U, size * U, i % 7 === 2 ? lamp : tint, 1.7);
  }
}

// A tower skinned upward through plan outlines: each level is a rounded
// rectangle from s0 to s1, w wide about y, at height z.
export type Level = { z: number; s0: number; s1: number; y: number; w: number };
export function pillar(b: HullBuilder, levels: Level[], paint: number, o: Paint & { round?: number } = {}) {
  const rings = levels.map(({ z, s0, s1, y, w }) =>
    fillet(
      [
        [s0, y - w / 2],
        [s1, y - w / 2],
        [s1, y + w / 2],
        [s0, y + w / 2],
      ],
      o.round ?? Math.min(s1 - s0, w) * 0.22,
      2,
    ).map(([s, v]): Vec3 => [at(s), v * U, z * U]),
  );
  b.skin(rings, paint, o.cap ?? paint, o.glow);
}

// A twin mount in the Jung pattern: a low wedge housing on a barbette, with
// two barrels. The normal points out of the surface it sits on, in the plane
// across the keel: [0, 1] on a deck, [0, -1] under the keel, [1, 0] on the
// port wall. Aim is 1 for the bow. Sizes and positions are in thousandths.
export type Mount = { normal?: P2; aim?: number; paint?: number; trim?: number; reach?: number };
// Forward, across and out from the mount, in turret sizes.
const mounted =
  (s: number, y: number, z: number, size: number, { normal = [0, 1], aim = 1 }: Mount) =>
  (f: number, l: number, u: number): Vec3 => [
    at(s) + aim * f * size * U,
    (y + (l * normal[1] + u * normal[0]) * size) * U,
    (z + (u * normal[1] - l * normal[0]) * size) * U,
  ];
// The two muzzles of a mount in model units, without building it.
export const muzzles = (s: number, y: number, z: number, size: number, o: Mount = {}): Vec3[] =>
  sides.map((side) => mounted(s, y, z, size, o)(0.8 + (o.reach ?? 1.7), side * 0.3, 0.46));
export function turret(b: HullBuilder, s: number, y: number, z: number, size: number, o: Mount = {}): Vec3[] {
  const paint = o.paint ?? crimson,
    trim = o.trim ?? blood,
    reach = o.reach ?? 1.7,
    local = mounted(s, y, z, size, o);
  const circle = (f: number, l: number, u: number, r: number, n: number, axial: boolean) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * Math.PI * 2) / n,
        c = r * Math.cos(a),
        d = r * Math.sin(a);
      return axial ? local(f, l + c, u + d) : local(f + c, l + d, u);
    });
  b.skin(
    [circle(0, 0, 0, 0.98, 14, false), circle(0, 0, 0.16, 0.98, 14, false), circle(0, 0, 0.26, 0.8, 14, false)],
    gun,
  );
  // The housing is a wedge in plan, narrow at the gun face.
  const plan = (u: number, grow: number, back: number, nose = 0.95) =>
    fillet(
      [
        [nose, -0.34 * grow],
        [Math.min(0.3, nose - 0.2), -0.74 * grow],
        [-back, -0.66 * grow],
        [-back, 0.66 * grow],
        [Math.min(0.3, nose - 0.2), 0.74 * grow],
        [nose, 0.34 * grow],
      ],
      0.14,
      2,
    ).map(([f, l]) => local(f, l, u));
  b.skin([plan(0.2, 1, 0.9), plan(0.52, 1, 0.9), plan(0.78, 0.72, 0.62, 0.66)], paint, trim);
  // A sight hood on the roof.
  b.skin([plan(0.78, 0.4, 0.34, 0.3), plan(0.9, 0.32, 0.26, 0.22)], trim);
  return sides.map((side) => {
    const l = side * 0.3,
      u = 0.46;
    b.skin(
      [
        circle(0.7, l, u, 0.17, 8, true),
        circle(0.8 + reach * 0.34, l, u, 0.17, 8, true),
        circle(0.8 + reach * 0.4, l, u, 0.1, 8, true),
        circle(0.8 + reach * 0.92, l, u, 0.1, 8, true),
        circle(0.8 + reach * 0.94, l, u, 0.13, 8, true),
        circle(0.8 + reach, l, u, 0.13, 8, true),
      ],
      gun,
      pit,
    );
    return local(0.8 + reach, l, u);
  });
}

// A round lit port in a side wall, facing out along y.
export function porthole(b: HullBuilder, s: number, y: number, z: number, r: number, tint = lamp) {
  const out = Math.sign(y) || 1;
  const disc = (radius: number, depth: number): Vec3[] =>
    Array.from({ length: 14 }, (_, i): Vec3 => {
      const a = (i * Math.PI * 2) / 14;
      return [at(s) + radius * U * Math.cos(a), (y + out * depth) * U, (z + radius * Math.sin(a)) * U];
    });
  b.skin([disc(r * 1.3, -0.3), disc(r * 1.24, 0.9), disc(r, 1.1), disc(r * 0.92, 0.2)], ash, soot);
  b.skin([disc(r * 0.92, 0.3), disc(r * 0.5, 0.45)], tint, tint, 1.7);
}

// A row of lit windows that follows the beam of a swept hull.
export function windows(
  b: HullBuilder,
  knots: number[][],
  s0: number,
  s1: number,
  z: number,
  n: number,
  o: { size?: number; tint?: number; skip?: number; y?: number } = {},
) {
  const skip = o.skip ?? 5,
    pitch = (s1 - s0) / n;
  for (const side of sides)
    for (let i = 0; i < n; i++) {
      if (i % skip === skip - 2) continue;
      const s = s0 + (i + 0.5) * pitch,
        half = ease(knots, s)[1] + (o.y ?? 0);
      b.box(
        at(s),
        side * (half + 0.15) * U,
        z * U,
        pitch * 0.56 * U,
        0.6 * U,
        (o.size ?? 1.3) * U,
        i % 7 === 2 ? lamp : (o.tint ?? flame),
        1.7,
      );
    }
}
