import { Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import {
  at, ball, barrel, collar, curve, ease, fillet, mirror, spot, stops, tube, turned, U,
  type HullBuilder, type P2, type P3, type Rib,
} from './parts';

// The Bosphuraq are birds, and so are their ships: a beak, a deep breast keel,
// a tail, and fins that fold over each other like flight feathers. Bronze and
// tan over umber, with the green of old bronze at the feather tips.
export const bronze = 0x9a7040,
  brown = 0x7a5836,
  copper = 0x68452b,
  tan = 0xb99c70,
  sand = 0xd8c39a,
  umber = 0x473a2f,
  bark = 0x2e2620,
  hollow = 0x120d0a,
  verdigris = 0x2c665d,
  horn = 0x47403a,
  amber = 0xffa53a,
  candle = 0xffd08a,
  whiteheat = 0xfff0cf;

// Every Bosphuraq hull has this section: a ridge along the back, sloped
// shoulders, a flank and a narrow bottom. A knot is a station, the half beam,
// the crown, the bottom and the height of the widest line.
export const bird = ([, half, top, bottom, waist]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.2, bottom],
      [half * 0.78, bottom + (waist - bottom) * 0.42],
      [half, waist],
      [half * 0.82, waist + (top - waist) * 0.55],
      [half * 0.22, top],
    ]),
    5,
    3,
  );

// ---- A swept hull as a surface with addresses.
//
// A place on the hull is a station s, an address u round the section and a
// side. The whole numbers of u are the corners of the outline from the keel
// up, so 1.5 is the middle of the flat between the second corner and the
// third. Half a step below the first corner is the keel line, and half a step
// above the last is the crown. Lift is measured out along the true normal.
//
// A grain, in stations, cuts the hull only at its multiples and draws straight
// lines between them. A hull with thousands of small parts needs one.
export type Skin = (s: number, u: number, side: number, lift?: number) => Vec3;

export function skinned(knots: number[][], shape: (k: number[]) => P2[], k = 3, y = 0, z = 0, grain = 0): Skin {
  type Cut = { points: P2[]; run: number[]; marks: number[]; middle: number };
  const cuts = new Map<number, Cut>();
  const cut = (s: number) => {
    let c = cuts.get(s);
    if (!c) {
      const outline = shape(ease(knots, s)),
        half = outline.slice(0, outline.length / 2);
      const points: P2[] = [[0, half[0][1]], ...half, [0, half.at(-1)![1]]];
      const run = [0];
      for (let i = 1; i < points.length; i++)
        run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
      const along = (i: number) => run[Math.floor(i)] + (run[Math.ceil(i)] - run[Math.floor(i)]) * (i % 1);
      const corners = half.length / (k + 1);
      const marks = Array.from({ length: corners }, (_, j) => along(1 + j * (k + 1) + k / 2));
      c = { points, run, marks: [0, ...marks, run.at(-1)!], middle: (half[0][1] + half.at(-1)![1]) / 2 };
      cuts.set(s, c);
    }
    return c;
  };
  const across = (s: number, u: number): P2 => {
    const { points, run, marks } = cut(s),
      last = marks.length - 3;
    const j = u < 0 ? 0 : u >= last ? last + 1 : Math.floor(u) + 1,
      t = u < 0 ? (u + 0.5) * 2 : u >= last ? (u - last) * 2 : u % 1;
    const d = marks[j] + (marks[j + 1] - marks[j]) * Math.min(1, Math.max(0, t));
    let i = 1;
    while (i < run.length - 1 && run[i] < d) i++;
    const f = (d - run[i - 1]) / (run[i] - run[i - 1] || 1),
      [a, c] = [points[i - 1], points[i]];
    return [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
  };
  const flat = (s: number, u: number, side: number) => {
    let [v, w] = [0, 0];
    if (grain) {
      const n = Math.floor(s / grain),
        f = s / grain - n,
        [a, c] = [across(n * grain, u), across((n + 1) * grain, u)];
      [v, w] = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
    } else [v, w] = across(s, u);
    return new Vector3(at(s), (y + side * v) * U, (z + w) * U);
  };
  return raised(flat, (s) => [y, z + cut(grain ? Math.round(s / grain) * grain : s).middle]);
}
// Add the lift to a bare surface. The middle tells the normal which way is out.
const raised =
  (flat: (s: number, u: number, side: number) => Vector3, middle: (s: number, side: number) => P2): Skin =>
  (s, u, side, lift = 0) => {
    const p = flat(s, u, side);
    if (!lift) return [p.x, p.y, p.z];
    const n = flat(s + 1, u, side)
      .sub(flat(s - 1, u, side))
      .cross(flat(s, u + 0.04, side).sub(flat(s, u - 0.04, side)))
      .normalize();
    const [y, z] = middle(s, side);
    if (n.y * (p.y - y * U) + n.z * (p.z - z * U) < 0) n.negate();
    p.addScaledVector(n, lift * U);
    return [p.x, p.y, p.z];
  };

// A pod whose middle wanders off the keel line, one on each side. A knot is a
// station, the middle, half the width, half the height and the lean outboard.
// Its address u counts quarter turns: 0 the keel, 1 outboard, 2 the top.
export function podded(knots: number[][], power = 2.4): Skin {
  return raised(
    (s, u, side) => {
      const [, y, z, w, h, lean = 0] = ease(knots, s),
        a = (u - 1) * (Math.PI / 2),
        [c, d] = [Math.cos(a), Math.sin(a)];
      const v = w * Math.sign(c) * Math.abs(c) ** (2 / power),
        t = h * Math.sign(d) * Math.abs(d) ** (2 / power);
      return new Vector3(at(s), side * (y + v - t * lean) * U, (z + t) * U);
    },
    (s, side) => {
      const [, y, z] = ease(knots, s);
      return [side * y, z];
    },
  );
}
export function pod(b: HullBuilder, knots: number[][], side: number, paint: number, o: { power?: number; step?: number; n?: number; cap?: number } = {}) {
  const skin = podded(knots, o.power),
    n = o.n ?? 20;
  b.skin(
    stops(knots, o.step ?? 14).map((s) => Array.from({ length: n }, (_, i) => skin(s, ((i + 0.5) * 4) / n, side))),
    paint,
    o.cap ?? paint,
  );
  return skin;
}

// The skin of a blade, so that plates and lamps can lie on a fin as on a hull.
// Here s counts the ribs from the root, and u runs from the leading edge at 0
// to the trailing edge at 1. The side is 1 on the face that looks along `up`.
const lens = [[0, 0], [0.06, 0.55], [0.2, 0.92], [0.42, 1], [0.7, 0.72], [0.9, 0.34], [1, 0]];
export const bladed = (ribs: Rib[], up: Vec3): Skin => (s, u, side, lift = 0) => {
  const i = Math.min(ribs.length - 2, Math.max(0, Math.floor(s))),
    f = s - i,
    [a, c] = [ribs[i], ribs[i + 1]];
  const mix = (p: number, q: number) => p + (q - p) * f;
  let j = 1;
  while (j < lens.length - 1 && lens[j][0] < u) j++;
  const [c0, t0] = lens[j - 1],
    [c1, t1] = lens[j];
  const out = side * ((t0 + ((t1 - t0) * (u - c0)) / (c1 - c0)) * mix(a.thick, c.thick) * 0.5 + lift * U);
  return a.lead.map((_, k) => {
    const lead = mix(a.lead[k], c.lead[k]);
    return lead + (mix(a.trail[k], c.trail[k]) - lead) * u + up[k] * out;
  }) as Vec3;
};

export type Panel = {
  // Height off the hull at the leading and at the trailing end.
  lift?: number | [number, number];
  rim?: number;
  glow?: number;
  // How far each end runs forward or aft of its station, across the panel.
  fore?: (v: number) => number;
  aft?: (v: number) => number;
  step?: number;
  cols?: number;
};
// A plate that lies on a surface between two stations and two addresses. Its
// edges drop back into the hull.
export function panel(
  b: HullBuilder,
  skin: Skin,
  [s0, s1]: [number, number],
  [u0, u1]: [number, number],
  side: number,
  paint: number,
  o: Panel = {},
) {
  const [low, high] = typeof o.lift === 'object' ? o.lift : [o.lift ?? 1.2, o.lift ?? 1.2];
  const rows = Math.max(1, Math.ceil((s1 - s0) / (o.step ?? 14))),
    cols = o.cols ?? Math.max(2, Math.ceil((u1 - u0) * 3));
  const place = (j: number, i: number, sunk: boolean) => {
    const t = j / rows,
      v = i / cols,
      a = s0 + (o.fore?.(v) ?? 0),
      c = s1 + (o.aft?.(v) ?? 0);
    return skin(a + (c - a) * t, u0 + (u1 - u0) * v, side, sunk ? -0.6 : low + (high - low) * t);
  };
  const row = (j: number, sunk = false) => Array.from({ length: cols + 1 }, (_, i) => place(j, i, sunk)),
    edge = (i: number, sunk = false) => Array.from({ length: rows + 1 }, (_, j) => place(j, i, sunk));
  b.patch(
    Array.from({ length: rows + 1 }, (_, j) => row(j)),
    paint,
    o.glow,
  );
  const rim = o.rim ?? paint;
  for (const j of [0, rows]) b.patch([row(j), row(j, true)], rim);
  for (const i of [0, cols]) b.patch([edge(i), edge(i, true)], rim);
}
// Ends for a panel: a rounded one, a pointed one and a slanted one.
export const rounded = (by: number) => (v: number) => -by * (2 * v - 1) ** 2;
export const pointed = (by: number) => (v: number) => -by * Math.abs(2 * v - 1);
export const slanted = (by: number) => (v: number) => by * v;

// Contour feathers: rows of armour scales that lift at the trailing edge, each
// over the root of the next, like slates on a roof.
export function coverts(
  b: HullBuilder,
  skin: Skin,
  [s0, s1]: [number, number],
  [u0, u1]: [number, number],
  rows: number,
  pitch: number,
  paints: number[],
  o: { lift?: number; rim?: number; lean?: number } = {},
) {
  const wide = (u1 - u0) / rows,
    lift = o.lift ?? 2.4;
  for (const side of [-1, 1])
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * pitch * 0.5 + r * (o.lean ?? 0);
      for (let s = s0 + shift, j = 0; s + pitch * 0.9 < s1 + r * (o.lean ?? 0); s += pitch, j++)
        panel(b, skin, [s, s + pitch * 1.35], [u0 + r * wide + wide * 0.03, u0 + (r + 1) * wide - wide * 0.03], side, paints[(j * 2 + r) % paints.length], {
          lift: [0.2, lift],
          rim: o.rim ?? bark,
          aft: rounded(pitch * 0.42),
          fore: rounded(pitch * 0.2),
          step: pitch * 0.46,
          cols: 4,
        });
    }
}

// A long row of lit windows, sunk in a dark band. Height is in addresses.
export function gallery(
  b: HullBuilder,
  skin: Skin,
  [s0, s1]: [number, number],
  u: number,
  high: number,
  pitch: number,
  o: { band?: number; skip?: number; tint?: number; lift?: number } = {},
) {
  const n = Math.floor((s1 - s0) / pitch),
    skip = o.skip ?? 7,
    lift = o.lift ?? 0.5;
  for (const side of [-1, 1]) {
    if (o.band !== 0)
      panel(b, skin, [s0 - pitch, s1 + pitch], [u - high * 1.1, u + high * 1.1], side, o.band ?? bark, { lift, step: 20, cols: 1 });
    for (let i = 0; i < n; i++) {
      if (i % skip === skip - 2) continue;
      const s = s0 + i * pitch,
        a = s + pitch * 0.2,
        c = s + pitch * 0.8;
      b.quad(
        skin(a, u - high / 2, side, lift + 0.35),
        skin(c, u - high / 2, side, lift + 0.35),
        skin(c, u + high / 2, side, lift + 0.35),
        skin(a, u + high / 2, side, lift + 0.35),
        i % 5 === 1 ? candle : (o.tint ?? amber),
        1.6,
      );
    }
  }
}

// A flight feather, which is a radiator fin: a long blade with a spine nearer
// its outer edge, cut to a scimitar point. Width runs along `across`, given in
// [s, y, z] and pointing at the outer edge. Glow lights the root from below.
//
// Barbs are the joints between the plates of the fin: thin dark lines that run
// from the spine to both edges and lean towards the tip.
export type Quill = {
  tip?: number;
  shaft?: number;
  from?: number;
  steps?: number;
  belly?: number;
  heat?: number;
  barbs?: number;
  barb?: number;
  // Barbs on the under side too, for a fin that stands up.
  twice?: boolean;
};
export function quill(
  b: HullBuilder,
  points: P3[],
  width: number | [number, number],
  thick: number,
  across: P3,
  paint: number,
  o: Quill = {},
) {
  const path = curve(points, o.steps ?? 3),
    n = path.length - 1,
    [wide, end] = typeof width === 'number' ? [width, width] : width;
  const cutaway = 0.72,
    past = (t: number) => Math.max(0, (t - cutaway) / (1 - cutaway));
  const inner = (t: number) => -1 + 1.72 * past(t) ** 1.5,
    outer = (t: number) => 1 - 0.2 * past(t) ** 3;
  // More rows near the tip, so its curve is clean.
  const rows = path.flatMap((p, i): [P3, number][] => {
    if (i < n - 2) return [[p, i / n]];
    if (i === n) return [[p, 1]];
    const q = path[i + 1];
    return [0, 0.33, 0.67].map((f) => [p.map((v, k) => v + (q[k] - v) * f) as P3, (i + f) / n]);
  });
  const long = Math.hypot(...across) || 1;
  const cuts = rows.map(([p, t]) => {
    const before = path[Math.max(0, Math.round(t * n) - 1)],
      after = path[Math.min(n, Math.round(t * n) + 1)];
    const up = new Vector3(...spot(after))
      .sub(new Vector3(...spot(before)))
      .cross(new Vector3(-across[0], across[1], across[2]))
      .normalize();
    if (up.z < -0.02) up.negate();
    const h = thick * (0.4 + 0.6 * (1 - t) ** 0.8) * U,
      w = ((wide + (end - wide) * t) * Math.min(1, 0.45 + t * 3.2)) / 2 / long;
    const [x0, x1] = [inner(t), outer(t)];
    const put = (f: number, lift: number): Vec3 => {
      const v = (x0 + (x1 - x0) * f) * w;
      const [x, y, z] = spot([p[0] + across[0] * v, p[1] + across[1] * v, p[2] + across[2] * v]);
      return [x + up.x * lift * h, y + up.y * lift * h, z + up.z * lift * h];
    };
    return {
      top: [put(0, 0), put(0.3, 0.38), put(0.58, 0.5)],
      face: [put(0.58, 0.5), put(0.8, 0.42), put(1, 0)],
      under: [put(0, 0), put(0.6, -0.46), put(1, 0)],
      shaft: [put(0.52, 0.44), put(0.58, 1), put(0.64, 0.44)],
      heat: [put(0.3, -0.34), put(0.42, -0.43)],
      // The same skin a little higher, from the inner edge to the outer one.
      line: [put(0.03, 0.1), put(0.3, 0.44), put(0.53, 0.55), put(0.63, 0.55), put(0.8, 0.48), put(0.97, 0.1)],
      below: [0.03, 0.3, 0.53, 0.63, 0.8, 0.97].map((f) => put(f, -0.08 - 0.46 * Math.min(f / 0.6, (1 - f) / 0.4))),
      t,
    };
  });
  const turn = rows.findIndex(([, t]) => t >= (o.from ?? 0.9));
  for (const face of ['top', 'face', 'under'] as const) {
    b.patch(cuts.slice(0, turn + 1).map((c) => c[face]), face === 'under' ? (o.belly ?? paint) : paint);
    b.patch(cuts.slice(turn).map((c) => c[face]), o.tip ?? paint);
  }
  b.patch(cuts.slice(0, -4).map((c) => c.shaft), o.shaft ?? copper);
  if (o.heat) b.patch(cuts.slice(1, Math.ceil(cuts.length * 0.55)).map((c) => c.heat), o.heat, 0.5);
  const over = (t: number, i: number, face: 'line' | 'below'): Vec3 => {
    const j = Math.max(1, cuts.findIndex((c) => c.t >= t)),
      [a, c] = [cuts[j - 1], cuts[j]],
      f = Math.min(1, (t - a.t) / (c.t - a.t));
    return a[face][i].map((v, k) => v + (c[face][i][k] - v) * f) as Vec3;
  };
  const count = o.barbs ?? 0,
    pitch = 0.74 / Math.max(1, count);
  for (let j = 0; j < count; j++) {
    const t = 0.14 + j * pitch,
      wide = pitch * 0.15;
    for (const face of o.twice ? (['line', 'below'] as const) : (['line'] as const))
      for (const run of [[2, 1, 0], [3, 4, 5]])
        b.patch(
          [0, wide].map((d) => run.map((i, k) => over(Math.min(0.98, t + d + k * pitch * 0.5), i, face))),
          o.barb ?? umber,
        );
  }
}

// The bridge: slanted panes in a dark band under the brow, on both sides. The
// panes stand in rows, one to a deck, and the rows get shorter towards the top.
export function visor(
  b: HullBuilder,
  skin: Skin,
  [s0, s1]: [number, number],
  [u0, u1]: [number, number],
  n: number,
  o: { lift?: number; rows?: number } = {},
) {
  const { lift = 0.6, rows = 2 } = o,
    pitch = (s1 - s0) / n,
    high = (u1 - u0) / rows;
  for (const side of [-1, 1]) {
    panel(b, skin, [s0 - 6, s1 + 8], [u0 - 0.1, u1 + 0.1], side, bark, { lift, fore: slanted(-10), aft: slanted(-4), step: 10, cols: 2 });
    for (let r = 0; r < rows; r++) {
      const [low, top] = [u0 + r * high + high * 0.12, u0 + (r + 1) * high - high * 0.12],
        lean = -7 / rows,
        shift = lean * r;
      for (let i = 0; i < n - r * 2; i++) {
        const [a, c] = [s0 + shift + pitch * (i + 0.12), s0 + shift + pitch * (i + 0.84)];
        b.quad(skin(a, low, side, lift + 0.4), skin(c, low, side, lift + 0.4), skin(c + lean, top, side, lift + 0.4), skin(a + lean, top, side, lift + 0.4), (i * 3 + r) % 7 ? amber : candle, 1.7);
      }
      // A ledge over each row keeps the glare off.
      panel(b, skin, [s0 + shift - 2, s1 + shift - r * 2 * pitch + 2], [top + high * 0.06, top + high * 0.2], side, copper, { lift: lift + 1.1, step: 12, cols: 1 });
    }
  }
}

// ---- Small things at true size. One metre in thousandths is `m`.

// The same scatter every time, from a number and a seed.
const chance = (i: number, seed: number) => {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
// Hatches of four metres, louvres, lockers and pipes, set about on a bare piece
// of hull. They stand in the same places on both sides. Base is the height of
// the plate they are bolted to. Another fleet may bring its own paints: the
// frame, the lid, the slats, a dark one, a deep one, and two for the lamps.
const smithy = [copper, tan, brown, umber, hollow, amber, verdigris];
export function fittings(b: HullBuilder, skin: Skin, [s0, s1]: [number, number], [u0, u1]: [number, number], m: number, n: number, seed = 1, base = 0, paints = smithy) {
  const [frame, lid, slat, dark, deep, lamp, blind] = paints;
  for (let i = 0; i < n; i++) {
    const s = s0 + ((i + 0.15 + 0.7 * chance(i, seed)) * (s1 - s0)) / n,
      u = u0 + (u1 - u0) * chance(i, seed + 7),
      kind = Math.floor(chance(i, seed + 3) * 5);
    const [p, q] = [skin(s, u, 1), skin(s, u + 0.05, 1)],
      // Addresses to the metre, round the hull.
      v = (0.05 * m * U) / (Math.hypot(p[1] - q[1], p[2] - q[2]) || 1);
    const lay = (ds: number, long: number, du: number, wide: number, side: number, paint: number, lift: number, glow = 0) =>
      panel(b, skin, [s + ds * m, s + (ds + long) * m], [u + du * v, u + (du + wide) * v], side, paint, { lift: base + lift * m, rim: bark, step: 99, cols: 1, glow });
    for (const side of [-1, 1]) {
      if (kind === 0) {
        lay(0, 5, 0, 4.4, side, frame, 0.5);
        lay(0.8, 3.4, 0.7, 3, side, lid, 0.8);
      } else if (kind === 1) {
        lay(0, 9, 0, 4, side, deep, 0.3);
        for (let j = 0; j < 4; j++) lay(0.7 + j * 2.1, 1.1, 0.4, 3.2, side, slat, 1);
      } else if (kind === 2) {
        lay(0, 6, 0, 2.6, side, slat, 1.6);
        lay(6.6, 2.4, 0.2, 2.2, side, frame, 1.1);
      } else if (kind === 3) {
        const run = ([[0, -0.4], [1.4, 1], [13, 1], [14.4, -0.4]] as P2[]).map(([ds, lift]): P3 => {
          const [, y, z] = skin(s + ds * m, u, side, base + lift * m);
          return [s + ds * m, y / U, z / U];
        });
        tube(b, run, 0.5 * m, frame, { n: 5 });
      } else {
        lay(0, 3.2, 0, 3.2, side, dark, 0.7);
        lay(1.1, 1, 1.1, 1, side, i % 2 ? lamp : blind, 1, i % 2 ? 1.5 : 0);
      }
    }
  }
}

// ---- The docking place.

// A Bosphuraq ship settles on her clamp as a bird on a branch, feet first. The
// foot is a shoe with a flat sole at height z, and the collar stands in the
// middle of it. Out is -1 under the keel and 1 on the back. Root is how far the
// shoe reaches back into the hull. The size comes from `gauge`, so one eighth
// of it is a metre, and all lengths below are in metres.
export function dock(b: HullBuilder, s: number, z: number, size: number, o: { out?: 1 | -1; root?: number; half?: number; fore?: number; aft?: number } = {}) {
  const { out = -1, root = 13, half = 12.5, fore = 58, aft = 58 } = o,
    m = size / 8;
  const put = (f: number, y: number, up: number): Vec3 => spot([s + f * m, y * m, z + out * up * m]);
  const cut = (f: number): Vec3[] => {
    const t = Math.min(1, Math.max(0, (Math.abs(f) - 20) / ((f < 0 ? fore : aft) - 20))),
      w = half * Math.max(0.05, 1 - t ** 2.2),
      sole = -9 * t ** 2;
    return ([[-0.62, -root], [-1, -4], [-1, -1.4], [-0.9, 0], [0.9, 0], [1, -1.4], [1, -4], [0.62, -root]] as P2[]).map(([v, up]) =>
      put(f, v * w, up === 0 ? sole : up === -root ? Math.min(sole - 4, -root) : up + sole),
    );
  };
  const ends = [0, 0.3, 0.55, 0.8, 1];
  const marks = [...ends.map((t) => -20 - t * (fore - 20)).reverse(), ...ends.map((t) => 20 + t * (aft - 20))];
  b.shell(marks.map(cut), (j, i) => (i === 3 && j !== 4 ? umber : [umber, copper, bronze, bark, bronze, copper, umber, umber][i]));
  const slip = (f0: number, f1: number, y0: number, y1: number, up: number, paint: number, glow = 0) => b.quad(put(f0, y0, up), put(f1, y0, up), put(f1, y1, up), put(f0, y1, up), paint, glow);
  // A round plate under the collar with a ring of guide lights in it.
  const circle = (r: number, up: number, n = 24) => Array.from({ length: n }, (_, i) => put(r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n), up));
  b.shell([circle(half * 0.93, 0), circle(half * 0.93, 0.5), circle(half * 0.88, 0.7), circle(8, 0.7)], (j) => (j === 2 ? brown : tan));
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * Math.PI) / 12,
      p = (r: number, w: number) => put(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), 0.78);
    b.quad(p(9.3, -0.4), p(10.4, -0.45), p(10.4, 0.45), p(9.3, 0.4), i % 6 ? amber : candle, 1.8);
  }
  for (const side of [-1, 1])
    for (const d of [-1, 1]) {
      // Cups for the latches of the clamp, and arrows of light that lead in.
      const at = (f: number, y: number, up: number) => put(d * f, side * y, up);
      const cup = (grow: number, up: number) => [[14.4, 5], [18.6, 5], [18.6, 9], [14.4, 9]].map(([f, y]) => at(16.5 + (f - 16.5) * grow, 7 + (y - 7) * grow, up));
      b.skin([cup(1, 0), cup(1, 1.1), cup(0.72, 1.1), cup(0.72, 0.2)], tan, hollow);
      for (let i = 0; i < 3; i++) {
        const f = 12.4 + i * 2.3;
        b.quad(at(f, 0, 0.12), at(f + 1, 0, 0.12), at(f + 2.6, 2.4, 0.12), at(f + 1.6, 2.4, 0.12), i ? amber : candle, 1.7);
      }
      for (let i = 0; i < 5; i++) slip(d * (1.5 + i * 3.6), d * (3.4 + i * 3.6), side * half * 0.955, side * half * 0.99, -0.6, i % 2 ? sand : bark);
      // Rams that take the weight, along the side of the shoe.
      tube(b, [[s + d * 24 * m, side * half * 0.95 * m, z - out * 3 * m], [s + d * 31 * m, side * half * 0.6 * m, z - out * (root + 2) * m]], 1.1 * m, copper, { n: 6 });
    }
  collar(b, s, 0, z, size, [0, out], tan, amber);
}

// A point defence mount: a ball in a low ring with two thin barrels that look
// out and forward along the direction given.
export function sting(b: HullBuilder, [s, y, z]: P3, r: number, [ny, nz]: P2) {
  const d = Math.hypot(ny, nz) || 1,
    [ly, lz] = [ny / d, nz / d];
  tube(b, [[s, y - ly * r, z - lz * r], [s, y + ly * r * 0.45, z + lz * r * 0.45]], [r * 1.35, r * 1.1], umber, { n: 10 });
  ball(b, s, y + ly * r * 0.7, z + lz * r * 0.7, r * 0.85, brown, { n: 8 });
  for (const v of [-0.34, 0.34]) {
    const [oy, oz] = [y + ly * r * 0.9 - lz * v * r, z + lz * r * 0.9 + ly * v * r];
    tube(b, [[s, oy, oz], [s - r * 2.1, oy + ly * r * 0.9, oz + lz * r * 0.9]], r * 0.17, bark, { n: 5 });
  }
}

// A long railgun: a square-shouldered breech, four rails held by hoops, and a
// lit bore. Returns its muzzle.
export function railgun(b: HullBuilder, s: number, y: number, z: number, r: number, reach: number): Vec3 {
  turned(b, y, z, [[s + r * 3, r * 0.8], [s + r * 2.4, r * 1.7], [s - r * 1.2, r * 1.7], [s - r * 2, r * 1.2]], umber, { n: 12 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      [c, d] = [Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92];
    tube(b, [[s, y + c, z + d], [s - reach * 0.94, y + c * 0.86, z + d * 0.86]], r * 0.26, tan, { n: 4 });
  }
  for (let i = 1; i < 6; i++) {
    const f = s - (reach * i) / 6;
    turned(b, y, z, [[f + r * 0.35, r * 1.18], [f - r * 0.35, r * 1.18]], copper, { n: 8 });
  }
  return barrel(b, s, y, z, r * 0.7, reach, bark, { lit: amber, n: 8 });
}
