import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { ball, block, rod, tube, type Span } from '../fitting/shapes';
import { face, fillet, mirror, plate, sides, sweep, type P2 } from '../hull-kit';
import {
  lid,
  moved,
  panel,
  thousandths,
  upon,
  type Body,
  type Cut,
  type upright,
  type Yard,
} from '../new-species/craft-kit';

// What the plain craft of the Principality are made of: round engines, legs
// that have stood on every kind of ground, magnet feet, containers and lamps.
// They are cheap, old and looked after. Everything is in metres, and a
// station is counted from the bow, as in craft-kit.ts.

/** docs/black-ship/art-direction.md, section 7. The last seven are ours. */
export const paint = {
  yellow: 0xd8a52a,
  guard: 0x6d1f1f,
  work: 0x7c7f80,
  steel: 0x34383c,
  lamp: 0xffd9a0,
  field: 0x7fc4ff,
  drive: 0x58b7ff,
  core: 0xeaf6ff,
  recess: 0x14171a,
  glass: 0x1a2a34,
  mark: 0xe4ddcb,
  rust: 0x7a4a2c,
  soot: 0x2a2521,
  burnt: 0x4c3c33,
  signal: 0xff3a2c,
};
/** The launches that black ships carry wear three darknesses, and violet fire. Section 1 of the art direction. */
export const dark = {
  void: 0x07080b,
  slate: 0x14171d,
  rim: 0x232832,
  /** For the options of `bell`: a dark nozzle with a violet bed. */
  fire: { drive: 0x7a5cff, core: 0xd9d0ff, shell: 0x07080b, lip: 0x232832, burnt: 0x14171d },
  ember: 0xff8a3c,
};
export type Place = ReturnType<typeof upright>;
/** A point of a surface by how far along and how far up it is. Writing and stripes are laid through one. */
export type Sheet = (along: number, up: number) => Vec3;

/** A flat sheet on a place. On a wall from `upon` it reads from left to right. */
export const flat =
  ({ k }: Yard, p: Place, lift = 0.012): Sheet =>
  (a, b) =>
    p.o.map((v, i) => v / k + p.f[i] * a + p.l[i] * b + p.u[i] * lift) as Vec3;
/** From a station to a later one, as a stretch along x. */
export const run = (y: Yard, from: number, to: number): Span => [y.x(to), y.x(from)];
/** A stretch across, on one side of the ship. */
export const wide = (side: number, from: number, to: number): Span => (side > 0 ? [from, to] : [-to, -from]);

// ── Bodies ──────────────────────────────────────────────────────────────

/** A round shape along the keel through stations of [station, radius], from the
 * bow aft, with one paint and one glow for each stretch between them. */
export function round(
  y: Yard,
  [v, z]: [y: number, z: number],
  stations: number[][],
  tints: number | number[],
  o: { n?: number; glow?: number[]; cap?: number } = {},
) {
  const back = <T>(list: T | T[]) => (Array.isArray(list) ? [...list].reverse() : list);
  tube({ ...y.pen, steps: o.n ?? 28 }, stations.map(([s, r]) => [y.x(s), r]).reverse(), back(tints), {
    y: v,
    z,
    cap: o.cap,
    glow: o.glow && [...o.glow].reverse(),
  });
}

/** A round section of a body, for `body` in craft-kit.ts. */
export const disc = (s: number, r: number, z = 0): Cut => [s, r, z + r, z - r, z, 2, 0];

/** A raised plate that lies on a body between two stations. Its turns may
 * narrow on the way aft, so that it ends in a point. The rim has its own paint. */
export function shingle(
  { b }: Yard,
  form: Body,
  [s0, s1]: Span,
  turns: Span | ((share: number) => Span),
  high: number,
  tint: number,
  edge = tint,
  o: { rows?: number; glow?: number } = {},
) {
  const span = typeof turns === 'function' ? turns : () => turns,
    rows = o.rows ?? 4,
    widest = Math.max(...[0, 0.5, 1].map((u) => Math.abs(span(u)[1] - span(u)[0]))),
    across = Math.max(2, Math.ceil(widest / 0.03));
  const grid = (lift: number) =>
    Array.from({ length: rows + 1 }, (_, j) => {
      const u = j / rows,
        [t0, t1] = span(u);
      return Array.from(
        { length: across + 1 },
        (_, i) => form.spot(s0 + (s1 - s0) * u, t0 + ((t1 - t0) * i) / across, lift).o,
      );
    });
  const [top, foot] = [grid(high), grid(-high * 0.6)];
  b.patch(top, tint, o.glow);
  for (const j of [0, rows]) b.patch([top[j], foot[j]], edge);
  for (const i of [0, across]) b.patch([top.map((row) => row[i]), foot.map((row) => row[i])], edge);
}

/** A limb with sharp edges along a path: at each point so wide along `across`
 * and so high square to it. Legs, claws and folded arms are drawn with it. */
export function limb({ m }: Yard, path: [at: Vec3, w: number, h: number][], across: Vec3, tint: number, cap = tint) {
  const rings = path.map(([p, w, h], i) => {
    const [a, c] = [path[Math.max(0, i - 1)][0], path[Math.min(path.length - 1, i + 1)][0]],
      d = c.map((v, k) => v - a[k]);
    const up = [
      d[1] * across[2] - d[2] * across[1],
      d[2] * across[0] - d[0] * across[2],
      d[0] * across[1] - d[1] * across[0],
    ];
    const long = Math.hypot(...up) || 1;
    return [[1, 0], [0.55, 1], [-0.55, 1], [-1, 0], [-0.55, -1], [0.55, -1]].map(([e, f]) => p.map((v, k) => v + (across[k] * e * w) / 2 + (up[k] * f * h) / long / 2) as Vec3); // prettier-ignore
  });
  m.loft(rings, tint, cap);
}

/** A band round something round, so wide along the keel. */
export function band(
  y: Yard,
  s: number,
  v: number,
  z: number,
  r: number,
  high: number,
  long: number,
  tint: number,
  n = 24,
) {
  // prettier-ignore
  const [a, c] = [s - long / 2, s + long / 2];
  const rows = [[a, r - high], [a, r + high], [c, r + high], [c, r - high]]; // prettier-ignore
  tube({ ...y.pen, steps: n }, rows.map(([at, reach]) => [y.x(at), reach]).reverse(), tint, { y: v, z, ends: 'none' });
}

/** How a boxed body is cut, as shares of its half beam and of its height. */
export type Box = { deck: number; keel: number; belt: number; chine: number; round: number };
/** The section of a boxed body, for `plate` in hull-kit.ts. */
export const boxed =
  (y: Yard, { deck, keel, belt, chine, round: r }: Box) =>
  ([, half, top, bottom]: number[]): P2[] =>
    fillet(
      mirror([
        [half * keel, bottom],
        [half, bottom + (top - bottom) * chine],
        [half, top - (top - bottom) * belt],
        [half * deck, top],
      ]),
      thousandths(y, r),
      3,
    );
/** The knots of a boxed body in thousandths, from [station, half beam, top, bottom] in metres. */
export const knotsOf = (y: Yard, rows: number[][]) => rows.map((row) => row.map((v) => thousandths(y, v)));
/** A boxed body: flat walls, flat deck, every edge rounded a little. */
export function hull(y: Yard, rows: number[][], shape: Box, tint: number, cap = tint) {
  sweep(y.b, knotsOf(y, rows), boxed(y, shape), tint, { step: thousandths(y, 1.5), cap });
}

const faces = { flank: 0, wall: 1, shoulder: 2, deck: 3, belly: 7 };
/** A thin plate of another paint on one face of a boxed body, on both sides of the ship. */
export function plated(
  y: Yard,
  rows: number[][],
  shape: Box,
  [from, to]: Span,
  where: keyof typeof faces,
  tint: number,
  lift = 0.04,
) {
  const [s0, s1] = [from, to].map((v) => thousandths(y, v));
  for (const starboard of where === 'deck' || where === 'belly' ? [false] : [false, true])
    plate(y.b, knotsOf(y, rows), boxed(y, shape), s0, s1, face(faces[where], 3, starboard), tint, {
      lift: lift * y.k,
      step: thousandths(y, 1.4),
    });
}

/** A windscreen on a sloped front: a dark frame and panes side by side. The
 * slope runs from its foot to its head, each a [station, height]. */
export function windscreen(y: Yard, [s0, z0]: Span, [s1, z1]: Span, width: number, panes: number, glow = 0.35) {
  const long = Math.hypot(s1 - s0, z1 - z0),
    p = upon(y, (s0 + s1) / 2, 0, (z0 + z1) / 2, [(z1 - z0) / long, 0, (s1 - s0) / long]);
  panel(y, p, width, long, [-0.2, 0.06], paint.steel, { round: 0.18, bevel: 0.03 });
  const pitch = (width - 0.12) / panes;
  for (let i = 0; i < panes; i++) {
    const pane = moved(y, p, (i - (panes - 1) / 2) * pitch, 0, 0.06);
    panel(y, pane, pitch - 0.12, long - 0.24, [-0.02, 0.02], paint.glass, { round: 0.1 });
    // The lamps of the panel in front of the pilots light the foot of the glass.
    panel(y, moved(y, pane, 0, 0.3 - long / 2, 0.02), pitch - 0.3, 0.14, [-0.01, 0.012], paint.lamp, { glow });
  }
  return p;
}

// ── Engines ─────────────────────────────────────────────────────────────

type Fire = {
  drive?: number;
  core?: number;
  shell?: number;
  lip?: number;
  burnt?: number;
  /** A cold nozzle has a dark throat. */ lit?: boolean;
};
/** A round nozzle with its lip at a station. It fires aft, or ahead if it is a brake. */
export function bell(
  y: Yard,
  s: number,
  v: number,
  z: number,
  r: number,
  long: number,
  { drive = paint.drive, core = paint.core, shell = paint.steel, lip = paint.work, burnt = paint.burnt, lit = true, ahead = false, n = 24 }: Fire & { ahead?: boolean; n?: number } = {}, // prettier-ignore
) {
  const way = ahead ? -1 : 1;
  const turn = (profile: number[][], tint: number, glow = 0) =>
    y.m.lathe(y.x(s), v, z, profile.map(([a, d]) => [a * r, way * d * long]), tint, glow, 'x', n); // prettier-ignore
  turn([[0.7, 1], [0.76, 0.72], [0.9, 0.3]], shell); // prettier-ignore
  // Heat has turned the last third brown.
  turn([[0.9, 0.3], [0.97, 0.12], [1, 0.06], [1, 0]], burnt); // prettier-ignore
  turn([[1, 0], [0.9, 0]], lip); // prettier-ignore
  turn([[0.9, 0], [0.8, 0.3], [0.62, 0.62]], paint.recess); // prettier-ignore
  if (!lit) return turn([[0.62, 0.62], [0, 0.66]], paint.soot); // prettier-ignore
  turn([[0.62, 0.62], [0.42, 0.65]], drive, 0.9); // prettier-ignore
  turn([[0.42, 0.65], [0.22, 0.67]], drive, 1.7); // prettier-ignore
  turn([[0.22, 0.67], [0, 0.68]], core, 2.4); // prettier-ignore
}

/** A whole engine: a round cap, a painted cowl between two clamps, a bare hot
 * end and its nozzle. It fills the stretch from one station to another. */
export function engine(
  y: Yard,
  [s0, s1]: Span,
  v: number,
  z: number,
  r: number,
  tint: number,
  o: Fire & { band?: number; n?: number; nose?: number } = {},
) {
  const { band: clasp = paint.steel, n = 26, nose = paint.steel } = o,
    long = s1 - s0,
    at = (share: number) => s0 + long * share,
    steel = o.shell ?? paint.steel;
  round(
    y,
    [v, z],
    [[at(0), r * 0.34], [at(0.012), r * 0.5], [at(0.05), r * 0.82], [at(0.1), r * 0.97], [at(0.14), r], [at(0.52), r], [at(0.62), r * 0.96], [at(0.76), r * 0.84], [at(0.84), r * 0.7]], // prettier-ignore
    [nose, nose, tint, tint, tint, tint, steel, steel],
    { n, cap: nose },
  );
  // The two clamps that hold the cowl, and rings on the hot end.
  for (const share of [0.15, 0.515]) band(y, at(share), v, z, r, r * 0.045, long * 0.022, clasp, n);
  for (const share of [0.655, 0.695, 0.735])
    band(y, at(share), v, z, r * (1.46 - 0.78 * share), r * 0.05, long * 0.012, paint.work, n - 6);
  bell(y, s1, v, z, r * 0.92, long * 0.2, { ...o, n });
}

// ── Legs and feet ───────────────────────────────────────────────────────

/** A thick leg from the hull down to a round pad, with its bright piston showing. */
export function leg(y: Yard, hip: Vec3, foot: Vec3, r: number, tint = paint.steel) {
  const mix = (t: number) => hip.map((v, i) => v + (foot[i] - v) * t) as Vec3;
  const pen = y.pen;
  rod(pen, hip, mix(0.62), r, tint, { n: 10 });
  rod(pen, mix(0.58), foot, r * 0.62, paint.work, { n: 10 });
  const [x, v, z] = foot;
  block(pen, [x - r * 3, x + r * 3], [v - r * 2.4, v + r * 2.4], [z - r * 0.5, z + r * 0.35], paint.steel, { cut: r });
  ball(pen, x, v, z + r * 0.4, r * 0.95, tint, 0, 10);
}

/** A magnet foot: a strong arm with a round pad on its end that looks ahead,
 * with the copper coil in its face. The face is at the station of the foot. */
export function clamp(y: Yard, hip: Vec3, s: number, v: number, z: number, r: number, tint: number) {
  const back: Vec3 = [y.x(s + r * 0.85), v, z],
    mix = (t: number) => hip.map((a, i) => a + (back[i] - a) * t) as Vec3;
  rod(y.pen, hip, mix(0.55), r * 0.42, tint, { n: 10 });
  rod(y.pen, mix(0.5), back, r * 0.27, paint.work, { n: 8 });
  rod(y.pen, mix(0.52), mix(0.58), r * 0.5, paint.steel, { n: 10 });
  ball(y.pen, ...back, r * 0.44, paint.steel, 0, 10);
  round(
    y,
    [v, z],
    [[s + r * 0.75, r * 0.4], [s + r * 0.45, r * 0.9], [s + r * 0.4, r], [s + r * 0.08, r], [s + r * 0.01, r * 0.92]], // prettier-ignore
    [tint, tint, paint.steel, paint.steel],
    { n: 20, cap: paint.steel },
  );
  const x = y.x(s);
  y.m.lathe(x, v, z, [[r * 0.72, 0], [r * 0.5, 0]], 0xa8683a, 0, 'x', 20); // prettier-ignore
}

// ── Containers ──────────────────────────────────────────────────────────

/** A container: thin walls between upright ribs, in a frame with a block on
 * each corner that a crane or a clamp can hold. */
export function container(
  y: Yard,
  [s0, s1]: Span,
  [v, z]: [y: number, z: number],
  [w, h]: [width: number, height: number],
  { tint, frame = paint.steel, ribs = Math.round((s1 - s0) / 1.4), bar = Math.min(w, h) * 0.045 }: { tint: number; frame?: number; ribs?: number; bar?: number }, // prettier-ignore
) {
  const { m, pen, x } = y,
    [hw, hh] = [w / 2, h / 2],
    deep = bar * 0.9;
  m.box((x(s0) + x(s1)) / 2, v, z, s1 - s0 - 1.6 * bar, w - 2 * deep, h - 2 * deep, tint);
  // Ribs on all four long walls. They stand a little lower than the frame.
  const pitch = (s1 - s0 - 2 * bar) / ribs,
    out = deep * 0.72;
  for (let i = 0; i < ribs; i++) {
    const s = s0 + bar + (i + 0.5) * pitch,
      half = pitch * 0.24;
    const rib = (a: P2, c: P2, up: P2) => {
      const at = (e: number, p: P2, lift: number): Vec3 => [x(s + e), v + p[0] + up[0] * lift, z + p[1] + up[1] * lift];
      m.patch([[at(-half * 1.7, a, 0), at(-half * 1.7, c, 0)], [at(-half, a, out), at(-half, c, out)]], tint); // prettier-ignore
      m.patch([[at(-half, a, out), at(-half, c, out)], [at(half, a, out), at(half, c, out)]], tint); // prettier-ignore
      m.patch([[at(half, a, out), at(half, c, out)], [at(half * 1.7, a, 0), at(half * 1.7, c, 0)]], tint); // prettier-ignore
    };
    const [iw, ih] = [hw - deep, hh - deep];
    for (const side of sides) {
      rib([side * iw, -ih], [side * iw, ih], [side, 0]);
      rib([-iw, side * ih], [iw, side * ih], [0, side]);
    }
  }
  // The frame: four long bars, four on each end, and the corner blocks.
  for (const a of sides)
    for (const c of sides) {
      const [py, pz] = [v + a * (hw - bar / 2), z + c * (hh - bar / 2)];
      m.box((x(s0) + x(s1)) / 2, py, pz, s1 - s0 - bar, bar, bar, frame);
      for (const s of [s0 + bar * 0.9, s1 - bar * 0.9]) {
        block(pen, [x(s) - bar * 0.9, x(s) + bar * 0.9], [py - bar * 0.75, py + bar * 0.75].map((p) => p - a * bar * 0.25) as Span, [pz - bar * 0.75 - c * bar * 0.25, pz + bar * 0.75 - c * bar * 0.25], frame, { cut: bar * 0.2 }); // prettier-ignore
      }
    }
  for (const s of [s0 + bar / 2, s1 - bar / 2]) {
    for (const a of sides) {
      m.box(x(s), v + a * (hw - bar / 2), z, bar * 0.98, bar * 0.98, h - 2.6 * bar, frame);
      m.box(x(s), v, z + a * (hh - bar / 2), bar * 0.98, w - 2.6 * bar, bar * 0.98, frame);
    }
  }
}

// ── Lamps, writing and wear ─────────────────────────────────────────────

/** A round lamp in a steel rim. */
export function lamp(y: Yard, p: Place, r: number, tint = paint.lamp, glow = 1.6) {
  panel(y, p, 2.5 * r, 2.5 * r, [-r, r * 0.45], paint.steel, { round: r * 1.1, bevel: r * 0.12 });
  panel(y, p, 1.9 * r, 1.9 * r, [r * 0.3, r * 0.6], tint, { round: r * 0.85, glow });
}

// Seven strokes to a figure, as a stencil cuts them: from the left, from the
// foot, how long and how high, in shares of the width and of the height.
const STROKE = 0.15;
const strokes: Record<string, [number, number, number, number]> = {
  a: [0.04, 1 - STROKE, 0.92, STROKE],
  b: [0.76, 0.53, 0.24, 0.31],
  c: [0.76, 0.16, 0.24, 0.31],
  d: [0.04, 0, 0.92, STROKE],
  e: [0, 0.16, 0.24, 0.31],
  f: [0, 0.53, 0.24, 0.31],
  g: [0.1, 0.5 - STROKE / 2, 0.8, STROKE],
};
const figures: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
};
/** A stencilled number on a sheet, with the middle of its foot at the origin. */
export function digits(y: Yard, text: string, height: number, sheet: Sheet, tint = paint.mark) {
  const w = height * 0.56,
    pitch = w * 1.34,
    left = -((text.length - 1) * pitch + w) / 2;
  [...text].forEach((figure, i) => {
    for (const stroke of figures[figure] ?? '') {
      const [a, b, l, h] = strokes[stroke];
      const rows = [0, 0.5, 1].map((t) =>
        [0, 0.5, 1].map((u) => sheet(left + i * pitch + (a + l * u) * w, (b + h * t) * height)),
      );
      y.m.patch(rows, tint);
    }
  });
}
/** Slanted warning stripes along a sheet, from its origin on. */
export function stripes(y: Yard, long: number, high: number, sheet: Sheet, tint: number = paint.yellow) {
  const n = Math.max(2, Math.round(long / (high * 1.5))),
    pitch = long / n,
    lean = pitch * 0.42;
  for (let i = 0; i < n; i++) {
    const a = i * pitch + pitch * 0.04;
    y.m.quad(
      sheet(a, 0),
      sheet(a + pitch * 0.48, 0),
      sheet(a + pitch * 0.48 + lean, high),
      sheet(a + lean, high),
      tint,
    );
  }
}

/** Plates that were changed, paint that went and dirt that stayed: thin panels
 * at places drawn from a seed. Each lies a hair higher than the last, so two
 * that overlap never fight. */
export function worn(
  y: Yard,
  seed: string,
  count: number,
  where: (roll: () => number) => Place,
  [least, most]: Span,
  tints: readonly number[],
) {
  const roll = random(seed),
    hair = 0.06 / y.k;
  for (let i = 0; i < count; i++) {
    const p = where(roll),
      long = least + (most - least) * roll(),
      across = long * (0.35 + 0.5 * roll()),
      high = hair * (1.5 + (i % 12));
    panel(y, p, long, across, [-0.05, high], pick(roll, tints));
  }
}

/** An open end of a cabin: a ring of wall round a room, and the room itself
 * with a floor to stand on. `s` is the station of its mouth, and it goes ahead. */
export function cabin(
  y: Yard,
  s: number,
  deep: number,
  [w, z0, z1]: [half: number, floor: number, roof: number],
  { wall = paint.work, floor = paint.steel, light = paint.lamp, seats = 0 }: { wall?: number; floor?: number; light?: number; seats?: number } = {}, // prettier-ignore
) {
  const { m, x } = y,
    [a, c] = [x(s), x(s - deep)];
  const corner = (at: number, v: number, z: number): Vec3 => [at, v * w, z];
  m.quad(corner(a, -1, z0), corner(a, 1, z0), corner(c, 1, z0), corner(c, -1, z0), floor);
  m.quad(corner(a, -1, z1), corner(a, 1, z1), corner(c, 1, z1), corner(c, -1, z1), wall);
  for (const side of sides) {
    m.quad(corner(a, side, z0), corner(a, side, z1), corner(c, side, z1), corner(c, side, z0), wall);
    m.box((a + c) / 2, side * w * 0.62, z1 - 0.05, deep * 0.9, 0.12, 0.06, light, 1.5);
    for (let i = 0; i < seats; i++) {
      const at = s - 0.7 - ((deep - 1) * i) / Math.max(1, seats - 1);
      m.box(x(at), side * (w - 0.36), z0 + 0.44, 0.48, 0.52, 0.12, paint.steel);
      m.box(x(at), side * (w - 0.12), z0 + 0.92, 0.48, 0.14, 0.86, paint.steel);
    }
  }
  lid(m, [corner(c, -1, z0), corner(c, 1, z0), corner(c, 1, z1), corner(c, -1, z1)], wall);
}
