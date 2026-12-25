import { Color, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { at, barrel, collar, curve, ease, fillet, HullBuilder, spot, stops, strand, tube, turned, U, type P2, type P3 } from './parts';

// Kristang ships are hunched beasts in scales. A dark hide carries overlapping
// plates that lift at their aft edge and end in thorns. The guns are the jaws,
// the drives burn red, and no two plates need to match.
//
// Everything is laid on a Body: a hull with a crown, a widest line high on the
// flank and a narrow keel. A place on it is a station and a mark q. The marks
// count the corners of the section from the crown (0) down the port side, so
// q = 2 is always the shoulder edge, and -2 is the same edge to starboard.
//
// Large shapes are given in thousandths. Small ones are given in metres and ask
// the builder how long the ship is, so a hatch is a hatch on every hull.

export const hide = 0x2a2e32,
  scale = 0x343a3a,
  moss = 0x43503a,
  olive = 0x545e41,
  worn = 0x858b76,
  steel = 0x666b6c,
  iron = 0x43484b,
  soot = 0x1d2023,
  pit = 0x0a0b0d,
  rust = 0x6b4433,
  bare = 0x7a7d78,
  clan = 0x581f1b,
  fire = 0xff2a12,
  heat = 0xff9468,
  eye = 0xd4ff4e,
  slit = 0x9dff86;

// ---- True size.

type Order = { metres: number; grain: number; busy: number };
const orders = new WeakMap<HullBuilder, Order>();
// A builder for a ship of so many metres. Grain is the size of the small plates
// that cover her, in metres. Busy is how much machinery shows between them.
export function yard(metres: number, o: { grain?: number; busy?: number; b?: HullBuilder } = {}) {
  const b = o.b ?? new HullBuilder();
  orders.set(b, { metres, grain: o.grain ?? (metres < 100 ? 2.6 : 4.5 + metres * 0.012), busy: o.busy ?? 1 });
  return b;
}
const orderOf = (b: HullBuilder) => orders.get(b) ?? { metres: 400, grain: 9, busy: 1 };
// Thousandths of her length to one metre.
export const metre = (b: HullBuilder) => 1000 / orderOf(b).metres;
// How far the small plates stand off the large ones, in thousandths. On a large
// ship that is more than the truth, or nobody would see it.
const crust = (b: HullBuilder) => {
  const { metres } = orderOf(b);
  return metres < 100 ? 1.7 : Math.max(1.05, 340 / metres);
};

// Dice that fall the same way every time a ship is built.
export function dice(seed: number) {
  let x = (Math.abs(Math.round(seed * 7919)) % 2147483646) + 1;
  const roll = () => (x = (x * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) roll();
  return roll;
}
const shade = (paint: number, f: number) => new Color(paint).multiplyScalar(f).getHex();
const pick = <T>(roll: () => number, list: T[]) => list[Math.floor(roll() * list.length)];

// ---- The body and places on it.

export type Body = { knots: number[][]; half: (k: number[]) => P2[]; y?: number; z?: number };

// A knot is a station, the crown height, any number of corners as y and z from
// the crown down, and the keel height.
export const beast = (knots: number[][], y = 0, z = 0): Body => ({
  knots,
  y,
  z,
  half: ([, crown, ...rest]) => {
    const corners: P2[] = [[0, crown]];
    for (let i = 0; i + 2 < rest.length; i += 2) corners.push([rest[i], rest[i + 1]]);
    return [...corners, [0, rest.at(-1)!]];
  },
});

// The section at a station. Most parts ask for the same few over and over.
const cuts = new WeakMap<Body, Map<number, P2[]>>();
function lineAt(body: Body, s: number) {
  let kept = cuts.get(body);
  if (!kept || kept.size > 3000) cuts.set(body, (kept = new Map()));
  let line = kept.get(s);
  if (!line) kept.set(s, (line = body.half(ease(body.knots, s))));
  return line;
}

// The point at a station and a mark, lifted off the hide.
export function on(body: Body, s: number, q: number, lift = 0): P3 {
  const line = lineAt(body, s),
    side = q < 0 ? -1 : 1,
    a = Math.min(Math.abs(q), line.length - 1),
    i = Math.min(line.length - 2, Math.floor(a)),
    t = a - i;
  const normal = (k: number): P2 => {
    if (k < 0) return [-normal(0)[0], normal(0)[1]];
    if (k > line.length - 2) return [-normal(line.length - 2)[0], normal(line.length - 2)[1]];
    const y = line[k + 1][0] - line[k][0],
      z = line[k + 1][1] - line[k][1],
      d = Math.hypot(y, z) || 1;
    return [-z / d, y / d];
  };
  let [ny, nz] = normal(i);
  if (t < 1e-6 || t > 1 - 1e-6) {
    const [my, mz] = normal(t < 0.5 ? i - 1 : i + 1),
      d = Math.hypot(ny + my, nz + mz) || 1;
    ny = (ny + my) / d;
    nz = (nz + mz) / d;
  }
  return [
    s,
    (body.y ?? 0) + side * (line[i][0] + (line[i + 1][0] - line[i][0]) * t + ny * lift),
    (body.z ?? 0) + line[i][1] + (line[i + 1][1] - line[i][1]) * t + nz * lift,
  ];
}

// The marks to sample between two places: a narrow bevel stands at each corner.
const soft = 0.06;
function marks(q0: number, q1: number, more: number[] = []) {
  const lo = Math.min(q0, q1),
    hi = Math.max(q0, q1),
    list = [lo, hi, ...more];
  for (let k = Math.ceil(lo); k <= hi; k++)
    for (const q of [k - soft, k + soft]) if (q > lo + 0.02 && q < hi - 0.02) list.push(q);
  list.sort((a, c) => a - c);
  const out = list.filter((q, i) => !i || q - list[i - 1] > 1e-4);
  return q0 > q1 ? out.reverse() : out;
}

// The hide itself, or a band of it between two marks on both sides.
export function hull(
  b: HullBuilder,
  body: Body,
  paint: number,
  o: { from?: number; to?: number; band?: [number, number]; step?: number } = {},
) {
  const deep = body.half(body.knots[0]).length - 1,
    [q0, q1] = o.band ?? [0, deep];
  const rows = stops(body.knots, o.step ?? 24, o.from, o.to);
  for (const [a, c] of q0 ? [[q0, q1], [-q0, -q1]] : [[-q1, q1]]) {
    const list = marks(a, c);
    b.patch(
      rows.map((s) => list.map((q) => spot(on(body, s, q)))),
      paint,
    );
  }
}

// A flat end across the whole section.
export function lid(b: HullBuilder, body: Body, s: number, paint: number, glow = 0) {
  const deep = body.half(body.knots[0]).length - 1,
    rim = marks(-deep, deep).map((q) => spot(on(body, s, q)));
  const mid = rim.reduce((m, p) => [m[0], m[1] + p[1] / rim.length, m[2] + p[2] / rim.length], [rim[0][0], 0, 0]) as Vec3;
  b.patch([rim, rim.map(() => mid)], paint, glow);
}

// ---- Small plates. Any surface that is given as rows of points can be measured
// in metres and covered with plates, grilles, hatches and bolts of true size.

export type Face = {
  p: Vec3[][];
  n: Vec3[][];
  // Metres along each row and each column.
  u: number[];
  v: number[];
  // Metres to one unit of the mesh.
  metres: number;
};
export type Rect = [u0: number, u1: number, v0: number, v1: number];

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const far = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// The rows run from the first station to the last. `out` is any vector that
// points away from the hull near the middle.
export function faceOf(b: HullBuilder, p: Vec3[][], out: Vec3): Face {
  const metres = orderOf(b).metres / 400,
    rows = p.length,
    cols = p[0].length;
  const u = [0],
    v = [0];
  for (let j = 1; j < rows; j++) u.push(u[j - 1] + (metres * p[j].reduce((sum, q, i) => sum + far(q, p[j - 1][i]), 0)) / cols);
  for (let i = 1; i < cols; i++) v.push(v[i - 1] + (metres * p.reduce((sum, row) => sum + far(row[i], row[i - 1]), 0)) / rows);
  const n = p.map((row, j) =>
    row.map((_, i): Vec3 => {
      const a = minus(p[Math.min(rows - 1, j + 1)][i], p[Math.max(0, j - 1)][i]),
        c = minus(row[Math.min(cols - 1, i + 1)], row[Math.max(0, i - 1)]);
      const x = a[1] * c[2] - a[2] * c[1],
        y = a[2] * c[0] - a[0] * c[2],
        z = a[0] * c[1] - a[1] * c[0],
        d = Math.hypot(x, y, z) || 1;
      return [x / d, y / d, z / d];
    }),
  );
  const mid = n[rows >> 1][cols >> 1];
  if (mid[0] * out[0] + mid[1] * out[1] + mid[2] * out[2] < 0) for (const row of n) for (const q of row) for (let k = 0; k < 3; k++) q[k] *= -1;
  return { p, n, u, v, metres };
}
const step = (list: number[], x: number) => {
  let i = 1;
  while (i < list.length - 1 && list[i] < x) i++;
  return i;
};
// The point of a face at so many metres along and across, lifted off it.
export function over(f: Face, u: number, v: number, lift = 0): Vec3 {
  const j = step(f.u, u),
    i = step(f.v, v),
    s = (u - f.u[j - 1]) / (f.u[j] - f.u[j - 1] || 1),
    t = (v - f.v[i - 1]) / (f.v[i] - f.v[i - 1] || 1);
  const w = [(1 - s) * (1 - t), (1 - s) * t, s * (1 - t), s * t],
    l = lift / f.metres;
  const [pa, pb, pc, pd] = [f.p[j - 1][i - 1], f.p[j - 1][i], f.p[j][i - 1], f.p[j][i]],
    [na, nb, nc, nd] = [f.n[j - 1][i - 1], f.n[j - 1][i], f.n[j][i - 1], f.n[j][i]];
  return [0, 1, 2].map(
    (k) => w[0] * (pa[k] + na[k] * l) + w[1] * (pb[k] + nb[k] * l) + w[2] * (pc[k] + nc[k] * l) + w[3] * (pd[k] + nd[k] * l),
  ) as Vec3;
}
// The lines of a face that a plate between two ends must bend over.
function bends(f: Face, list: number[], lo: number, hi: number, place: (x: number) => Vec3, slack: number) {
  const inner = list.filter((x) => x > lo + 1e-3 && x < hi - 1e-3);
  if (!inner.length) return [lo, hi];
  const a = place(lo),
    c = place(hi);
  const kept = inner.filter((x) => {
    const t = (x - lo) / (hi - lo),
      p = place(x);
    return Math.hypot(...[0, 1, 2].map((k) => p[k] - a[k] - (c[k] - a[k]) * t)) * f.metres > slack;
  });
  return [lo, ...kept, hi];
}
// One small plate with straight sides. Lift and foot are metres off the face.
export function leaf(b: HullBuilder, f: Face, [u0, u1, v0, v1]: Rect, lift: number, paint: number, o: { glow?: number; side?: number; foot?: number; flat?: boolean } = {}) {
  const slack = Math.max(0.04, lift * 0.3),
    vs = bends(f, f.v, v0, v1, (v) => over(f, (u0 + u1) / 2, v), slack),
    us = bends(f, f.u, u0, u1, (u) => over(f, u, (v0 + v1) / 2), slack);
  const top = us.map((u) => vs.map((v) => over(f, u, v, lift))),
    foot = o.foot ?? 0,
    side = o.side ?? paint;
  b.patch(top, paint, o.glow);
  // On a large ship nobody can see the edge of a thin plate, only its shadow.
  if (o.flat || (f.metres > 0.7 && lift - foot < 0.0014 * f.metres * 400)) return;
  for (const [j, u] of [[0, u0], [us.length - 1, u1]]) b.patch([top[j], vs.map((v) => over(f, u, v, foot))], side, o.glow);
  for (const [i, v] of [[0, v0], [vs.length - 1, v1]]) b.patch([top.map((row) => row[i]), us.map((u) => over(f, u, v, foot))], side, o.glow);
}
const inset = ([u0, u1, v0, v1]: Rect, d: number): Rect => [u0 + d, u1 - d, v0 + d, v1 - d];

// Divide a field into plots of about one size, no two of them alike.
function plots([u0, u1, v0, v1]: Rect, grain: number, roll: () => number): Rect[] {
  const l = u1 - u0,
    w = v1 - v0;
  if (Math.max(l * 0.8, w) < grain * (0.75 + 0.75 * roll())) return [[u0, u1, v0, v1]];
  const t = 0.33 + 0.34 * roll();
  return l * 0.8 >= w
    ? [...plots([u0, u0 + l * t, v0, v1], grain, roll), ...plots([u0 + l * t, u1, v0, v1], grain, roll)]
    : [...plots([u0, u1, v0, v0 + w * t], grain, roll), ...plots([u0, u1, v0 + w * t, v1], grain, roll)];
}

// Slats over a dark hole.
export function grille(b: HullBuilder, f: Face, r: Rect, lift: number, o: { lit?: number; paint?: number; pitch?: number } = {}) {
  leaf(b, f, r, lift * 0.3, o.lit ?? pit, { glow: o.lit ? 0.7 : 0 });
  const [u0, u1, v0, v1] = inset(r, Math.min(r[1] - r[0], r[3] - r[2]) * 0.08),
    n = Math.max(2, Math.min(7, Math.round((u1 - u0) / (o.pitch ?? 1.5))));
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.2)) / n;
    leaf(b, f, [u, u + ((u1 - u0) * 0.5) / n, v0, v1], lift, o.paint ?? iron, { side: soot });
  }
}
// A hatch in a frame, with a lamp over it.
export function hatch(b: HullBuilder, f: Face, r: Rect, lift: number, paint: number, lamp = eye) {
  const d = Math.min(r[1] - r[0], r[3] - r[2]);
  leaf(b, f, r, lift, iron);
  leaf(b, f, inset(r, d * 0.13), lift * 1.05, pit, { flat: true });
  leaf(b, f, inset(r, d * 0.2), lift * 1.6, paint, { foot: lift, side: soot });
  const [u, v] = [(r[0] + r[1]) / 2, r[2] + d * 0.09];
  leaf(b, f, [u - d * 0.14, u + d * 0.14, v - d * 0.04, v + d * 0.04], lift * 1.3, lamp, { glow: 1.5, flat: true });
}
// Machinery that fills a field: blocks, tanks, pipes and a lamp here and there.
export function works(b: HullBuilder, f: Face, field: Rect, seed: number, tall: number, grain: number) {
  const roll = dice(seed);
  for (const plot of plots(field, grain, roll)) {
    const r = inset(plot, grain * 0.05),
      l = r[1] - r[0],
      w = r[3] - r[2],
      k = roll(),
      h = tall * (0.25 + 0.75 * roll() ** 1.6);
    if (l < grain * 0.1 || w < grain * 0.1) continue;
    if (k < 0.16) {
      // Pipes that run along the ship.
      const n = Math.max(1, Math.min(4, Math.round(w / (grain * 0.2))));
      for (let i = 0; i < n; i++) {
        const v = r[2] + (w * (i + 0.5)) / n,
          q = Math.min((w / n) * 0.36, tall * 0.4);
        strand(b, [r[0], r[1]].map((u) => over(f, u, v, q * 1.1)), q / f.metres, pick(roll, [steel, rust, worn, iron]), { n: 5 });
      }
    } else if (k < 0.3 && l > w * 0.9) {
      // A tank on its side, with two straps.
      const q = Math.min(w * 0.42, tall * 0.55),
        v = (r[2] + r[3]) / 2,
        c = (u: number) => over(f, u, v, q * 0.8);
      strand(b, [c(r[0]), c(r[0] + l * 0.12), c(r[1] - l * 0.12), c(r[1])], [q * 0.55, q, q, q * 0.55].map((x) => x / f.metres), pick(roll, [steel, moss, hide]), { n: 7 });
      for (const t of [0.3, 0.7]) strand(b, [c(r[0] + l * t - q * 0.12), c(r[0] + l * t + q * 0.12)], (q * 1.08) / f.metres, iron, { n: 7 });
    } else if (k < 0.37) grille(b, f, r, tall * 0.3);
    else {
      leaf(b, f, r, h, pick(roll, [iron, steel, hide, soot, iron, scale]), { side: soot });
      if (k > 0.8) leaf(b, f, inset(r, Math.min(l, w) * 0.24), h * 1.35, pick(roll, [steel, iron, hide]), { foot: h });
      else if (k > 0.74) leaf(b, f, [r[0] + l * 0.3, r[0] + l * 0.62, r[2] + w * 0.4, r[2] + w * 0.6], h * 1.04, k > 0.77 ? eye : fire, { glow: 1.3, flat: true });
    }
  }
}

export type Cladding = {
  seed?: number;
  // Size of a small plate against the usual one of the ship.
  grain?: number;
  // How much there is between the plates besides plates: 0 none, 1 the usual.
  busy?: number;
  // Lines across the face that no small plate may cross, each with a width.
  creases?: [at: number, half: number][];
  // Light on the plates, for the inside of a hangar.
  glow?: number;
};
// Cover a face with small plates. The paint is that of the large plate, and no
// two of them have quite the same shade.
export function clad(b: HullBuilder, f: Face, paint: number, o: Cladding = {}, field: Rect = [0, f.u.at(-1)!, 0, f.v.at(-1)!]) {
  const { metres, grain: usual, busy: much } = orderOf(b),
    grain = usual * (o.grain ?? 1),
    fine = metres < 100 ? 0.28 : 1,
    busy = much * (o.busy ?? 1),
    lift = (crust(b) * metres) / 1000,
    gap = Math.max(0.055 * grain, lift * 0.32),
    roll = dice(o.seed ?? 1);
  // Strips between the creases.
  const edges = [field[2], ...(o.creases ?? []).flatMap(([x, half]) => [x - half, x + half]), field[3]].map((x) => Math.min(field[3], Math.max(field[2], x)));
  const strips: Rect[] = [];
  for (let i = 0; i + 1 < edges.length; i += 2) if (edges[i + 1] - edges[i] > gap * 3) strips.push([field[0], field[1], edges[i], edges[i + 1]]);
  for (const plot of strips.flatMap((strip) => plots(strip, grain, roll))) {
    const r = inset(plot, gap / 2),
      l = r[1] - r[0],
      w = r[3] - r[2],
      least = Math.min(l, w),
      k = roll(),
      up = lift * (0.6 + 0.4 * roll()),
      tone = shade(k > 0.965 ? pick(roll, [worn, rust, olive]) : paint, 0.8 + 0.42 * roll());
    if (least < gap * 1.5) continue;
    if (k < 0.055 * busy) {
      leaf(b, f, r, lift * 0.12, pit, { flat: true });
      works(b, f, inset(r, least * 0.08), roll() * 1000, Math.min(1.6 * fine, least * 0.3), Math.max(least * 0.8, 2 * fine));
    } else if (k < 0.105 * busy && least > 2 * fine) grille(b, f, r, up);
    else if (k < 0.15 * busy && least > 2.6 * fine) {
      leaf(b, f, r, up, tone);
      const [u, v, d] = [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2, Math.min(least * 0.42, 2.4 * fine)];
      hatch(b, shifted(f, up), [u - d, u + d, v - d, v + d], lift * 0.7, shade(paint, 1.25));
    } else {
      leaf(b, f, r, up, tone, { glow: o.glow });
      if (k > 0.8 && least > 3 * fine) leaf(b, f, inset(r, least * 0.2), up + lift * 0.5, shade(tone, 0.8 + 0.45 * roll()), { foot: up, glow: o.glow });
      else if (k > 0.55 && least > 2.4 * fine) {
        const c = inset(r, Math.min(0.9 * fine, least * 0.16)),
          q = Math.min(0.32 * fine, least * 0.05) + lift * 0.1;
        for (const u of [c[0], c[1]]) for (const v of [c[2], c[3]]) leaf(b, f, [u - q, u + q, v - q, v + q], up + lift * 0.16, k > 0.7 ? worn : soot, { flat: true });
      }
    }
  }
}
// The same face, a little further out.
export const shifted = (f: Face, lift: number): Face => ({
  ...f,
  p: f.p.map((row, j) => row.map((q, i): Vec3 => [0, 1, 2].map((k) => q[k] + (f.n[j][i][k] * lift) / f.metres) as Vec3)),
});

// The hide between two stations and two marks as a face. With `over` it lies on
// the plates that cover the hide there.
export function ground(b: HullBuilder, body: Body, s0: number, s1: number, q0: number, q1: number, o: { over?: boolean; lift?: number } = {}): Face {
  const list = marks(q0, q1),
    n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 30)),
    rows = Array.from({ length: n + 1 }, (_, j) => s0 + ((s1 - s0) * j) / n);
  const up = (o.lift ?? 0) + (o.over ? Math.max(...rows.flatMap((s) => list.map((q) => laid(b, body, s, q)))) : 0);
  const mid = (q0 + q1) / 2,
    a = spot(on(body, (s0 + s1) / 2, mid)),
    c = spot(on(body, (s0 + s1) / 2, mid, 5));
  return faceOf(b, rows.map((s) => list.map((q) => spot(on(body, s, q, up)))), minus(c, a));
}
// Where the corners of the section lie on a face, as creases. A ridge is one
// more line, with no width.
function corners(f: Face, list: number[], ridge?: number): [number, number][] {
  const lo = Math.min(list[0], list.at(-1)!),
    hi = Math.max(list[0], list.at(-1)!);
  const at = (q: number) => f.v[list.reduce((best, x, i) => (Math.abs(x - q) < Math.abs(list[best] - q) ? i : best), 0)];
  const found: [number, number][] = [];
  for (let k = Math.ceil(lo + 0.03); k < hi - 0.02; k++) {
    const [a, c] = [at(k - soft), at(k + soft)];
    found.push([(a + c) / 2, Math.abs(c - a) / 2]);
  }
  if (ridge !== undefined && !found.some(([x, half]) => Math.abs(at(ridge) - x) <= half + 0.3)) found.push([at(ridge), 0]);
  return found.sort((a, c) => a[0] - c[0]);
}
// Lay small plates on the bare hide.
export function cover(b: HullBuilder, body: Body, s0: number, s1: number, q0: number, q1: number, paint: number, o: Cladding = {}) {
  const f = ground(b, body, s0, s1, q0, q1);
  clad(b, f, paint, { ...o, seed: (o.seed ?? 0) + s0 + 31 * Math.abs(q0), creases: corners(f, marks(q0, q1)) });
}

// ---- Plates.

// How high the plates laid so far stand over a place on the hide. Windows and
// vents ask this, so that they sit on the armor and not under it.
type Sheet = (s: number, q: number) => number;
const armor = new WeakMap<HullBuilder, Map<Body, Sheet[]>>();
export const laid = (b: HullBuilder, body: Body, s: number, q: number) =>
  Math.max(0, ...(armor.get(b)?.get(body) ?? []).map((sheet) => sheet(s, q)));

export type Scute = {
  // Height off the hide at the leading and at the trailing edge.
  rise?: [number, number];
  // How far the trailing edge runs aft at the tip, and the leading edge with it.
  spike?: number;
  lead?: number;
  // Where the tip stands between the two marks, 0 to 1.
  tip?: number;
  // Above 1 the tip is drawn out into a thorn.
  sharp?: number;
  // More lift at the tip.
  kick?: number;
  thick?: number;
  edge?: number;
  rows?: number;
  // Width of the rubbed band along the trailing edge.
  band?: number;
  // One smooth sheet, without small plates on it.
  plain?: boolean;
} & Cladding;
const rubbed = (paint: number, edge: number) => new Color(paint).lerp(new Color(edge), 0.42).getHex();
// One scale of armor. It leaves the hide at its leading edge, lifts towards the
// stern and ends in a worn lip with a shadow under it. With s1 ahead of s0 it
// opens towards the bow instead, as a jaw or a collar does: spike is then
// negative too.
export function scute(b: HullBuilder, body: Body, s0: number, s1: number, [q0, q1]: P2, paint: number, o: Scute = {}) {
  const { rise = [1, 8], spike = 0, lead = spike * 0.7, tip = 0.5, sharp = 1, kick = 0, thick = 2.4, edge = worn, band = 4 } = o;
  const dir = s1 < s0 ? -1 : 1;
  const peak = q0 + (q1 - q0) * tip,
    wing = (q1 - q0) * 0.16;
  const list = marks(
    q0,
    q1,
    spike || kick ? [peak, ...(sharp > 1 ? [peak - wing, peak + wing].filter((q) => (q - q0) * (q - q1) < 0) : [])] : [],
  );
  const tent = (q: number) => {
    const f = (q - q0) / (q1 - q0);
    return Math.max(0, f <= tip && tip > 0 ? f / tip : (1 - f) / (1 - tip || 1)) ** sharp;
  };
  const n = (o.rows ?? Math.max(2, Math.round(Math.abs(s1 - s0) / 36))) + 1;
  const grid = Array.from({ length: n + 1 }, (_, j) =>
    list.map((q) => {
      const k = tent(q),
        a = s0 + lead * k,
        t = j < n ? (j / (n - 1)) * (1 - (dir * band) / (s1 + spike * k - a)) : 1;
      return { s: a + (s1 + spike * k - a) * t, q, h: rise[0] + (rise[1] - rise[0]) * t + kick * k * t * t };
    }),
  );
  const sheets = armor.get(b) ?? new Map<Body, Sheet[]>();
  armor.set(b, sheets);
  const skin = o.plain ? 0 : crust(b);
  sheets.set(body, [
    ...(sheets.get(body) ?? []),
    (s, q) => {
      if ((q - q0) * (q - q1) > 0) return 0;
      const k = tent(q),
        a = s0 + lead * k,
        t = (s - a) / (s1 + spike * k - a);
      return t < 0 || t > 1 ? 0 : rise[0] + (rise[1] - rise[0]) * t + kick * k * t * t + skin;
    },
  ]);
  type Spot = (typeof grid)[0][0];
  const top = (p: Spot) => spot(on(body, p.s, p.q, p.h)),
    lip = (p: Spot) => spot(on(body, p.s, p.q, Math.max(p.h - thick, 0))),
    root = (p: Spot, back = 0) => spot(on(body, p.s - dir * back, p.q, -0.6));
  const tops = grid.map((row) => row.map(top)),
    last = grid.at(-1)!,
    mid = last[last.length >> 1];
  b.patch(tops.slice(0, -1), o.plain ? paint : shade(paint, 0.5));
  b.patch(tops.slice(-2), rubbed(paint, edge));
  if (!o.plain) {
    // Small plates cover the scale, and bolts run along its worn edge.
    const out = minus(top({ ...mid, h: mid.h + 5 }), top(mid)),
      f = faceOf(b, tops.slice(0, -1), out),
      rim = faceOf(b, tops.slice(-2), out),
      lift = (skin * f.metres * 400) / 1000,
      long = f.u.at(-1)!,
      wide = f.v.at(-1)!,
      [pitch, size] = f.metres < 0.25 ? [0.9, 0.06] : [3.2 + wide * 0.03, 0.34 + lift * 0.2];
    clad(
      b,
      f,
      paint,
      { ...o, seed: (o.seed ?? 0) + s0 + 17 * Math.abs(q0), creases: corners(f, list, spike || kick ? peak : undefined) },
      [lift * 0.5, long, lift * 0.6, wide - lift * 0.6],
    );
    const bolts = Math.floor(wide / pitch),
      u = rim.u.at(-1)! * 0.5;
    for (let i = 0; i < bolts; i++) {
      const v = ((i + 0.5) * rim.v.at(-1)!) / bolts;
      leaf(b, rim, [u - size, u + size, v - size, v + size], lift * 0.12, soot, { flat: true });
    }
  }
  b.patch([tops.at(-1)!, last.map(lip)], edge);
  b.patch([last.map(lip), last.map((p) => root(p, thick * 2))], pit);
  b.patch([tops[0], grid[0].map((p) => root(p))], iron);
  for (const i of [0, list.length - 1]) {
    const side = grid.map((row) => row[i]);
    b.patch([side.map(top), side.map(lip)], edge);
    b.patch([side.map(lip), side.map((p) => root(p))], soot);
  }
}

// A small raised block that follows the hide: a hatch, a slat, a lit window.
// With `over` it stands on whatever plates cover the hide there.
export function tile(
  b: HullBuilder,
  body: Body,
  s0: number,
  s1: number,
  q0: number,
  q1: number,
  lift: number,
  paint: number,
  o: { glow?: number; base?: number; bevel?: number; side?: number; over?: boolean } = {},
) {
  const base = o.base ?? -0.5,
    e = o.bevel ?? 0,
    g = (e * (q1 - q0)) / (s1 - s0 || 1);
  const corners = (h: number, i: number, j: number) =>
    [
      [s0 + i, q0 + j],
      [s0 + i, q1 - j],
      [s1 - i, q1 - j],
      [s1 - i, q0 + j],
    ].map(([s, q]) => spot(on(body, s, q, h + (o.over ? laid(b, body, s, q) : 0))));
  const low = corners(base, 0, 0),
    high = corners(lift, e, g);
  b.quad(high[0], high[1], high[2], high[3], paint, o.glow);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    b.quad(low[i], low[n], high[n], high[i], o.side ?? paint, o.glow);
  }
}

// Lit cabins in a dark strip, two metres wide on every ship. Some are dark: not
// every cabin is in use, and not every lamp works.
type Cabins = { tint?: number; lit?: number; size?: number; seed?: number };
function strip(b: HullBuilder, f: Face, [u0, u1, v0, v1]: Rect, n: number, roll: () => number, { tint = slit, lit = 0.74, size = 1 }: Cabins) {
  leaf(b, f, [u0, u1, v0, v1], 0.2 * size, pit, { side: iron });
  for (let i = 0; i < n; i++) {
    const lamp = roll() < lit,
      u = u0 + ((u1 - u0) * (i + 0.18)) / n,
      w = v1 - v0;
    leaf(b, f, [u, u + ((u1 - u0) * 0.64) / n, v0 + w * 0.24, v0 + w * 0.76], 0.3 * size, lamp ? tint : 0x20282a, { glow: lamp ? 1.5 : 0, flat: true });
  }
}
// Rows of them on a face, a deck apart from its middle.
export function cabins(b: HullBuilder, f: Face, [u0, u1, v0, v1]: Rect, rows: number, o: Cabins = {}) {
  const roll = dice((o.seed ?? 0) + u0 + 13 * v0 + rows),
    k = o.size ?? 1,
    each = 5,
    groups = Math.max(1, Math.round((u1 - u0) / k / 3 / each)),
    long = (u1 - u0) / groups,
    lift = (crust(b) * orderOf(b).metres) / 1000;
  for (let r = 0; r < rows; r++)
    for (let g = 0; g < groups; g++) {
      if (roll() > 0.9) continue;
      const v = (v0 + v1) / 2 + (r - (rows - 1) / 2) * 3.6 * k;
      strip(b, shifted(f, lift), [u0 + (g + 0.03) * long, u0 + (g + 0.97) * long, v - 0.85 * k, v + 0.85 * k], each, roll, o);
    }
}
// The same along a mark of the hide, on the plates that cover it.
export function slits(b: HullBuilder, body: Body, s0: number, s1: number, q: number, rows = 1, o: Cabins = {}) {
  const k = metre(b) * (o.size ?? 1),
    roll = dice((o.seed ?? 0) + s0 + 7 * Math.abs(q)),
    mid = (s0 + s1) / 2,
    side = Math.sign(q);
  const girth = far(spot(on(body, mid, q + 0.05)), spot(on(body, mid, q - 0.05))) / U / 0.1,
    deck = (3.6 * k) / girth,
    half = (0.85 * k) / girth;
  const each = 5,
    groups = Math.max(1, Math.round(Math.abs(s1 - s0) / k / 3 / each)),
    long = (s1 - s0) / groups;
  for (let r = 0; r < rows; r++)
    for (let g = 0; g < groups; g++) {
      if (roll() > 0.92) continue;
      const mark = q + side * (r - (rows - 1) / 2) * deck,
        a = s0 + g * long,
        f = ground(b, body, a + long * 0.03, a + long * 0.97, mark - half, mark + half, { over: true });
      strip(b, f, [0, f.u.at(-1)!, 0, f.v.at(-1)!], each, roll, o);
    }
}

// A dark recess in a frame with slats across it, on whatever covers the hide.
export function vent(b: HullBuilder, body: Body, s0: number, s1: number, q0: number, q1: number, n: number, o: { lit?: number } = {}) {
  const f = ground(b, body, s0, s1, q0, q1, { over: true }),
    [l, w] = [f.u.at(-1)!, f.v.at(-1)!],
    lift = (crust(b) * f.metres * 400) / 1000,
    d = Math.min(l, w) * 0.09;
  leaf(b, f, [0, l, 0, w], lift * 0.8, iron);
  leaf(b, f, [d, l - d, d, w - d], lift * 0.9, o.lit ?? pit, { flat: true, glow: o.lit ? 0.8 : 0 });
  const pitch = (l - 2 * d) / n;
  for (let i = 0; i < n; i++) leaf(b, f, [d + pitch * (i + 0.2), d + pitch * (i + 0.72), d, w - d], lift * 1.7, i % 5 === 3 ? steel : iron, { foot: lift * 0.8, side: soot });
}

// A pipe that runs along the hide between brackets.
export function pipe(b: HullBuilder, body: Body, s0: number, s1: number, q: number, r: number, paint = steel, n = 6) {
  const steps = Math.max(2, Math.round((s1 - s0) / 40));
  tube(
    b,
    Array.from({ length: steps + 1 }, (_, i) => {
      const end = i === 0 || i === steps;
      return on(body, s0 + ((s1 - s0) * i) / steps, q, end ? -r : r * 0.8);
    }),
    r,
    paint,
    { n },
  );
}

// Machinery on the bare hide where the plates leave a gap. The seed keeps each
// patch the same every time it is built. Tall and grain are in metres.
export function guts(b: HullBuilder, body: Body, s0: number, s1: number, q0: number, q1: number, seed = 1, o: { tall?: number; grain?: number } = {}) {
  const f = ground(b, body, s0, s1, q0, q1),
    { grain } = orderOf(b);
  works(b, f, [0, f.u.at(-1)!, 0, f.v.at(-1)!], seed, o.tall ?? grain * 0.34, o.grain ?? grain * 0.75);
}

// An old wound: a ragged black gash between two places, with bright torn metal
// along it and a few bent ends across it.
export function scar(b: HullBuilder, body: Body, s0: number, q0: number, s1: number, q1: number, wide: number, seed = 1) {
  const roll = dice(seed),
    n = 11;
  const along = Array.from({ length: n + 1 }, (_, i) => {
    const swell = Math.sin(Math.PI * (0.05 + (0.9 * i) / n)) ** 0.7,
      side = () => wide * swell * (0.5 + 0.55 * roll());
    return { t: i / n, a: -side(), c: side(), j: (roll() - 0.5) * wide * 0.7 };
  });
  const place = ({ t, j }: (typeof along)[0], e: number, h: number) => {
    const s = s0 + (s1 - s0) * t + j,
      q = q0 + (q1 - q0) * t;
    return spot(on(body, s + e, q, laid(b, body, s, q) + h));
  };
  for (const [more, h, paint] of [[wide * 0.32, 0.3, worn], [0, 0.5, pit]])
    b.patch(
      along.map((p) => [place(p, p.a - more, h), place(p, p.c + more, h)]),
      paint,
    );
  for (let i = 2; i < n - 1; i += 3) b.quad(place(along[i], along[i].a, 0.7), place(along[i + 1], along[i + 1].a, 0.7), place(along[i], along[i].c * 0.7, 1.6), place(along[i], along[i].c * 0.5, 1.6), i % 2 ? steel : rust);
}

// ---- Thorns, claws and limbs with hard edges.

const vec = (p: P3) => new Vector3(...spot(p));
// A blade from a foot on the hide to a tip. The foot runs from lead to trail.
export function thorn(b: HullBuilder, lead: P3, trail: P3, tip: P3, wide: number, paint: number, o: { bend?: number; cap?: number } = {}) {
  const a = vec(lead),
    c = vec(trail),
    t = vec(tip),
    mid = a.clone().add(c).multiplyScalar(0.5);
  const across = c.clone().sub(a).cross(t.clone().sub(mid)).normalize().multiplyScalar(wide * U * 0.5);
  const keel = c.clone().sub(a).normalize();
  const ring = (f: number, slim: number): Vec3[] => {
    // The middle leans forward, so the tip hooks aft.
    const shift = keel.clone().multiplyScalar(-(o.bend ?? 0) * U * 4 * f * (1 - f));
    const l = a.clone().lerp(t, f).add(shift),
      r = c.clone().lerp(t, f).add(shift),
      m = l.clone().lerp(r, 0.42);
    const w = across.clone().multiplyScalar(slim);
    return [l, m.clone().add(w), r, m.clone().sub(w)].map((p) => p.toArray() as Vec3);
  };
  b.loft([ring(0, 1), ring(0.5, 0.6), ring(0.985, 0.03)], paint, o.cap ?? paint);
}

// A limb with a sharp back and belly along a path: a mandible, a claw, a rib.
// Sizes are [width, height] pairs spread along it.
// With bands it wears that many rings of armor, each open towards the tip.
export function claw(b: HullBuilder, path: P3[], sizes: P2[], paint: number, o: { up?: Vec3; edge?: number; bands?: number; trim?: number } = {}) {
  const points = path.map(vec),
    up = new Vector3(...(o.up ?? [0, 0, 1]));
  const rings = points.map((p, i) => {
    const along = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const side = along.clone().cross(up).normalize(),
      top = side.clone().cross(along).normalize();
    const f = (i / (points.length - 1)) * (sizes.length - 1),
      j = Math.min(sizes.length - 2, Math.floor(f)),
      w = (sizes[j][0] + (sizes[j + 1][0] - sizes[j][0]) * (f - j)) * U * 0.5,
      h = (sizes[j][1] + (sizes[j + 1][1] - sizes[j][1]) * (f - j)) * U * 0.5;
    return [
      [0, 1],
      [1, 0.25],
      [0.8, -0.45],
      [0, -1],
      [-0.8, -0.45],
      [-1, 0.25],
    ].map(([y, z]) => p.clone().addScaledVector(side, y * w).addScaledVector(top, z * h).toArray() as Vec3);
  });
  b.loft(rings, paint, o.edge ?? iron);
  // Rings between the root and the last joint, which stays bare.
  const n = o.bands ?? 0,
    span = points.length - 1.6;
  const between = (t: number, grow: number) => {
    const j = Math.min(points.length - 2, Math.floor(t)),
      ring = rings[j].map((p, k) => p.map((x, a) => x + (rings[j + 1][k][a] - x) * (t - j)) as Vec3),
      c = [0, 1, 2].map((a) => (ring[1][a] + ring[5][a]) / 2);
    return ring.map((p) => p.map((x, a) => c[a] + (x - c[a]) * grow) as Vec3);
  };
  for (let i = 0; i < n; i++) {
    const [a, c] = [(span * i) / n, (span * (i + 0.86)) / n];
    b.loft([between(a, 1.01), between((a + c) / 2, 1.08), between(c, 1.15)], i % 2 ? (o.trim ?? paint) : shade(paint, 1.12), soot);
    b.loft([between(c - 0.02, 1.155), between(c + 0.03, 1.14)], worn, pit);
  }
}

// A smooth path through a few points, for ribs and claws.
export const curveOf = (points: P3[], steps = 3) => curve(points, steps);

// ---- Boxes with cut corners, for housings and barrels.

export const box = (w: number, h: number, cut = Math.min(w, h) * 0.22): P2[] =>
  fillet(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    cut,
    1,
  );
// Sections at stations, each [s, width, height, y, z], with a crease on every
// long edge. A side with room for small plates gets them, unless it is plain.
// Gives back the belly, the port side, the roof and the starboard side.
export function housing(b: HullBuilder, sections: number[][], paint: number, o: { cap?: number; cut?: number; plain?: boolean } & Cladding = {}) {
  const rings = sections.map(([s, w, h, y = 0, z = 0]) =>
    box(w, h, o.cut ?? Math.min(w, h) * 0.22).map(([v, u]): Vec3 => [at(s), (y + v) * U, (z + u) * U]),
  );
  b.loft(rings, paint, o.cap ?? paint);
  const { grain } = orderOf(b),
    lift = (crust(b) * orderOf(b).metres) / 1000,
    sides_ = [[1, 2, 0, -1], [3, 4, 1, 0], [5, 6, 0, 1], [0, 7, -1, 0]].map(([i, k, y, z]) => faceOf(b, rings.map((r) => [r[i], r[k]]), [0, y, z]));
  sides_.forEach((f, side) => {
    const [l, w] = [f.u.at(-1)!, f.v.at(-1)!];
    if (o.plain || w < grain * 0.7 * (o.grain ?? 1) || l < grain) return;
    clad(b, f, paint, { busy: 0.6, ...o, seed: (o.seed ?? 0) + sections[0][0] + 3 * side + Math.abs(sections[0][3] ?? 0) }, [lift, l - lift, lift * 0.4, w - lift * 0.4]);
  });
  return sides_;
}

// A flat wall across the ship at a station, from y0 to y1 and z0 to z1. Aim is 1
// if it looks at the bow and -1 if it looks aft. On it u runs across the ship
// and v runs down.
export const wallAt = (b: HullBuilder, s: number, [y0, y1, z0, z1]: Rect, aim = -1) =>
  faceOf(b, [y0, y1].map((y) => [spot([s, y, z1]), spot([s, y, z0])]), [aim, 0, 0]);
// A wall like it, with machinery on it.
export function bulkhead(b: HullBuilder, s: number, r: Rect, aim = -1, o: { seed?: number; tall?: number; grain?: number } = {}) {
  const f = wallAt(b, s, r, aim),
    { grain } = orderOf(b);
  works(b, f, [0, f.u.at(-1)!, 0, f.v.at(-1)!], (o.seed ?? 1) + s, o.tall ?? grain * 0.3, o.grain ?? grain * 0.7);
}

// Cooling blades that stand across a face, hot at the root.
export function blades(b: HullBuilder, f: Face, [u0, u1, v0, v1]: Rect, n: number, tall: number, paint = iron) {
  leaf(b, f, [u0, u1, v0, v1], 0.3, 0x7a1408, { glow: 0.55, side: soot });
  const d = (u1 - u0) / n;
  for (let i = 0; i < n; i++) leaf(b, f, [u0 + d * (i + 0.24), u0 + d * (i + 0.6), v0 - 0.4, v1 + 0.4], tall, i % 4 === 1 ? steel : paint, { side: hide });
}

// A round pressure door on a short trunk, for boarders and stores. It is not a
// docking collar. The normal is out of the hull across the keel, size in metres.
export function airlock(b: HullBuilder, s: number, y: number, z: number, [ny, nz]: P2, size = 2.6) {
  const k = size * metre(b);
  const p = (r: number, a: number, u: number): Vec3 => {
    const [f, l] = [r * k * Math.cos(a), r * k * Math.sin(a)];
    return spot([s - f, y + ny * u * k - nz * l, z + nz * u * k + ny * l]);
  };
  const disc = (r: number, u: number, n = 14) => Array.from({ length: n }, (_, i) => p(r, ((i + 0.5) * 2 * Math.PI) / n, u));
  b.skin([disc(1.5, -0.6), disc(1.4, 0.5), disc(1.22, 0.62), disc(1.0, 0.62), disc(0.96, 0.3)], steel, soot);
  b.skin([disc(0.94, 0.28), disc(0.7, 0.42), disc(0.3, 0.46)], moss, steel);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    b.quad(p(1.36, a - 0.12, 0.56), p(1.36, a + 0.12, 0.56), p(1.08, a + 0.14, 0.66), p(1.08, a - 0.14, 0.66), i % 3 ? worn : eye, i % 3 ? 0 : 1.5);
  }
}

// A tower or a trunk with cut corners, through levels of [z, s0, s1, half width].
// Gives back its port side, starboard side, front and back as faces. On the
// sides u runs aft and v from the first level to the last.
export function keep(b: HullBuilder, levels: number[][], paint: number, o: { cap?: number; cut?: number; plain?: boolean } & Cladding = {}) {
  const rings = levels.map(([z, s0, s1, w]) => {
    const c = o.cut ?? Math.min(s1 - s0, w * 2) * 0.2;
    return ([[s0, -w + c], [s0, w - c], [s0 + c, w], [s1 - c, w], [s1, w - c], [s1, -w + c], [s1 - c, -w], [s0 + c, -w]] as P2[]).map(([s, y]) => spot([s, y, z]));
  });
  b.loft(rings, paint, o.cap ?? paint);
  const lift = (crust(b) * orderOf(b).metres) / 1000;
  return ([[2, 3, [0, 1, 0]], [7, 6, [0, -1, 0]], [0, 1, [1, 0, 0]], [5, 4, [-1, 0, 0]]] as [number, number, Vec3][]).map(([i, k, out], side) => {
    const f = faceOf(b, [i, k].map((n) => rings.map((r) => r[n])), out),
      [l, w] = [f.u.at(-1)!, f.v.at(-1)!];
    if (!o.plain && Math.min(l, w) > lift * 6)
      clad(b, f, paint, { busy: 0.6, ...o, seed: (o.seed ?? 0) + levels[0][1] + side, creases: f.v.slice(1, -1).map((v) => [v, lift * 0.3]) }, [lift * 0.4, l - lift * 0.4, lift * 0.4, w - lift * 0.4]);
    return f;
  });
}
// The whole of a face, or what is left of it inside a border.
export const all = (f: Face, border = 0): Rect => [border, f.u.at(-1)! - border, border, f.v.at(-1)! - border];

// One missile door in a frame of its own, laid on a face. It has two leaves
// that meet in the middle, hinges, warning marks and a lamp: red is armed. An
// open one shows four rounds in their tubes, and its leaves stand up. `tall` is
// the height of the frame in metres.
export function silo(b: HullBuilder, f: Face, [u0, u1, v0, v1]: Rect, paint: number, o: { open?: boolean; tall?: number; seed?: number; round?: number } = {}) {
  const { tall = 1.6, open = false } = o,
    d = Math.min(u1 - u0, v1 - v0),
    rim = d * 0.13,
    [a0, a1, c0, c1] = [u0 + rim, u1 - rim, v0 + rim, v1 - rim],
    mid = (c0 + c1) / 2;
  // The frame: four bars with cut corners on a dark base.
  leaf(b, f, [u0, u1, v0, v1], tall * 0.3, soot);
  for (const r of [[u0, u1, v0, c0], [u0, u1, c1, v1], [u0, a0, c0, c1], [a1, u1, c0, c1]] as Rect[]) {
    const e = rim * 0.2,
      low = [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(([u, v]) => over(f, u, v, 0)),
      high = [[r[0] + e, r[2] + e], [r[1] - e, r[2] + e], [r[1] - e, r[3] - e], [r[0] + e, r[3] - e]].map(([u, v]) => over(f, u, v, tall));
    b.loft([low, high], iron, steel);
  }
  for (const v of [v0 + rim / 2, v1 - rim / 2])
    for (let i = 0; i < 6; i++) leaf(b, f, [a0 + ((a1 - a0) * (i + 0.12)) / 6, a0 + ((a1 - a0) * (i + 0.6)) / 6, v - rim * 0.2, v + rim * 0.2], tall * 1.04, i % 2 ? rust : worn, { flat: true });
  leaf(b, f, [u0 + rim * 0.25, u0 + rim * 0.75, mid - d * 0.12, mid + d * 0.12], tall * 1.1, open ? fire : eye, { glow: 1.4 });
  if (!open) {
    for (const [e, [c, g]] of [[c0, mid - 0.12], [mid + 0.12, c1]].entries()) {
      leaf(b, f, [a0, a1, c, g], tall * 0.55, shade(paint, 0.62), { foot: tall * 0.3, side: soot });
      const n = 3;
      for (let i = 0; i < n; i++) leaf(b, f, [a0 + ((a1 - a0) * (i + 0.06)) / n, a0 + ((a1 - a0) * (i + 0.94)) / n, c + d * 0.02, g - d * 0.02], tall * 0.75, shade(paint, 0.86 + 0.12 * ((i + e + (o.seed ?? 0)) % 3)), { foot: tall * 0.55, side: soot });
      // The lock: two hooks that reach over the gap.
      if (!e) for (const t of [0.24, 0.76]) leaf(b, f, [a0 + (a1 - a0) * t - d * 0.035, a0 + (a1 - a0) * t + d * 0.035, mid - d * 0.12, mid + d * 0.12], tall, steel, { foot: tall * 0.5, side: iron });
    }
    return;
  }
  leaf(b, f, [a0, a1, c0, c1], tall * 0.35, pit, { flat: true });
  for (const s of [0.27, 0.73])
    for (const t of [0.27, 0.73]) {
      const [u, v] = [a0 + (a1 - a0) * s, c0 + (c1 - c0) * t],
        q = Math.min(a1 - a0, c1 - c0) * 0.19;
      b.skin([[1.2, 0.36], [1.2, 0.9], [1, 0.9]].map(([r, h]) => Array.from({ length: 8 }, (_, i) => over(f, u + q * r * Math.cos((i * Math.PI) / 4), v + q * r * Math.sin((i * Math.PI) / 4), tall * h))), iron, pit);
      strand(b, [0.4, 0.95, 1.5, 2.1, 2.5].map((h) => over(f, u, v, tall * 0.5 + q * h)), [0.86, 0.86, 0.72, 0.36, 0.05].map((r) => (r * q) / f.metres), o.round ?? rust, { n: 8 });
      strand(b, [0.98, 1.14].map((h) => over(f, u, v, tall * 0.5 + q * h)), (q * 0.9) / f.metres, worn, { n: 8 });
    }
  for (const [e, v] of [[-1, c0], [1, c1]]) {
    const edge = (h: number, w: number, thick: number) => [over(f, a0, v + e * w, h), over(f, a1, v + e * w, h), over(f, a1, v + e * (w + thick), h), over(f, a0, v + e * (w + thick), h)];
    b.loft([edge(tall * 0.8, 0, 0.5), edge(tall + d * 0.3, d * 0.09, 0.5), edge(tall + d * 0.36, d * 0.12, 0.2)], paint, worn);
  }
}

// The inside of a hangar: a box between two stations, open at the second one.
// Lockers and pipes stand along the walls, windows look down from the far end,
// and the floor carries the marks of a landing place. All of it stays within
// `deep` metres of the walls. Half is the half width. With `side` it opens to
// port or to starboard: the two stations are then distances from the keel line,
// and y is the station of its middle.
export function hold(b: HullBuilder, [s0, s1]: P2, y: number, half: number, [floor, roof]: P2, o: { seed?: number; deep?: number; mark?: number; side?: number } = {}) {
  const { seed = 1, deep = 1.5, side: out } = o,
    v = (s: number, w: number, z: number) => spot(out ? [y + w, out * s, z] : [s, y + w, z]),
    [w, e] = [-half, half],
    mid: Vec3 = v((s0 + s1) / 2, 0, (floor + roof) / 2);
  const wall = (rows: Vec3[][], paint: number, glow: number) => {
    b.patch(rows, paint, glow);
    return faceOf(b, rows, minus(mid, rows[0][0]));
  };
  const below = wall([[v(s0, w, floor), v(s0, e, floor)], [v(s1, w, floor), v(s1, e, floor)]], soot, 0.2),
    above = wall([[v(s0, w, roof), v(s0, e, roof)], [v(s1, w, roof), v(s1, e, roof)]], hide, 0.25),
    end = wall([[v(s0, w, roof), v(s0, w, floor)], [v(s0, e, roof), v(s0, e, floor)]], steel, 0.35);
  const [, long, , wide] = all(below),
    tall = all(end)[3],
    { grain } = orderOf(b);
  clad(b, below, iron, { busy: 0, grain: 0.7, seed, glow: 0.3 });
  // A landing circle, broken in four places, and the line that leads out.
  const ring = Math.min(wide * 0.3, long * 0.3),
    lift = (crust(b) * orderOf(b).metres) / 1000;
  for (let i = 0; i < 4; i++) {
    const row = (r: number) => Array.from({ length: 5 }, (_, j) => {
      const t = ((i + 0.1 + j * 0.2) * Math.PI) / 2;
      return over(below, (o.mark ?? 0.5) * long + r * Math.cos(t), wide / 2 + r * Math.sin(t), lift * 1.15);
    });
    b.patch([row(ring), row(ring * 0.9)], i % 2 ? worn : rust, 0.4);
  }
  for (let i = 0; i < 4; i++) leaf(b, below, [long * (0.06 + i * 0.24), long * (0.18 + i * 0.24), wide / 2 - 0.3, wide / 2 + 0.3], lift * 1.15, worn, { glow: 0.5, flat: true });
  // The far end: a store door, and the windows of the hangar watch.
  clad(b, end, steel, { busy: 0.4, grain: 0.6, seed: seed + 1, glow: 0.35 });
  leaf(b, end, [wide * 0.38, wide * 0.62, tall * 0.56, tall], lift * 1.4, iron, { side: soot });
  leaf(b, end, [wide * 0.41, wide * 0.59, tall * 0.61, tall], lift * 1.6, moss, { foot: lift, glow: 0.3, side: soot });
  leaf(b, end, [wide * 0.22, wide * 0.78, tall * 0.26, tall * 0.4], lift * 1.5, soot);
  for (let i = 0; i < 5; i++) leaf(b, end, [wide * (0.24 + i * 0.108), wide * (0.33 + i * 0.108), tall * 0.285, tall * 0.375], lift * 1.7, 0xffd9a0, { glow: 1.4, flat: true });
  for (const side of [w, e]) {
    const f = wall([[v(s0, side, roof), v(s0, side, floor)], [v(s1, side, roof), v(s1, side, floor)]], hide, 0.25);
    clad(b, f, steel, { busy: 0, grain: 0.8, seed: seed + 2, glow: 0.3 }, [0, long, 0, tall * 0.62]);
    works(b, f, [long * 0.04, long * 0.96, tall * 0.68, tall * 0.97], seed + 5, deep, Math.max(1.6, grain * 0.5));
    const n = Math.max(2, Math.round(long / 11));
    for (let i = 0; i <= n; i++) {
      const u = 0.4 + (i * (long - 0.8)) / n;
      leaf(b, f, [u - 0.4, u + 0.4, 0, tall], deep * 0.8, iron, { side: hide, glow: 0.2 });
      if (i < n) leaf(b, f, [u + long / n / 2 - 1.8, u + long / n / 2 + 1.8, tall * 0.22, tall * 0.22 + 0.7], 0.6, 0xffd9a0, { glow: 1.6 });
    }
  }
  const n = Math.max(2, Math.round(long / 11));
  for (let i = 0; i <= n; i++) leaf(b, above, [0.1 + (i * (long - 1)) / n, 0.9 + (i * (long - 1)) / n, 0, wide], deep * 0.8, iron, { side: hide, glow: 0.2 });
  for (const t of [0.3, 0.7]) leaf(b, above, [long * 0.05, long * 0.95, wide * t - 0.4, wide * t + 0.4], 0.5, 0xffd9a0, { glow: 1.3 });
}

// A shut hangar door in its frame: leaves with ribs, a warning bar at the foot
// and a lamp in each upper corner. The low edge is at v1.
export function gate(b: HullBuilder, f: Face, r: Rect, paint: number, leaves = 5) {
  const lift = (crust(b) * orderOf(b).metres) / 1000,
    d = 1.1;
  leaf(b, f, [r[0] - d, r[1] + d, r[2] - d, r[3] + d], lift * 2, iron, { side: soot });
  const h = (r[3] - r[2]) / leaves;
  for (let i = 0; i < leaves; i++) {
    const v = r[2] + i * h;
    leaf(b, f, [r[0], r[1], v + 0.12, v + h - 0.12], lift * (2.4 + 0.5 * (i % 2)), shade(paint, i % 2 ? 1 : 0.8), { foot: lift * 2, side: soot });
    for (let k = 1; k < 4; k++) {
      const u = r[0] + ((r[1] - r[0]) * k) / 4;
      leaf(b, f, [u - 0.35, u + 0.35, v + 0.12, v + h - 0.12], lift * 3.4, iron, { foot: lift * 2 });
    }
  }
  const n = Math.round((r[1] - r[0]) / 1.7);
  for (let i = 0; i < n; i++) {
    const u = r[0] + ((r[1] - r[0]) * i) / n;
    leaf(b, f, [u + 0.15, u + 1.1, r[3] + 0.2, r[3] + d - 0.2], lift * 2.2, i % 2 ? worn : rust, { flat: true });
  }
  for (const u of [r[0] + 0.7, r[1] - 0.7]) leaf(b, f, [u - 0.5, u + 0.5, r[2] - d + 0.25, r[2] - 0.25], lift * 2.6, eye, { glow: 1.6 });
}

// A door for troops in the flank of a small craft: a panel with ribs, a grip
// rail, hinges, a warning edge at the sill and a lamp. The low edge is at v1.
export function port(b: HullBuilder, f: Face, r: Rect, paint: number) {
  const [l, w] = [r[1] - r[0], r[3] - r[2]],
    at_ = (u0: number, u1: number, v0: number, v1: number): Rect => [r[0] + l * u0, r[0] + l * u1, r[2] + w * v0, r[2] + w * v1];
  leaf(b, f, r, 0.1, paint, { side: soot });
  leaf(b, f, at_(0.12, 0.88, 0.36, 0.6), 0.16, shade(paint, 0.8), { foot: 0.1 });
  leaf(b, f, at_(0.12, 0.88, 0.64, 0.86), 0.16, shade(paint, 0.8), { foot: 0.1 });
  leaf(b, f, at_(0.24, 0.76, 0.1, 0.28), 0.13, iron, { foot: 0.1 });
  leaf(b, f, at_(0.3, 0.7, 0.13, 0.25), 0.15, 0xffd9a0, { glow: 1.5, flat: true });
  leaf(b, f, at_(0.8, 0.86, 0.3, 0.7), 0.26, worn, { foot: 0.12 });
  for (const v of [0.12, 0.72]) leaf(b, f, at_(-0.05, 0.06, v, v + 0.12), 0.2, steel, { foot: 0.05 });
  for (let i = 0; i < 6; i++) leaf(b, f, at_(0.04 + i * 0.155, 0.14 + i * 0.155, 0.91, 0.97), 0.12, i % 2 ? worn : rust, { flat: true });
}

// Three claw marks in the red of the clan, painted across a plate.
export function brand(b: HullBuilder, body: Body, s: number, q: number, size: number, paint = clan) {
  const k = metre(b) * size,
    side = Math.sign(q),
    girth = far(spot(on(body, s, q + 0.05)), spot(on(body, s, q - 0.05))) / U / 0.1,
    f = ground(b, body, s - k, s + k, q - (side * k * 0.7) / girth, q + (side * k * 0.7) / girth, { over: true }),
    [l, w] = [f.u.at(-1)!, f.v.at(-1)!],
    lift = (crust(b) * f.metres * 400) / 1000;
  for (let i = 0; i < 3; i++) {
    const u = l * (0.1 + 0.27 * i);
    b.patch(
      [0, 0.25, 0.6, 1].map((t) => {
        const half = l * 0.055 * Math.sin(Math.PI * (0.06 + 0.9 * t ** 0.7));
        return [-1, 1].map((e) => over(f, u + l * 0.22 * t + e * half, w * (0.06 + 0.88 * t) * (i === 1 ? 1 : 0.92), lift * 0.35));
      }),
      paint,
    );
  }
}

// ---- Guns.

// A Kristang railgun: a breech, then two bare rails with the bore between them,
// held by clamps and closed by a hooked muzzle. Size is the height of the
// breech. The station is that of the breech end. Returns the muzzle.
export function railgun(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  size: number,
  reach: number,
  o: { paint?: number; clamps?: number; hook?: number } = {},
): Vec3 {
  const end = s - reach,
    paint = o.paint ?? iron,
    n = o.clamps ?? 4,
    r = size / 2;
  housing(b, [[s, size * 0.95, size, y, z], [s - reach * 0.3, size * 0.95, size, y, z], [s - reach * 0.36, size * 0.7, size * 0.8, y, z]], paint, {
    cap: soot,
  });
  for (const u of [-1, 1])
    housing(
      b,
      [
        [s - reach * 0.3, size * 0.62, size * 0.3, y, z + u * r * 0.62],
        [end + size * 0.5, size * 0.52, size * 0.26, y, z + u * r * 0.58],
        [end + size * 0.42, size * 0.7, size * 0.42, y, z + u * r * 0.66],
        [end + (u > 0 ? 0 : (o.hook ?? 0.35) * size), size * 0.46, size * 0.22, y, z + u * r * 0.56],
      ],
      steel,
      { cap: soot },
    );
  // The bore glows dull red where the darts have scorched it.
  housing(b, [[s - reach * 0.3, size * 0.26, size * 0.44, y, z], [end + 5, size * 0.2, size * 0.36, y, z]], soot, { cap: pit });
  for (const u of [-1, 1]) b.box(at(s - reach * 0.6), (y + u * size * 0.13) * U, z * U, reach * 0.62 * U, size * 0.03 * U, size * 0.1 * U, 0xb01c0a, 0.95);
  // Cooling ribs on both rails, and the cable that charges them.
  for (let i = 0; i < 9; i++) {
    const c = s - reach * (0.34 + 0.062 * i);
    if (i % 4 !== 3) for (const u of [-1, 1]) b.box(at(c), y * U, (z + u * r * 0.93) * U, size * 0.07 * U, size * 0.4 * U, size * 0.1 * U, i % 2 ? iron : hide);
  }
  for (const u of [-1, 1]) tube(b, [[s - reach * 0.28, y + u * size * 0.4, z + r * 0.3], [s - reach * 0.44, y + u * size * 0.34, z + r * 0.62], [s - reach * 0.8, y + u * size * 0.31, z + r * 0.62]], size * 0.045, u > 0 ? rust : worn, { n: 4 });
  for (let i = 0; i < n; i++) {
    const c = s - reach * (0.42 + (0.46 * i) / Math.max(1, n - 1));
    housing(b, [[c + size * 0.13, size * 0.78, size * 0.96, y, z], [c - size * 0.13, size * 0.78, size * 0.96, y, z]], i % 2 ? iron : paint);
  }
  return [at(end) + 0.1, y * U, z * U];
}

// A bundle of plain maser barrels in one sleeve, as [y, z] from its middle.
export function bundle(b: HullBuilder, s: number, y: number, z: number, r: number, reach: number, spots: P2[], lens = eye): Vec3[] {
  return spots.map(([v, u], i) => {
    // Coolers near the root and a ring behind the muzzle.
    for (const [c, l, f] of [[0.3, 0.04, 1.5], [0.42, 0.04, 1.42], [0.54, 0.04, 1.34], [0.84, 0.025, 1.3]])
      turned(b, y + v, z + u, [[s - reach * (c - l), r * f], [s - reach * (c + l), r * f]], c > 0.8 ? worn : c > 0.4 && c < 0.5 ? rust : hide, { n: 8, cap: soot });
    return barrel(b, s, y + v, z + u, r, reach - (i % 3) * r * 0.5, i % 2 ? steel : iron, { lit: lens, n: 8 });
  });
}

// A point defence mount on whatever covers the hide: a ring, a low hood with a
// lamp for an eye, and two needles. Size is half its width in metres.
export function stinger(b: HullBuilder, body: Body, s: number, q: number, size = 2.4, o: { paint?: number; aim?: number } = {}) {
  const r = size * metre(b),
    base = laid(b, body, s, q),
    foot = new Vector3(...spot(on(body, s, q, base))),
    up = new Vector3(...spot(on(body, s, q, base + 10))).sub(foot).normalize(),
    ahead = new Vector3(o.aim ?? 1, 0, 0);
  ahead.addScaledVector(up, -ahead.dot(up)).normalize();
  const side = up.clone().cross(ahead);
  const p = (f: number, l: number, u: number) =>
    foot.clone().addScaledVector(ahead, f * r * U).addScaledVector(side, l * r * U).addScaledVector(up, u * r * U).toArray() as Vec3;
  const disc = (u: number, q_: number) => Array.from({ length: 8 }, (_, i) => p(q_ * Math.cos(((i + 0.5) * Math.PI) / 4), q_ * Math.sin(((i + 0.5) * Math.PI) / 4), u));
  b.loft([disc(-0.5, 1.2), disc(0.2, 1.1), disc(0.34, 0.9)], iron, soot);
  const cut_ = (f: number, w: number, top: number) => [p(f, -w, 0.3), p(f, w, 0.3), p(f, w, top * 0.7), p(f, w * 0.55, top), p(f, -w * 0.55, top), p(f, -w, top * 0.7)];
  b.loft([cut_(0.85, 0.5, 0.75), cut_(0.1, 0.74, 1.15), cut_(-0.9, 0.56, 0.95)], o.paint ?? steel, soot);
  for (const l of [-0.34, 0.34]) {
    const needle = (f: number, q_: number) => Array.from({ length: 5 }, (_, i) => p(f, l + q_ * Math.cos((i * 2 * Math.PI) / 5), 0.62 + q_ * Math.sin((i * 2 * Math.PI) / 5)));
    b.skin([needle(0.6, 0.15), needle(1.5, 0.13), needle(1.52, 0.09), needle(2.8, 0.08)], iron, pit);
  }
  b.quad(p(0.87, -0.14, 0.86), p(0.87, 0.14, 0.86), p(0.7, 0.14, 0.98), p(0.7, -0.14, 0.98), eye, 1.4);
}

// A heavy mount: a low faceted skull on a barbette with the barrels as teeth.
// It looks at the bow, or aft with aim -1. Flip hangs it under a hull. Size is
// the half width. Returns the muzzles in model units.
export function skull(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  size: number,
  o: { flip?: boolean; aim?: number; barrels?: number; reach?: number; paint?: number; trim?: number } = {},
): Vec3[] {
  const v = o.flip ? -1 : 1,
    aim = o.aim ?? 1,
    n = o.barrels ?? 2,
    reach = o.reach ?? 2.6,
    paint = o.paint ?? moss,
    trim = o.trim ?? scale,
    // One metre in sizes of the mount.
    m = metre(b) / size;
  const p = (f: number, l: number, u: number): Vec3 => [at(s) + aim * f * size * U, (y + l * size) * U, (z + v * u * size) * U];
  const disc = (u: number, r: number, k = 16) =>
    Array.from({ length: k }, (_, i) => p(r * Math.cos((i * 2 * Math.PI) / k), r * Math.sin((i * 2 * Math.PI) / k), u));
  b.skin([disc(-0.35, 1.06), disc(0.02, 1.06), disc(0.06, 1.0), disc(0.06, 0.92), disc(0.14, 0.92)], iron, soot);
  // Blocks round the ring that it turns on.
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * Math.PI) / 5,
      q = (r: number, w: number, u: number) => p(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), u);
    b.loft([[q(1.04, -0.09, -0.3), q(1.04, 0.09, -0.3), q(1.04, 0.09, -0.04), q(1.04, -0.09, -0.04)], [q(1.13, -0.07, -0.28), q(1.13, 0.07, -0.28), q(1.13, 0.07, -0.1), q(1.13, -0.07, -0.1)]], i % 3 ? steel : hide);
  }
  // The housing, from the gun face back to the counterweight.
  const low = 0.12;
  const cut_ = (f: number, w: number, top: number, crown: number) => [
    p(f, -w, low),
    p(f, w, low),
    p(f, w * 1.04, low + (top - low) * 0.5),
    p(f, w * crown, top),
    p(f, -w * crown, top),
    p(f, -w * 1.04, low + (top - low) * 0.5),
  ];
  const rings = [cut_(1.16, 0.5, 0.36, 0.7), cut_(0.5, 0.86, 0.7, 0.6), cut_(-0.5, 0.98, 0.76, 0.56), cut_(-1.2, 0.66, 0.6, 0.6)];
  b.loft(rings, paint, trim);
  for (const l of [-1, 1]) {
    const [i, k, h] = l > 0 ? [1, 2, 3] : [0, 5, 4];
    // Small plates on the cheeks and the temples.
    clad(b, faceOf(b, rings.map((r) => [r[i], r[k]]), [0, l, 0]), paint, { grain: 0.55, busy: 0.7, seed: s + 2 });
    clad(b, faceOf(b, rings.map((r) => [r[k], r[h]]), [0, l, v]), paint, { grain: 0.55, busy: 0.7, seed: s + 5 });
    // A brow plate over the guns, split down the middle.
    const at0 = (f: number, a: number, c: number, u0: number, u1: number, up: number) => [p(f, l * a, u0 + up), p(f, l * c, u1 + up)];
    const rows = [at0(1.22, 0.05, 0.42, 0.42, 0.36, 0.06), at0(0.46, 0.05, 0.58, 0.72, 0.68, 0.08), at0(-0.62, 0.05, 0.6, 0.76, 0.72, 0.14)];
    const feet = [at0(1.22, 0.05, 0.42, 0.3, 0.24, 0), at0(0.46, 0.05, 0.58, 0.6, 0.56, 0), at0(-0.62, 0.05, 0.6, 0.66, 0.62, 0)];
    b.patch(rows, shade(trim, 0.6));
    clad(b, faceOf(b, rows, [0, 0, v]), trim, { grain: 0.6, busy: 0.7, seed: s + 8 });
    b.patch([rows[0], feet[0]], worn);
    b.patch([rows[2], feet[2]], worn);
    for (const j of [0, 1]) b.patch([rows.map((r) => r[j]), feet.map((r) => r[j])], iron);
    // Cheek thorns that point back.
    b.loft(
      [
        [p(-0.3, l * 0.94, 0.3), p(-0.95, l * 0.84, 0.3), p(-0.95, l * 0.8, 0.56), p(-0.3, l * 0.92, 0.52)],
        [p(-1.4, l * 1.3, 0.42), p(-1.5, l * 1.28, 0.42), p(-1.5, l * 1.27, 0.46), p(-1.4, l * 1.29, 0.46)],
      ],
      trim,
    );
    // The arm of the range finder, with a lens at its end.
    const arm = (f: number, l0: number, r: number) => Array.from({ length: 6 }, (_, j) => p(f + r * Math.cos((j * Math.PI) / 3), l * l0, 0.62 + r * Math.sin((j * Math.PI) / 3)));
    b.skin([arm(0, 0.6, 0.05), arm(0, 1.02, 0.05), arm(0, 1.02, 0.08), arm(0, 1.12, 0.08)], steel, soot);
    b.quad(p(0.085, l * 1.04, 0.585), p(0.085, l * 1.1, 0.585), p(0.085, l * 1.1, 0.655), p(0.085, l * 1.04, 0.655), eye, 1.5);
  }
  b.box(at(s) + aim * 0.98 * size * U, y * U, (z + v * 0.5 * size) * U, 0.3 * size * U, 0.12 * size * U, 0.06 * size * U, eye, 1.4);
  // The loading door in the back, and the loaders' lamps.
  for (const [l, w, h, u, paint_, glow] of [[0, 0.3, 0.26, 0.32, soot, 0], [0, 0.22, 0.18, 0.31, steel, 0], [0, 0.14, Math.min(0.05, m), 0.5, 0xffd9a0, 1.5]])
    b.box(at(s) - aim * (1.2 + (glow ? 0.02 : 0.01)) * size * U, (y + l) * U, (z + v * u * size) * U, 0.05 * size * U, 2 * w * size * U, 2 * h * size * U * 0.5, paint_, glow);
  const muzzles: Vec3[] = [];
  const tubeAt = (f: number, l: number, r: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4,
        [x, py, pz] = p(f, l, 0.3);
      return [x, py + r * size * U * Math.cos(a), pz + r * size * U * Math.sin(a)] as Vec3;
    });
  for (let i = 0; i < n; i++) {
    const l = n === 1 ? 0 : -0.34 + (0.68 * i) / (n - 1),
      far_ = 1.1 + reach,
      f = (t: number) => 1.1 + reach * t;
    // The mantle, the sleeve and the barrel, then rings and the brake.
    b.skin([tubeAt(0.9, l, 0.19), tubeAt(1.2, l, 0.19), tubeAt(1.26, l, 0.16), tubeAt(f(0.36), l, 0.15), tubeAt(f(0.4), l, 0.1), tubeAt(far_ - 0.42, l, 0.09)], iron, pit);
    for (const [t, r, d] of [[0.2, 0.18, 0.06], [0.56, 0.115, 0.06]]) b.skin([tubeAt(f(t) - d, l, r), tubeAt(f(t) + d, l, r)], t > 0.5 ? worn : steel, soot);
    b.skin([tubeAt(far_ - 0.46, l, 0.12), tubeAt(far_ - 0.4, l, 0.15), tubeAt(far_, l, 0.14), tubeAt(far_, l, 0.085), tubeAt(far_ - 0.1, l, 0.075)], steel, pit);
    for (const e of [-1, 1]) for (const c of n > 2 ? [0.2] : [0.12, 0.26]) b.box(at(s) + aim * (far_ - c) * size * U, (y + (l + e * 0.142) * size) * U, (z + v * 0.3 * size) * U, 0.07 * size * U, 0.02 * size * U, 0.1 * size * U, pit);
    const q = p(far_, l, 0.3);
    muzzles.push([q[0] + aim * 0.1, q[1], q[2]]);
  }
  return muzzles;
}

// ---- Drives.

// A red furnace in a frame of any outline, facing aft with its lip at s. Bars
// cross the throat like the grate of a stove.
export function furnace(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  outline: P2[],
  depth: number,
  o: { frame?: number; bars?: number; upright?: boolean } = {},
) {
  const ring = (f: number, back: number): Vec3[] => outline.map(([v, u]) => [at(s - back), (y + v * f) * U, (z + u * f) * U]);
  const frame = o.frame ?? iron,
    n = outline.length;
  const wall = (a: Vec3[], c: Vec3[], paint: number, glow = 0) => {
    for (let i = 0; i < n; i++) b.quad(a[i], a[(i + 1) % n], c[(i + 1) % n], c[i], paint, glow);
  };
  wall(ring(0.84, depth), ring(1, depth * 0.35), frame);
  wall(ring(1, depth * 0.35), ring(1, depth * 0.08), frame);
  // Two hoops round the shroud.
  for (const c of [0.72, 0.5]) {
    wall(ring(1.02, depth * (c + 0.05)), ring(1.02, depth * c), steel);
    wall(ring(1.02, depth * c), ring(0.9, depth * c), soot);
    wall(ring(1.02, depth * (c + 0.05)), ring(0.88, depth * (c + 0.05)), soot);
  }
  // Loose petals of armor behind them, every other one longer. The lips are
  // burnt, and the shroud shows dark between them.
  const long = outline.map((p, i) => Math.hypot(p[0] - outline[(i + 1) % n][0], p[1] - outline[(i + 1) % n][1])),
    unit = long.reduce((sum, l) => sum + l, 0) / 14;
  let count = 0;
  for (let i = 0; i < n; i++) {
    const parts = Math.max(1, Math.round(long[i] / unit));
    for (let k = 0; k < parts; k++, count++) {
      const [t0, t1] = [(k + 0.06) / parts, (k + 0.94) / parts],
        [front, back] = [depth * 0.44, count % 2 ? depth * 0.03 : 0];
      const point = (t: number, f: number, s_: number): Vec3 => {
        const [p, q] = [outline[i], outline[(i + 1) % n]];
        return [at(s - s_), (y + (p[0] + (q[0] - p[0]) * t) * f) * U, (z + (p[1] + (q[1] - p[1]) * t) * f) * U];
      };
      const row = (s_: number, f: number) => [point(t0, f, s_), point(t1, f, s_)];
      const rows = [row(front, 1.0), row(front, 1.05), row(depth * 0.16, 1.085), row(depth * 0.1, 1.08), row(back, 1.045), row(back, 0.99)];
      b.patch(rows.slice(0, 3), count % 3 ? hide : scale);
      b.patch(rows.slice(2, 4), worn);
      b.patch(rows.slice(3), 0x2a1a16);
      for (const j of [0, 1]) b.patch([rows.slice(1, 5).map((r) => r[j]), [front, depth * 0.16, depth * 0.1, back].map((d) => row(d, 0.98)[j])], soot);
    }
  }
  wall(ring(1, depth * 0.08), ring(0.93, 0), worn);
  wall(ring(0.93, 0), ring(0.82, 0), steel);
  // The throat is lit by the fire below it.
  wall(ring(0.82, 0), ring(0.74, depth * 0.3), soot);
  wall(ring(0.74, depth * 0.3), ring(0.68, depth * 0.55), 0x7a1408, 0.9);
  b.skin([ring(0.72, depth * 0.55), ring(0.7, depth * 0.54)], fire, fire, 1.5);
  b.skin([ring(0.42, depth * 0.52), ring(0.34, depth * 0.5)], heat, heat, 2.1);
  // The hoop that lights the fire stands clear of the walls, on the bars.
  wall(ring(0.6, depth * 0.36), ring(0.6, depth * 0.24), soot);
  wall(ring(0.6, depth * 0.24), ring(0.54, depth * 0.24), iron);
  wall(ring(0.54, depth * 0.24), ring(0.54, depth * 0.36), 0x7a1408, 0.7);
  const wide = Math.max(...outline.map(([v]) => v)),
    tall = Math.max(...outline.map(([, u]) => u)),
    bars = o.bars ?? 3;
  for (let i = 0; i < bars; i++) {
    const f = bars === 1 ? 0 : -0.44 + (0.88 * i) / (bars - 1),
      up = o.upright ?? true;
    // Keep each bar inside the throat where the outline narrows.
    const span = 0.74 * reachOf(outline, up ? f * wide * 0.8 : f * tall * 0.8, up);
    b.box(
      at(s - depth * 0.24),
      (y + (up ? f * wide * 0.8 : 0)) * U,
      (z + (up ? 0 : f * tall * 0.8)) * U,
      depth * 0.07 * U,
      (up ? Math.min(wide, tall) * 0.08 : 2 * span) * U,
      (up ? 2 * span : Math.min(wide, tall) * 0.08) * U,
      soot,
    );
  }
}
// Half the height of an outline at y, or half its width at z.
function reachOf(outline: P2[], v: number, upright: boolean) {
  let least = Infinity;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length],
      [a, c] = upright ? [p[0], q[0]] : [p[1], q[1]];
    if ((a - v) * (c - v) > 0 || a === c) return;
    const t = (v - a) / (c - a);
    least = Math.min(least, Math.abs(upright ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t));
  });
  return Number.isFinite(least) ? least : 0;
}
// Outlines for the drives: a square with cut corners, and a round.
export const cut = (w: number, h: number, c = 0.24): P2[] => {
  const y = w / 2,
    z = h / 2,
    k = Math.min(w, h) * c;
  return [
    [y - k, -z],
    [y, -z + k],
    [y, z - k],
    [y - k, z],
    [-y + k, z],
    [-y, z - k],
    [-y, -z + k],
    [-y + k, -z],
  ];
};

export const round = (r: number, n = 16): P2[] =>
  Array.from({ length: n }, (_, i) => [r * Math.cos(((i + 0.5) * 2 * Math.PI) / n), r * Math.sin(((i + 0.5) * 2 * Math.PI) / n)]);

// A small round thruster with a lit throat, for the corners of a stern.
export function spitter(b: HullBuilder, s: number, y: number, z: number, r: number, depth: number) {
  turned(
    b,
    y,
    z,
    [
      [s - depth, r * 0.8],
      [s - depth * 0.4, r],
      [s, r],
      [s, r * 0.76],
      [s - depth * 0.4, r * 0.6],
    ],
    iron,
    { n: 12 },
  );
  turned(b, y, z, [[s - depth * 0.36, r * 0.64], [s - depth * 0.35, r * 0.5]], fire, { n: 12, glow: 1.5 });
}

// A round lift engine in the belly, facing down with its lip at z. Vanes stand
// across the throat, which is all a small ship needs to hover.
export function lifter(b: HullBuilder, s: number, y: number, z: number, r: number, depth: number, vanes = 3) {
  const disc = (f: number, up: number, n = 20): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) * 2 * Math.PI) / n;
      return [at(s - r * f * Math.cos(a)), (y + r * f * Math.sin(a)) * U, (z + up) * U];
    });
  b.skin([disc(1.12, depth), disc(1.12, depth * 0.3), disc(1, 0), disc(0.86, 0), disc(0.78, depth * 0.35), disc(0.72, depth * 0.6)], iron);
  b.patch([disc(1.01, -0.3), disc(0.94, -0.3)].map((d) => [...d, d[0]]), worn);
  // Armor blocks round the bell, with a feed pipe into every third one.
  for (let i = 0; i < 12; i++) {
    const q = (f: number, t: number, up: number): Vec3 => {
      const a = ((i + 0.5 + t) * Math.PI) / 6;
      return [at(s - r * f * Math.cos(a)), (y + r * f * Math.sin(a)) * U, (z + depth * up) * U];
    };
    b.loft([[q(1.08, -0.4, 0.2), q(1.08, 0.4, 0.2), q(1.1, 0.4, 0.95), q(1.1, -0.4, 0.95)], [q(1.17, -0.32, 0.3), q(1.17, 0.32, 0.3), q(1.24, 0.34, 0.95), q(1.24, -0.34, 0.95)]], i % 3 ? hide : scale, i % 3 ? hide : moss);
    if (i % 3 === 1) strand(b, [q(1.2, 0, 0.6), q(1.36, 0, 0.7), q(1.44, 0, 1.1)], 0.055 * r * U, i % 2 ? rust : steel, { n: 5 });
  }
  // A second hoop inside, below the fire.
  b.patch([disc(0.62, depth * 0.44), disc(0.62, depth * 0.3), disc(0.55, depth * 0.3), disc(0.55, depth * 0.44)].map((d) => [...d, d[0]]), iron);
  b.skin([disc(0.76, depth * 0.56), disc(0.7, depth * 0.55)], fire, fire, 1.4);
  b.skin([disc(0.4, depth * 0.5), disc(0.3, depth * 0.48)], heat, heat, 2);
  for (let i = 0; i < vanes; i++) {
    const v = -0.42 + (0.84 * i) / Math.max(1, vanes - 1);
    b.box(at(s), (y + r * v) * U, (z + depth * 0.2) * U, 1.6 * r * Math.sqrt(1 - v * v) * U, r * 0.07 * U, depth * 0.24 * U, soot);
  }
}

// ---- The docking place.

// The collar on its armored seat, in the middle of a flat place of its own. The
// normal is up on the back and down on the belly. The place is a long plate with
// sloped sides that reach `deep` into the hull. Arrows of light lead along it to
// the collar, four slotted blocks take the jaws of a clamp, and horns at the
// corners fend a clumsy pilot off. Everything keeps two metres below the face.
// Size is `gauge` of the ship, so the parts below are the same on all of them.
export function dock(b: HullBuilder, s: number, z: number, size: number, up = 1, o: { long?: number; wide?: number; deep?: number; paint?: number; horns?: boolean } = {}) {
  const { long = 3.3, wide = 2, deep = 0.7, paint = scale, horns = true } = o;
  const p = (f: number, l: number, u: number): Vec3 => [at(s - f * size), l * size * U, (z + up * u * size) * U];
  const plan = (l: number, w: number, u: number) => [p(l, -w * 0.55, u), p(l, w * 0.55, u), p(l * 0.62, w, u), p(-l * 0.62, w, u), p(-l, w * 0.55, u), p(-l, -w * 0.55, u), p(-l * 0.62, -w, u), p(l * 0.62, -w, u)];
  b.loft([plan(long + 0.5, wide + 0.45, -deep), plan(long, wide, -0.06), plan(long - 0.06, wide - 0.06, 0)], hide, soot);
  // The deck: plates on both sides of a dark lane.
  for (const e of [-1, 1]) {
    const deck = (l0: number, l1: number, f0: number, f1: number) => faceOf(b, [f0, f1].map((f) => [p(f, e * l0, 0), p(f, e * l1, 0)]), [0, 0, up]);
    clad(b, deck(0.62, wide - 0.1, long * 0.6, -long * 0.6), paint, { grain: 0.5, busy: 0.4, seed: 5 });
    for (const d of [-1, 1]) clad(b, deck(0.46, wide * 0.62, d * long * 0.62, d * (long - 0.1)), paint, { grain: 0.45, busy: 0, seed: 7 });
    // Lamps down both edges.
    for (let i = 0; i <= 8; i++) {
      const f = (i / 4 - 1) * long * 0.58;
      b.quad(p(f - 0.07, e * (wide - 0.09), 0.09), p(f + 0.07, e * (wide - 0.09), 0.09), p(f + 0.07, e * (wide - 0.01), 0.05), p(f - 0.07, e * (wide - 0.01), 0.05), i % 4 ? eye : fire, 1.6);
    }
    for (const d of [-1, 1]) {
      // Arrows of light that point at the collar.
      for (let i = 0; i < 4; i++) {
        const f = 1.62 + i * 0.36;
        if (f + 0.3 > long) continue;
        b.quad(p(d * f, 0, 0.03), p(d * (f + 0.13), 0, 0.03), p(d * (f + 0.3), e * 0.34, 0.03), p(d * (f + 0.17), e * 0.34, 0.03), i ? eye : fire, 1.6);
      }
      // A block with a slot for one jaw.
      const a = Math.atan2(e, d),
        q = (r: number, w: number, u: number) => p(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), u);
      for (const w of [-0.3, 0.3]) b.loft([[q(0.98, w - 0.1, 0), q(1.6, w - 0.1, 0), q(1.6, w + 0.1, 0), q(0.98, w + 0.1, 0)], [q(1, w - 0.08, 0.42), q(1.36, w - 0.08, 0.36), q(1.36, w + 0.08, 0.36), q(1, w + 0.08, 0.42)]], worn, steel);
      b.quad(q(1.02, -0.2, 0.2), q(1.5, -0.2, 0.06), q(1.5, 0.2, 0.06), q(1.02, 0.2, 0.2), rust);
      // Hoses from the wells in the deck to the root of the collar.
      const well = p(d * 1.28, e * 1.34, 0);
      b.box(well[0], well[1], well[2] + up * 0.05 * size * U, 0.44 * size * U, 0.34 * size * U, 0.16 * size * U, iron);
      strand(b, curve([p(d * 1.2, e * 1.3, 0.1), p(d * 0.9, e * 1.28, 0.3), p(d * 0.5, e * 1.08, 0.24), p(d * 0.32, e * 0.9, 0.1)].map((x): P3 => x), 3), 0.055 * size * U, d > 0 ? rust : steel, { n: 5 });
      if (!horns) continue;
      const root = (f: number, l: number) => p(d * f, e * l, -0.1);
      b.loft([[root(long * 0.72, wide * 0.72), root(long * 0.6, wide * 0.94), root(long * 0.5, wide * 0.86), root(long * 0.6, wide * 0.66)], [0.66, 0.6, 0.55, 0.6].map((f, i) => p(d * long * f, e * wide * [0.86, 0.95, 0.92, 0.84][i], 0.26)), Array.from({ length: 4 }, () => p(d * long * 0.6, e * wide * 0.8, 0.44))], paint === moss ? scale : moss, worn);
    }
  }
  // The seat, a ring of small lamps round it, and the collar.
  const seat = (r: number, u: number) => Array.from({ length: 16 }, (_, i) => p(r * Math.cos(((i + 0.5) * Math.PI) / 8), r * Math.sin(((i + 0.5) * Math.PI) / 8), u));
  b.skin([seat(1.42, -0.1), seat(1.42, 0.04), seat(1.12, 0.2), seat(1.02, 0.2)], hide, soot);
  for (let i = 0; i < 16; i++) {
    const [a, c] = [(i * Math.PI) / 8, ((i + 0.34) * Math.PI) / 8],
      q = (x: number, r: number, u: number) => p(r * Math.cos(x), r * Math.sin(x), u);
    b.quad(q(a, 1.36, 0.085), q(c, 1.36, 0.085), q(c, 1.28, 0.13), q(a, 1.28, 0.13), i % 4 ? eye : fire, 1.6);
  }
  collar(b, s, 0, z + up * size * 0.3, size, [0, up], steel, eye);
}
