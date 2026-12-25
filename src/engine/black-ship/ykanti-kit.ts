import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import type { Tone } from '../aurora/mesh';
import type { Span } from '../fitting/shapes';
import { ease, stops } from '../hull-kit';
import { lid, type Body, type Yard } from '../new-species/craft-kit';

// The workshop of the Ykanti: porcelain bodies glazed white over a dark keel,
// feathers of blue laid on them with a rim of gold, and round violet pods.
// Everything is in metres and a station is counted from the bow, as in
// craft-kit.ts, so one shape serves a fighter of 22 m and a ship of 7,000.
// Six is their number: ribs, petals and feathers come in threes and sixes.

/** docs/black-ship/art-direction.md, section 5. The last six are ours. */
export const paint = {
  white: 0xe9edf2,
  blue: 0x2c6fd1,
  gold: 0xd3a84a,
  red: 0xc4483a,
  keel: 0x4a3a33,
  violet: 0x8b6cff,
  /** White in the shade, blue in the shade, and bare metal under the keel. */
  dove: 0xc3ccd8,
  deep: 0x1f4f9c,
  metal: 0x77757a,
  recess: 0x16131d,
  core: 0xf1ecff,
  lamp: 0xffeccb,
};

/** The same stretch of turns on the starboard side of a body on the middle line. */
export const other = ([a, b]: Span): Span => [0.5 - b, 0.5 - a];
const both = <T>(list: T | ((u: number) => T)) =>
  typeof list === 'function' ? (list as (u: number) => T) : () => list;

/** The turn on the port side of a body where its skin has a given height. */
function level(form: Body, s: number, z: number) {
  const [, , crown, keel, waist, square] = ease(form.cuts, s),
    share = z > waist ? (z - waist) / (crown - waist) : (z - waist) / (waist - keel);
  const up = Math.min(1, Math.abs(share)) ** (square / 2);
  return (Math.sign(share) * Math.asin(up)) / (Math.PI * 2);
}

// ── Skins ───────────────────────────────────────────────────────────────

/** Where the glaze changes round a body, each from a turn to the next: white
 * above, a thin line of gold at the widest place, and the dark keel below. */
const glaze: [turn: number, tint: number][] = [
  [0, paint.white],
  [0.5, paint.gold],
  [0.507, paint.keel],
  [0.993, paint.gold],
];
/** The skin of a body in one piece. The paint changes on an edge of its own, so every line is sharp. */
export function glazed(
  { m }: Yard,
  form: Body,
  o: { n?: number; step?: number; from?: number; to?: number; coats?: typeof glaze; tip?: [until: number, tint: number]; ends?: boolean } = {}, // prettier-ignore
) {
  const { n = 40, coats = glaze, from = form.cuts[0][0], to = form.cuts.at(-1)![0] } = o,
    long = to - from;
  const marks = stops(form.cuts, o.step ?? long / 40, from, to);
  if (o.tip) marks.push(o.tip[0]);
  marks.sort((a, b) => a - b);
  const turns = [...Array.from({ length: n }, (_, i) => i / n), ...coats.map(([t]) => t)]
    .sort((a, b) => a - b)
    .filter((t, i, all) => !i || t - all[i - 1] > 1e-6);
  const rings = marks.map((s) => turns.map((t) => form.point(s, t)));
  if (o.ends)
    for (const end of [0, rings.length - 1]) {
      const middle = rings[end][0].map((_, k) => rings[end].reduce((sum, p) => sum + p[k] / turns.length, 0)) as Vec3;
      const cap = turns.map(() => middle);
      if (end) rings.push(cap);
      else rings.unshift(cap);
    }
  const shift = o.ends ? 1 : 0;
  m.shell(rings, (j, i) => {
    if (o.tip && (marks[Math.max(0, j - shift)] ?? to) < o.tip[0] - 1e-6) return o.tip[1];
    return coats.findLast(([t]) => t <= turns[i] + 1e-6)![1];
  });
}

/** A feather laid on a body between two stations, a hair proud of it. Its
 * turns may change on the way aft, so it can end in a point. The rim is gold. */
export function feather(
  y: Yard,
  form: Body,
  [from, to]: Span,
  turns: Span | ((share: number) => Span),
  o: { tint?: number; line?: number; width?: number; high?: number; rows?: number; across?: number; glow?: number } = {}, // prettier-ignore
) {
  const { tint = paint.blue, line = paint.gold, rows = 8, across = 5, glow = 0 } = o,
    high = o.high ?? y.metres * 0.0007,
    width = o.width ?? y.metres * 0.0022,
    span = both(turns);
  // The rim is as wide at the ends as at the sides, whatever the shape.
  const g = Math.min(0.4, width / (to - from));
  const us = [0, 0, g, ...Array.from({ length: rows - 1 }, (_, i) => g + ((1 - 2 * g) * (i + 1)) / rows), 1 - g, 1, 1];
  const grid = us.map((u, j) => {
    const [t0, t1] = span(u),
      s = from + (to - from) * u,
      [a, c] = [form.point(s, t0), form.point(s, (t0 + t1) / 2)],
      wide = 2 * Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1e-6,
      e = Math.min(0.45, width / wide);
    const vs = [0, 0, e, ...Array.from({ length: across - 1 }, (_, i) => e + ((1 - 2 * e) * (i + 1)) / across), 1 - e, 1, 1]; // prettier-ignore
    return vs.map((v, i) => {
      const foot = !j || !i || j === us.length - 1 || i === vs.length - 1;
      return form.spot(s, t0 + (t1 - t0) * v, foot ? -3 * high : high).o.map((p) => p / y.k) as Vec3;
    });
  });
  const inner = (j: number, i: number) => j > 1 && j < us.length - 3 && i > 1 && i < grid[0].length - 3;
  y.m.shell(grid, (j, i) => (inner(j, i) ? tint : line), { open: true, glow: glow ? (j, i) => (inner(j, i) ? glow : 0) : 0 }); // prettier-ignore
}
/** A thin line of gold along a body. */
export function line(
  y: Yard,
  form: Body,
  span: Span,
  turn: number | ((share: number) => number),
  width: number,
  o: { tint?: number; rows?: number } = {},
) {
  // prettier-ignore
  const { tint = paint.gold, rows = 16 } = o,
    high = y.metres * 0.0008;
  const grid = Array.from({ length: rows + 1 }, (_, j) => {
    const u = j / rows,
      p = form.spot(span[0] + (span[1] - span[0]) * u, typeof turn === 'number' ? turn : turn(u));
    return [
      [-0.62, -2 * high],
      [-0.4, high],
      [0.4, high],
      [0.62, -2 * high],
    ].map(([a, up]) => p.o.map((v, i) => v / y.k + p.l[i] * a * width + p.u[i] * up) as Vec3);
  });
  y.m.shell(grid, tint, { open: true });
}

// ── Feather fins ────────────────────────────────────────────────────────

const chord = [0, 0.045, 0.18, 0.41, 0.45, 0.7, 0.9, 1];
/** The cell of the chord that is the quill. */
const QUILL = 3;
// Half the thickness of a feather along its chord, 1 at the thickest.
const lens = (c: number) => (c ** 0.6 * (1 - c)) / 0.347;
/** One rib of a feather that stands free: how far out it is, its leading and
 * its trailing point as [station, y, z], and its thickness. */
type Rib = [out: number, lead: Vec3, trail: Vec3, thick: number];
type Plume = { step?: number; under?: number; tip?: [from: number, tint: number]; vane?: number; face?: number };
/** A feather that stands free, through its ribs: white before the quill and
 * blue behind it, with a gold edge. Wings, tails and crests are made of them. */
export function plume({ m, x }: Yard, ribs: Rib[], up: Vec3, o: Plume = {}) {
  const knots = ribs.map(([out, lead, trail, thick]) => [out, ...lead, ...trail, thick]),
    reach = knots.at(-1)![0],
    { under, tip, vane = paint.blue, face = paint.white } = o,
    marks = stops(knots, o.step ?? reach / 6);
  if (tip) marks.push(tip[0] - reach * 0.012, tip[0]);
  marks.sort((a, b) => a - b);
  const last = chord.length - 1;
  const rings = marks.map((out) => {
    const [, s0, y0, z0, s1, y1, z1, thick] = ease(knots, out);
    const spot = (c: number, side: number): Vec3 => {
      const t = (side * lens(c) * thick) / 2;
      return [x(s0 + (s1 - s0) * c) + up[0] * t, y0 + (y1 - y0) * c + up[1] * t, z0 + (z1 - z0) * c + up[2] * t];
    };
    return [...chord.map((c) => spot(c, 1)), ...chord.slice(1, -1).reverse().map((c) => spot(c, -1))]; // prettier-ignore
  });
  const size = rings[0].length;
  m.shell(rings, (j, i) => {
    const top = i < last,
      cell = top ? i : size - 1 - i;
    if (tip && marks[j] >= tip[0] - 1e-6) return tip[1];
    if (!cell || cell === QUILL || (tip && marks[j] >= tip[0] - reach * 0.013)) return paint.gold;
    if (!top && under !== undefined) return under;
    return cell < QUILL ? face : vane;
  });
  // The ends are closed, because a root may show in a gap.
  for (const ring of [rings[0], rings.at(-1)!]) lid(m, ring, paint.gold);
}
/** A long feather from its root to its tip, both as [station, y, z]. It is widest
 * past the middle. `up` is the way its flat side looks, and `bow` bends it. */
export function pinion(
  y: Yard,
  root: Vec3,
  tip: Vec3,
  wide: number,
  up: Vec3,
  o: Plume & { thick?: number; bow?: Vec3 } = {},
) {
  // prettier-ignore
  const { thick = wide * 0.16, bow = [0, 0, 0] } = o,
    along = tip.map((v, i) => v - root[i]),
    // Stations count aft, so the way ahead is turned round for the product.
    d = [-along[0], along[1], along[2]],
    c = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]],
    long = Math.hypot(...c) || 1,
    across = [-c[0] / long, c[1] / long, c[2] / long];
  const shape = [[0, 0.5, 1], [0.2, 0.74, 0.95], [0.45, 0.94, 0.8], [0.68, 1, 0.6], [0.86, 0.74, 0.4], [0.96, 0.36, 0.2], [1, 0.03, 0.05]]; // prettier-ignore
  const reach = Math.hypot(...along);
  const ribs = shape.map(([t, w, h]): Rib => {
    const at = (e: number) => root.map((v, i) => v + along[i] * t + bow[i] * 4 * t * (1 - t) + across[i] * e * w * wide) as Vec3; // prettier-ignore
    return [t * reach, at(0.42), at(-0.58), thick * h];
  });
  plume(y, ribs, up, { ...o, tip: o.tip && [o.tip[0] * reach, o.tip[1]] });
}

// ── Round things ────────────────────────────────────────────────────────

/** A turned shape along the keel with six ribs on it: rings of [station,
 * radius], and one paint and one glow for each stretch between them. */
function turned(
  { m, x }: Yard,
  [s, v, z]: Vec3,
  rings: number[][],
  tints: number[],
  o: { glow?: number[]; ribs?: number; from?: number; to?: number; n?: number; rib?: number } = {},
) {
  const { ribs = 6, n = 24, glow = [], from = 0, to = tints.length, rib = 0.016 } = o;
  const turns = Array.from({ length: n }, (_, i) => i / n).filter((t) => !ribs || Math.abs(((t * ribs + 0.5) % 1) - 0.5) / ribs > rib * 1.2); // prettier-ignore
  for (let i = 0; i < ribs; i++) turns.push(i / ribs - rib / 2 + (i ? 0 : 1), i / ribs + rib / 2);
  turns.sort((a, b) => a - b);
  const isRib = (i: number, j: number) => {
    const t = (turns[i] + rib / 2) * ribs;
    return ribs > 0 && j >= from && j < to && Math.abs(t - Math.round(t)) < 1e-3;
  };
  m.shell(
    rings.map(([a, r]) => turns.map((t): Vec3 => [x(s + a), v + r * Math.cos(t * Math.PI * 2), z + r * Math.sin(t * Math.PI * 2)])), // prettier-ignore
    ((j, i) => (isRib(i, j) ? paint.gold : tints[j])) as Tone,
    { glow: (j, i) => (isRib(i, j) ? 0 : (glow[j] ?? 0)) },
  );
}

/** A round violet pod that lies along the keel. Two white cups hold it, and six ribs of gold.
 * With another glass and no glow it is an egg for cargo. */
export function pod(
  y: Yard,
  at: Vec3,
  r: number,
  o: { long?: number; n?: number; glow?: number; glass?: number } = {},
) {
  // prettier-ignore
  const { long = 1.25, n = 24, glass = paint.violet, glow = 0.32 } = o;
  const angles = [0, 0.06, 0.13, 0.2, 0.26, 0.29, 0.31, 0.38, 0.46, 0.49, 0.51, 0.54, 0.62, 0.69, 0.71, 0.77, 0.85, 0.93, 1]; // prettier-ignore
  const rings = angles.map((a) => {
    // The glass bulges a little out of its cups.
    const out = a > 0.3 && a < 0.7 ? 1 : 0.985;
    return [-Math.cos(a * Math.PI) * r * long, Math.max(1e-6, Math.sin(a * Math.PI) * r * out)];
  });
  const zone = <T>(cup: T, ring: T, glass: T, belt: T) =>
    angles.slice(1).map((a) => (a < 0.27 || a > 0.72 ? cup : a < 0.32 && a > 0.3 ? ring : a > 0.7 ? ring : a > 0.5 && a < 0.52 ? belt : a < 0.3 ? cup : glass)); // prettier-ignore
  turned(y, at, rings, zone<number>(paint.white, paint.gold, glass, glow ? paint.core : paint.white), {
    glow: zone(0, 0, glow, glow && 1.1),
    from: 5,
    to: 13,
    n,
  });
}

/** A round engine with its lip at a station: a white cowl with six ribs, a gold lip and a bed of light. */
export function jet(
  y: Yard,
  [s, v, z]: Vec3,
  r: number,
  long: number,
  o: { fire?: number; n?: number; cowl?: number } = {},
) {
  const { fire = paint.violet, n = 24, cowl = paint.white } = o;
  turned(
    y,
    [s, v, z],
    [[-long, r * 0.86], [-long * 0.6, r * 1.02], [-long * 0.18, r * 1.03], [-long * 0.12, r * 1.02], [0, r * 0.98], [0, r * 0.88]], // prettier-ignore
    [cowl, cowl, paint.gold, paint.metal, paint.gold],
    { to: 2, n },
  );
  const bed = (rows: number[][], tint: number, glow = 0) =>
    y.m.lathe(y.x(s), v, z, rows.map(([a, d]) => [a * r, d * long]), tint, glow, 'x', n); // prettier-ignore
  bed([[0.88, 0], [0.8, 0.22], [0.7, 0.42]], paint.recess); // prettier-ignore
  bed([[0.7, 0.42], [0.5, 0.45]], fire, 0.8); // prettier-ignore
  bed([[0.5, 0.45], [0.27, 0.47]], fire, 1.6); // prettier-ignore
  bed([[0.27, 0.47], [0, 0.48]], paint.core, 2.3); // prettier-ignore
}

// ── Small things that show the size ─────────────────────────────────────

/** Rows of lit windows on both sides of a body, one row at each height. The
 * decks are 2 m, so the rows of a small ship are closer than on any human one.
 * On a great ship a lamp stands for a whole hall, and the caller says how long. */
export function decks(
  y: Yard,
  form: Body,
  [from, to]: Span,
  heights: number[],
  o: { pitch: number; size: [long: number, high: number]; seed: string; dark?: number; sides?: number[]; tint?: number }, // prettier-ignore
) {
  const roll = random(o.seed),
    lift = Math.max(0.006 / y.k, y.metres * 0.00022),
    [l, h] = o.size.map((v) => v / 2);
  const n = Math.max(1, Math.floor((to - from) / o.pitch));
  for (const side of o.sides ?? [1, -1])
    for (const z of heights)
      for (let i = 0; i < n; i++) {
        if (roll() < (o.dark ?? 0.18)) continue;
        const s = from + ((i + 0.5) * (to - from)) / n,
          turn = level(form, s, z),
          p = form.spot(s, side > 0 ? turn : 0.5 - turn, lift);
        const corner = (a: number, b: number) => p.o.map((v, k) => v / y.k + p.f[k] * a * l + p.l[k] * b * h) as Vec3;
        y.m.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), o.tint ?? paint.lamp, 1.3);
      }
}

/** A low round bed of metal with a gold rim that a gun or a box stands on. Its top is flat. */
export function bed({ m, k }: Yard, { o, f, l, u }: ReturnType<Body['spot']>, r: number, high: number, n = 14) {
  const ring = (reach: number, up: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * Math.PI * 2) / n,
        [c, d] = [reach * Math.cos(a), reach * Math.sin(a)];
      return o.map((v, q) => v / k + f[q] * c + l[q] * d + u[q] * up) as Vec3;
    });
  m.shell([ring(r * 1.3, -high * 3), ring(r * 1.12, high * 0.9), ring(r * 1.05, high)], (j) => (j ? paint.gold : paint.white)); // prettier-ignore
  m.shell([ring(r * 1.05, high), ring(1e-6, high)], paint.metal);
}
