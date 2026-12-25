import { Matrix4 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Tone } from '../aurora/mesh';
import { HullBuilder, ease, spot, stops, tube, turned, type P3 } from './parts';

// Curved work for the Jeraptha carriers, the transport and the two
// dropships: bodies with a point for every angle, plates with free edges laid
// over them, and small detail that stands on the surface wherever it is put.

// A body as a point for each station and each angle round it. Angle 0 is the
// crown, a quarter turn is the port side and half a turn is the keel.
export type Form = (s: number, u: number) => P3;
export const crown = 0,
  beam = Math.PI / 2,
  keel = Math.PI;

const power = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** (2 / p);
// A body through knots of [station, half width, top, bottom, waist]. The two
// powers shape the back and the belly: 2 is round, 3 has shoulders, and below
// 1.5 the back meets the belly in a hard edge.
export const body =
  (knots: number[][], back = 2, belly = back): Form =>
  (s, u) => {
    const [, half, top, bottom, waist = (top + bottom) / 2] = ease(knots, s);
    const y = Math.sin(u),
      z = Math.cos(u),
      p = z > 0 ? back : belly;
    return [s, half * power(y, p), waist + power(z, p) * (z > 0 ? top - waist : waist - bottom)];
  };

const minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
// The way out of the surface. It points away from the middle of the section.
function outward(f: Form, s: number, u: number): P3 {
  const n = unit(cross(minus(f(s + 0.5, u), f(s - 0.5, u)), minus(f(s, u + 0.02), f(s, u - 0.02)))),
    [, y, z] = f(s, u),
    mid = (f(s, crown)[2] + f(s, keel)[2]) / 2;
  return n[1] * y + n[2] * (z - mid) < 0 ? [-n[0], -n[1], -n[2]] : n;
}
export function over(f: Form, s: number, u: number, lift = 0): P3 {
  const p = f(s, u);
  if (!lift) return p;
  const n = outward(f, s, u);
  return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

// The whole skin of a body between its first and last station, closed at both
// ends. The tone is asked for each cell by its station and its angle.
export function wrap(
  b: HullBuilder,
  f: Form,
  stations: number[],
  n: number,
  paint: number | ((s: number, u: number) => number),
  o: { glow?: number | ((s: number, u: number) => number); cap?: number; ends?: boolean } = {},
) {
  const angle = (i: number) => ((i + 0.5) * 2 * Math.PI) / n;
  const rings = stations.map((s) => Array.from({ length: n }, (_, i) => spot(f(s, angle(i)))));
  const turn = (u: number) => (u > Math.PI ? u - 2 * Math.PI : u);
  const cell = <T>(v: T | ((s: number, u: number) => T)) =>
    typeof v === 'function' ? (j: number, i: number) => (v as (s: number, u: number) => T)((stations[j] + stations[j + 1]) / 2, turn(angle(i + 0.5))) : v;
  b.shell(rings, cell(paint) as number | Tone, { glow: cell(o.glow) as number | Tone | undefined });
  if (o.ends === false) return;
  const cap = o.cap ?? (typeof paint === 'number' ? paint : paint(stations[0], 0));
  for (const ring of [rings[0], rings.at(-1)!]) b.patch([ring, ring.map((): Vec3 => middle(ring))].map(loop), cap);
}
const middle = (ring: Vec3[]): Vec3 =>
  ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length, m[2] + p[2] / ring.length], [0, 0, 0]);
const loop = <T>(r: T[]) => [...r, r[0]];
export const run = (knots: number[][], step: number, from?: number, to?: number) => stops(knots, step, from, to);

// A plate with free edges, laid over a body. `where` gives the station and the
// angle for each share of the way along it and across it, so an end may be
// round or raked. It stands off the body by `lift` and its rim falls back by
// `thick`. Leave the rim unpainted to have it in the plate's own colour.
type Cover = {
  lift?: number | ((t: number, v: number) => number);
  thick?: number;
  rim?: number;
  glow?: number;
  n?: number;
  m?: number;
  tone?: (t: number, v: number) => number;
  // Close the back too, for a plate that is seen from below.
  back?: number;
};
export function lay(
  b: HullBuilder,
  f: Form,
  where: (t: number, v: number) => [s: number, u: number],
  paint: number,
  o: Cover = {},
) {
  const { lift = 2, thick = 2, n = 10, m = 8 } = o;
  const height = typeof lift === 'number' ? () => lift : lift;
  const rows = steps(n).map((t) =>
    steps(m).map((v) => {
      const [s, u] = where(t, v),
        h = height(t, v);
      return { top: spot(over(f, s, u, h)), foot: spot(over(f, s, u, h - thick)) };
    }),
  );
  const top = rows.map((r) => r.map((p) => p.top)),
    foot = rows.map((r) => r.map((p) => p.foot));
  b.shell(top, o.tone ? (j, i) => o.tone!((j + 0.5) / n, (i + 0.5) / m) : paint, { open: true, glow: o.glow });
  if (o.back !== undefined) b.patch(foot, o.back);
  const rim = o.rim ?? paint;
  for (const j of [0, n]) b.patch([top[j], foot[j]], rim);
  for (const i of [0, m]) b.patch([top.map((r) => r[i]), foot.map((r) => r[i])], rim);
}
// The commonest plate: between two stations and two angles, with the corners
// rounded off by `round` thousandths.
export const patchOf =
  (s0: number, s1: number, u0: number, u1: number, round = 0) =>
  (t: number, v: number): [number, number] => {
    const e = Math.abs(2 * v - 1) ** 3 * round;
    return [lerp(s0 + e, s1 - e, t), lerp(u0, u1, v)];
  };

// A block standing on the surface, drawn in a little towards its top.
export function block(
  b: HullBuilder,
  f: Form,
  s: number,
  u: number,
  [length, width, height]: P3,
  paint: number,
  o: { glow?: number; taper?: number; sink?: number; top?: number } = {},
) {
  const c = f(s, u),
    out = outward(f, s, u),
    fore = unit(minus(f(s + 0.5, u), f(s - 0.5, u))),
    side = cross(out, fore),
    taper = o.taper ?? 0.82,
    sink = o.sink ?? 0.8;
  const corner = (a: number, d: number, h: number, k: number): Vec3 =>
    spot([0, 1, 2].map((i) => c[i] + (fore[i] * a * length * k + side[i] * d * width * k) / 2 + out[i] * h) as P3);
  const square = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const low = square.map(([a, d]) => corner(a, d, -sink, 1)),
    high = square.map(([a, d]) => corner(a, d, height, taper));
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    b.quad(low[i], low[k], high[k], high[i], paint, o.glow);
  }
  b.quad(high[0], high[1], high[2], high[3], o.top ?? paint, o.glow);
}

// Small lit panes in a row along the hull. Every so many are dark.
export function panes(
  b: HullBuilder,
  f: Form,
  s0: number,
  s1: number,
  u: number | ((s: number) => number),
  n: number,
  size: [length: number, height: number],
  tint: number,
  o: { skip?: number; glow?: number; lift?: number; frame?: number } = {},
) {
  for (let i = 0; i < n; i++) {
    if (o.skip && i % o.skip === o.skip - 2) continue;
    const s = lerp(s0, s1, n === 1 ? 0.5 : i / (n - 1)),
      a = typeof u === 'number' ? u : u(s);
    if (o.frame !== undefined) block(b, f, s, a, [size[0] * 1.5, size[1] * 1.7, (o.lift ?? 0.4) * 0.7], o.frame);
    block(b, f, s, a, [size[0], size[1], o.lift ?? 0.4], tint, { glow: o.glow ?? 1.7, taper: 1, sink: 0 });
  }
}

// Rows of windows on a ship of thousands of metres: single lit panes, two
// triangles each, a hair above the surface. About one in four is dark.
export function glints(
  b: HullBuilder,
  f: Form,
  [s0, s1]: [number, number],
  u: number,
  n: number,
  [length, height]: [number, number],
  tint: number,
  o: { lift?: number; glow?: number; seed?: number; dark?: number } = {},
) {
  const roll = dice(o.seed ?? 1),
    lift = o.lift ?? 0.3;
  for (let i = 0; i < n; i++) {
    if (roll() < (o.dark ?? 0.25)) continue;
    const s = lerp(s0, s1, (i + 0.5) / n),
      c = over(f, s, u, lift),
      out = outward(f, s, u),
      up = unit(cross(out, [1, 0, 0]));
    const at4 = ([a, d]: number[]): Vec3 => spot([c[0] + (a * length) / 2, c[1] + (up[1] * d * height) / 2, c[2] + (up[2] * d * height) / 2]);
    const [p, q, r, t] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(at4);
    b.quad(p, q, r, t, tint, o.glow ?? 1.7);
  }
}

// A low ball for a joint, a lamp or a rivet, where parts.ts would spend five
// times the triangles.
export const knob = (b: HullBuilder, [s, y, z]: P3, r: number, paint: number, glow = 0, n = 7) =>
  turned(b, y, z, [[s - r, r * 0.35], [s - r * 0.55, r * 0.86], [s + r * 0.2, r], [s + r * 0.8, r * 0.62], [s + r, r * 0.2]], paint, { n, glow });

// Random numbers that are the same on every load.
export function dice(seed: number) {
  let v = seed * 7919 + 13;
  return () => {
    v = (v * 16807) % 2147483647;
    return v / 2147483647;
  };
}
// Machinery: a crowd of blocks and short pipes between two stations and two
// angles. For the bays under the plates, never for the plates themselves.
export function works(
  b: HullBuilder,
  f: Form,
  [s0, s1]: [number, number],
  [u0, u1]: [number, number],
  n: number,
  size: number,
  paints: number[],
  seed = 1,
) {
  const roll = dice(seed);
  for (let i = 0; i < n; i++) {
    const s = lerp(s0, s1, roll()),
      u = lerp(u0, u1, roll()),
      paint = paints[Math.floor(roll() * paints.length)];
    if (i % 4 === 3) {
      const reach = Math.min((s1 - s0) * 0.4, size * (3 + 4 * roll()));
      const from = Math.max(s0, s - reach / 2),
        to = Math.min(s1, from + reach);
      tube(b, [over(f, from, u, 0), over(f, (from + to) / 2, u, size * 0.16), over(f, to, u, 0)], size * 0.17, paint, { n: 5 });
    } else
      block(b, f, s, u, [size * (0.7 + 1.6 * roll()), size * (0.5 + roll()), size * (0.3 + 0.7 * roll())], paint, {
        taper: 0.72 + 0.2 * roll(),
      });
  }
}

// A dish of light set in the underside of something: a lift engine that blows
// down. The rim is a ring about the vertical.
export function downblast(b: HullBuilder, s: number, y: number, z: number, r: number, frame: number, glow: number, core: number, n = 14) {
  const disc = (radius: number, lift: number): P3[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return [s + radius * Math.cos(a), y + radius * Math.sin(a), z + lift];
    });
  const spread = (rings: P3[][], paint: number, light = 0) => b.patch(rings.map((r) => r.map(spot)), paint, light);
  spread([disc(r * 0.86, r * 0.5), disc(r, r * 0.1), disc(r * 0.97, -r * 0.16), disc(r * 0.8, -r * 0.16), disc(r * 0.7, r * 0.2)], frame);
  spread([disc(r * 0.76, r * 0.12), disc(0.01, r * 0.12)], glow, 1.5);
  spread([disc(r * 0.4, r * 0.06), disc(0.01, r * 0.06)], core, 2.3);
}

// Lay a part down where three axes say: along the chord, along the span and up,
// each a direction in ship axes (forward, port, up).
export function hung(b: HullBuilder, part: (b: HullBuilder) => void, root: P3, axes: [fore: Vec3, side: Vec3, up: Vec3], mirror = true) {
  const one = new HullBuilder();
  part(one);
  const [f, l, k] = axes,
    o = spot(root);
  const m = new Matrix4().set(f[0], l[0], k[0], o[0], f[1], l[1], k[1], o[1], f[2], l[2], k[2], o[2], 0, 0, 0, 1);
  b.graft(one, m);
  if (mirror) b.graft(one, new Matrix4().makeScale(1, -1, 1).multiply(m));
}
