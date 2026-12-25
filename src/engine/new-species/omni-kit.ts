import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';

// What every ship of the Omni Union is made of: one block, repeated. The
// block has the same size in metres on all of them, and the ship table was
// drawn to suit: a frigate is one block wide, a destroyer two, a cruiser
// four, a battleship ten and a carrier sixteen. Three metres of gear on each
// flank make up the rest of the beam.
//
// Everything here is in metres from the middle of the ship: +X to the bow,
// +Y to port, +Z up. `k` is hull units to the metre, 400 / length.

export const block = 0x34373d,
  second = 0x2a2d32,
  edge = 0x4a4e56,
  bed = 0x101216,
  seam = 0xd8e0ff,
  drive = 0xc9ccff,
  core = 0xffffff,
  // The hull inside the clamps of the warp disruptor, and nothing else.
  stolen = 0x7f8a86;
/** Every seam is lit with the same strength. */
export const seamGlow = 1.3;

/** THE BLOCK: length, width and height in metres. */
export const cell: Vec3 = [26, 26, 20];
// The cut along every edge of a block, half the gap between two, and the
// width of the light down in that gap.
const cut = 0.9,
  gap = 0.4,
  beam = 0.34;

export type Span = [from: number, to: number];
/** A box in the ship: its reach along x, y and z. */
export type Box = [x: Span, y: Span, z: Span];
/** A flat place: u along it, v across it and w out of it, to hull units. */
export type Face = (u: number, v: number, w: number) => Vec3;

const axisOf = (d: Vec3) => d.findIndex((n) => n !== 0);
const middle = ([a, b]: Span) => (a + b) / 2;
const length = ([a, b]: Span) => b - a;

// The u and v of a wall that looks along one axis: u runs to the bow, or
// outboard on an end wall, and v runs up, or outboard on a deck. Both sides
// of a ship so get the same pattern in a mirror.
const directions = (out: Vec3, starboard: boolean): [Vec3, Vec3] => {
  const outboard: Vec3 = [0, starboard ? -1 : 1, 0];
  if (out[0]) return [outboard, [0, 0, 1]];
  return [[1, 0, 0], out[1] ? [0, 0, 1] : outboard];
};
/** The flat place at a point, looking out along one axis of the ship. */
export function place(k: number, at: Vec3, out: Vec3): Face {
  const [u, v] = directions(out, at[1] < -1e-6);
  return (a, b, w) => at.map((n, i) => (n + u[i] * a + v[i] * b + out[i] * w) * k) as Vec3;
}

/** Lays what it is given in another place, such as the bow of a frigate in the cell of a carrier. */
export class Elsewhere extends HullBuilder {
  constructor(
    private to: HullBuilder,
    private move: (p: Vec3) => Vec3,
  ) {
    super();
  }
  override patch(rows: Vec3[][], paint: number, glow = 0) {
    this.to.patch(
      rows.map((row) => row.map(this.move)),
      paint,
      glow,
    );
  }
}

type Paint = { top?: number; rim?: number; cut?: number; glow?: number };
/** A raised plate from w0 to w1 with a cut edge: 18 triangles, or 10 when the cut takes the whole height. */
export function plate(
  b: HullBuilder,
  f: Face,
  [u0, u1]: Span,
  [v0, v1]: Span,
  [w0, w1]: Span,
  paint: number,
  o: Paint = {},
) {
  const c = Math.min(o.cut ?? 0.3, (u1 - u0) * 0.45, (v1 - v0) * 0.45),
    shoulder = Math.max(w0, w1 - c);
  const hoop = (inset: number, w: number): Vec3[] => [
    f(u0 + inset, v0 + inset, w),
    f(u1 - inset, v0 + inset, w),
    f(u1 - inset, v1 - inset, w),
    f(u0 + inset, v1 - inset, w),
  ];
  const foot = hoop(0, w0),
    turn = hoop(0, shoulder),
    top = hoop(c, w1);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    if (shoulder > w0) b.quad(foot[i], foot[n], turn[n], turn[i], paint, o.glow);
    b.quad(turn[i], turn[n], top[n], top[i], o.rim ?? edge, o.glow);
  }
  b.quad(top[0], top[1], top[2], top[3], o.top ?? paint, o.glow);
}

/** A plain closed bar through a box, for frames, struts and pipes: 12 triangles. */
export function bar(b: HullBuilder, k: number, [x, y, z]: Box, paint: number, glow = 0) {
  const [cx, cy, cz] = [x, y, z].map((s) => middle(s) * k);
  b.box(cx, cy, cz, length(x) * k, length(y) * k, length(z) * k, paint, glow);
}

/** A bar without the two ends that nobody sees: 8 triangles. `run` is the axis it lies along. */
export function sleeve(b: HullBuilder, k: number, box: Box, run: 0 | 1 | 2, paint: number, glow = 0) {
  const [p, q] = [0, 1, 2].filter((n) => n !== run);
  const ring = (end: number) =>
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([i, j]) => {
      const at: Vec3 = [0, 0, 0];
      at[run] = box[run][end] * k;
      at[p] = box[p][i] * k;
      at[q] = box[q][j] * k;
      return at;
    });
  const [a, c] = [ring(0), ring(1)];
  for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], c[(i + 1) % 4], c[i], paint, glow);
}

/** Only the twelve edges of a block, for one that stands open. `thick` is the width of a beam. */
export function cage(b: HullBuilder, k: number, box: Box, thick: number, paint = block) {
  for (let axis = 0; axis < 3; axis++) {
    const [p, q] = [0, 1, 2].filter((n) => n !== axis);
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        const beamBox = box.map((s) => [...s]) as Box;
        // The uprights stop between the long beams, so no two faces lie in one plane.
        const inset = thick * 0.08 * axis;
        beamBox[axis] = [box[axis][0] + (axis && thick * 0.9), box[axis][1] - (axis && thick * 0.9)];
        for (const [n, end] of [
          [p, i],
          [q, j],
        ])
          beamBox[n] = end
            ? [box[n][1] - thick + inset, box[n][1] - inset]
            : [box[n][0] + inset, box[n][0] + thick - inset];
        bar(b, k, beamBox, axis ? second : paint);
      }
  }
}

// ── The patterns on a block ─────────────────────────────────────────────

/** 0: the bare block, about 11 triangles a face. 1: plain patterns, about 30. 2: patterns with their
 * small fittings, about 160, for a ship of up to a hundred faces. */
export type Detail = 0 | 1 | 2;
export type Pattern = 'bare' | 'slab' | 'rack' | 'split' | 'grid' | 'duct' | 'ports';
type Draw = (b: HullBuilder, f: Face, u: Span, v: Span, tones: [number, number], fine: boolean) => void;

// Without the fittings, the cut takes the whole height of a plate and saves
// its upright sides.
const trim = (fine: boolean) => ({ cut: fine ? 0.3 : 0.75 });
// Each keeps to the flat it is given and looks the same upside down, so a
// block on the centreline is symmetrical too.
const patterns: Record<Pattern, Draw> = {
  bare: () => {},
  // One plate, with a slot down its middle.
  slab(b, f, u, v, [, other], fine) {
    plate(b, f, u, v, [0, 0.55], other, trim(fine));
    if (!fine) return;
    const c = middle(v),
      reach = length(u) * 0.3;
    plate(b, f, [middle(u) - reach, middle(u) + reach], [c - 0.55, c + 0.55], [0.55, 0.62], bed, { rim: bed });
  },
  // Units in a rack: level bars over a dark bed.
  rack(b, f, u, v, [paint], fine) {
    plate(b, f, u, v, [0, 0.12], bed, { rim: bed, cut: 0.12 });
    const n = Math.max(2, Math.round(length(v) / (fine ? 2.3 : 5))),
      pitch = length(v) / n;
    for (let i = 0; i < n; i++)
      plate(
        b,
        f,
        [u[0] + 0.5, u[1] - 0.5],
        [v[0] + (i + 0.16) * pitch, v[0] + (i + 0.84) * pitch],
        [0.1, 0.85],
        paint,
        trim(fine),
      );
  },
  // Three plates of unequal length and height.
  split(b, f, [u0, u1], v, [paint, other], fine) {
    const l = u1 - u0;
    plate(b, f, [u0, u0 + l * 0.46], v, [0, 0.45], other, trim(fine));
    plate(b, f, [u0 + l * 0.5, u0 + l * 0.76], v, [0, 0.75], paint, trim(fine));
    plate(b, f, [u0 + l * 0.8, u1], v, [0, 0.45], other, trim(fine));
    if (fine)
      for (const side of [-1, 1]) {
        const c = middle(v) + side * length(v) * 0.3;
        plate(b, f, [u0 + l * 0.54, u0 + l * 0.72], [c - 0.7, c + 0.7], [0.75, 1], other);
      }
  },
  // Square panels on a grid.
  grid(b, f, u, v, [, other], fine) {
    const step = fine ? 4.6 : 11,
      [n, m] = [u, v].map((s) => Math.max(1, Math.round(length(s) / step)));
    const [p, q] = [length(u) / n, length(v) / m];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        plate(
          b,
          f,
          [u[0] + i * p + 0.25, u[0] + (i + 1) * p - 0.25],
          [v[0] + j * q + 0.25, v[0] + (j + 1) * q - 0.25],
          [0, 0.5],
          other,
          { cut: 0.5 },
        );
  },
  // Two square conduits along the face, held by clamps.
  duct(b, f, u, v, [paint, other], fine) {
    const c = middle(v),
      half = Math.min(0.9, length(v) * 0.1);
    plate(b, f, u, [c - length(v) * 0.17, c + length(v) * 0.17], [0, 0.4], other, trim(fine));
    for (const side of [-1, 1]) {
      const y = c + side * length(v) * 0.34;
      plate(b, f, u, [y - half, y + half], [0, 0.75], paint, trim(fine));
      if (fine)
        for (const t of [0.2, 0.5, 0.8]) {
          const x = u[0] + length(u) * t;
          plate(b, f, [x - 0.6, x + 0.6], [y - half * 1.55, y + half * 1.55], [0, 1], other);
        }
    }
  },
  // Four hatches of three metres for the machines that keep the ship. On a
  // great wall they show how large it is.
  ports(b, f, u, v, [, other], fine) {
    const c = middle(v),
      pitch = length(u) / 4;
    plate(b, f, u, [c - 2.6, c + 2.6], [0, 0.25], bed, { rim: other, cut: 0.25 });
    for (let i = 0; i < 4; i++) {
      const x = u[0] + (i + 0.5) * pitch;
      plate(b, f, [x - 1.5, x + 1.5], [c - 1.5, c + 1.5], [0.2, 0.9], edge, trim(fine));
    }
  },
};
const usual: readonly Pattern[] = ['slab', 'slab', 'rack', 'split', 'grid', 'duct', 'bare'];

// ── A stack of blocks ───────────────────────────────────────────────────

export type Stack = {
  /** The bow end, the centreline and the bottom of the stack. */
  at: Vec3;
  /** Layers from the bottom up, each a list of rows from port to starboard, each row one letter
   * a block from the bow aft: '#' a block, '.' nothing, '+' something else that hides the
   * faces against it. */
  layers: string[][];
  /** Only for a block that was cut down. */
  size?: Vec3;
  /** Boxes taken out of the skin, for the wells below. */
  cuts?: Box[];
  /** Boxes where no pattern is drawn, for pads and vents that stand on the skin. */
  clear?: Box[];
  detail?: Detail;
  /** The patterns to choose from. One named twice comes up twice as often. */
  patterns?: readonly Pattern[];
  seed?: string;
  /** How much wider the seam lights are, for a ship so long that they would vanish. */
  light?: number;
  /** Lights one seam in so many, counted along x from the bow, along y from the centreline and along z
   * from the bottom. The others stay dark. On the great hulls the grid then reads in large modules. */
  lit?: Vec3;
};

/** The layers of a stack from a rule: the mark at each place, counted aft from the bow, from port and up. */
export const fill = (
  [long, wide, high]: [number, number, number],
  mark: (i: number, j: number, l: number) => string,
): string[][] =>
  Array.from({ length: high }, (_, l) =>
    Array.from({ length: wide }, (_, j) => Array.from({ length: long }, (_, i) => mark(i, j, l)).join('')),
  );

type Rect = [u: Span, v: Span];
const minus = (span: Span, holes: Span[]): Span[] =>
  holes.reduce<Span[]>(
    (left, [a, b]) =>
      left.flatMap(([from, to]): Span[] =>
        b <= from || a >= to ? [[from, to]] : [[from, a] as Span, [b, to] as Span].filter(([lo, hi]) => hi - lo > 1e-6),
      ),
    [span],
  );
// What is left of a rectangle round a hole, cut along v first or along u.
const around = (rect: Rect, hole: Rect, first: 0 | 1): Rect[] => {
  const other = (1 - first) as 0 | 1;
  const inner = ([0, 1] as const).map((n) => [
    Math.max(rect[n][0], hole[n][0]),
    Math.min(rect[n][1], hole[n][1]),
  ]) as Rect;
  if (inner.some((s) => length(s) <= 1e-6)) return [rect];
  const make = (a: Span, c: Span) => (first ? [c, a] : [a, c]) as Rect;
  return [
    ...minus(rect[first], [inner[first]]).map((s) => make(s, rect[other])),
    ...minus(rect[other], [inner[other]]).map((s) => make(inner[first], s)),
  ];
};
const remains = (rect: Rect, holes: Rect[], first: 0 | 1 = 0) =>
  holes.reduce<Rect[]>((left, hole) => left.flatMap((r) => around(r, hole, first)), [rect]);
const area = (r: Rect) => length(r[0]) * length(r[1]);

const ways: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Lays the blocks of a stack. Faces between two blocks are left out, and a seam is one strip however long it runs. */
export function stack(b: HullBuilder, k: number, o: Stack) {
  const size = o.size ?? cell,
    detail = o.detail ?? 2,
    choice = o.patterns ?? usual;
  const rows = o.layers[0].length;
  // A place counts blocks to the bow, to port and up, so that adding a
  // direction of the ship leads to the next block that way.
  const letter = ([i, j, l]: Vec3) => o.layers[l]?.[rows - 1 - j]?.[-i] ?? '.';
  const filled = (c: Vec3) => letter(c) !== '.';
  const centre = ([i, j, l]: Vec3): Vec3 => [
    o.at[0] + (i - 0.5) * size[0],
    o.at[1] + (j + 0.5 - rows / 2) * size[1],
    o.at[2] + (l + 0.5) * size[2],
  ];
  // How a face ends at one of its edges: a block stands on the next one, the
  // next one is level with it, or the skin turns the corner.
  const ending = (c: Vec3, out: Vec3, e: Vec3) => {
    const next = plus(c, e);
    return filled(plus(next, out)) ? 'wall' : filled(next) ? 'seam' : 'corner';
  };
  const glows = (axis: number, line: number) =>
    !o.lit || Math.round(Math.abs(line - o.at[axis]) / size[axis]) % o.lit[axis] === 0;
  const inset = (kind: string) => (kind === 'corner' ? cut : gap + cut);
  // One strip for each line of seams, gathered from all the blocks along it.
  type Line = { out: Vec3; plane: number; run: number; line: number; parts: Span[] };
  const lines = new Map<string, Line>();

  const skin = (c: Vec3, out: Vec3) => {
    const mid = centre(c),
      normal = axisOf(out),
      at = plus(mid, out.map((n, i) => (n * size[i]) / 2) as Vec3),
      port = at[1] > -1e-6;
    const [u, v] = directions(out, !port),
      f = place(k, at, out),
      axes = [axisOf(u), axisOf(v)],
      signs = [u[axes[0]], v[axes[1]]],
      half = axes.map((n) => size[n] / 2);
    const holes = (boxes: Box[] = [], slack = 0) =>
      boxes
        .filter((box) => box[normal][0] - slack < at[normal] && at[normal] < box[normal][1] + slack)
        .map(
          (box) =>
            axes.map((n, i) => box[n].map((p) => (p - at[n]) * signs[i]).sort((p, q) => p - q)) as unknown as Rect,
        );
    const taken = holes(o.cuts);
    const flip = (d: Vec3) => d.map((n) => -n || 0) as Vec3;
    const ends = [
      [flip(u), u],
      [flip(v), v],
    ].map((pair) => pair.map((e) => ending(c, out, e)));
    const flat = ends.map(([lo, hi], i) => [inset(lo) - half[i], half[i] - inset(hi)]) as Rect;
    const tones: [number, number] =
      (Math.abs(c[0]) + Math.min(c[1], rows - 1 - c[1]) + c[2]) % 2 ? [second, block] : [block, second];

    for (const [[u0, u1], [v0, v1]] of remains(flat, taken))
      b.quad(f(u0, v0, 0), f(u1, v0, 0), f(u1, v1, 0), f(u0, v1, 0), tones[0]);

    // The four edges. `n` is the way to the edge and `t` runs along it.
    for (const n of [0, 1])
      for (const hi of [0, 1]) {
        const t = 1 - n,
          way = hi ? 1 : -1,
          e = (hi ? [u, v][n] : flip([u, v][n])) as Vec3,
          kind = ends[n][hi],
          first = normal < axisOf(e);
        const point = (along: number, to: number, w: number) => (n ? f(along, way * to, w) : f(way * to, along, w));
        const gone = taken
          .filter((r) => r[n][0] < way * (half[n] - gap) && way * (half[n] - gap) < r[n][1])
          .map((r) => r[t]);
        const [t0, t1] = flat[t],
          near = half[n] - inset(kind);
        // A quad between two edges that differ in length, less the holes.
        const strip = (outer: Span, to: number, w: number, paint: number) => {
          for (const [a, z] of minus([Math.min(t0, outer[0]), Math.max(t1, outer[1])], gone)) {
            const hold = (p: number, [lo, up]: Span) => Math.min(up, Math.max(lo, p));
            b.quad(
              point(hold(a, flat[t]), near, 0),
              point(hold(z, flat[t]), near, 0),
              point(hold(z, outer), to, w),
              point(hold(a, outer), to, w),
              paint,
            );
          }
        };
        if (kind !== 'corner') {
          const outer = ends[t].map((end, i) => (i ? 1 : -1) * (half[t] - (end === 'corner' ? cut : gap))) as Span;
          strip(outer, half[n] - gap, -cut, edge);
          if (kind === 'wall' && first) {
            const lies = glows(axes[n], at[axes[n]] + (way * signs[n] * size[axes[n]]) / 2);
            // Where two walls meet, the bed of the seam lies across the corner.
            for (const [a, z] of minus(outer, gone))
              for (const [s0, s1, lift, paint, glow] of [
                [0, 1, 0, bed, 0],
                [0.38, 0.62, 0.05, seam, seamGlow],
              ].slice(0, lies ? 2 : 1)) {
                const lie = (s: number) =>
                  [half[n] - gap + s * (gap + cut) - lift, -cut + s * (gap + cut) + lift] as const;
                b.quad(
                  point(a, ...lie(s0)),
                  point(z, ...lie(s0)),
                  point(z, ...lie(s1)),
                  point(a, ...lie(s1)),
                  paint,
                  glow,
                );
              }
          }
          if (kind === 'seam' && e[axisOf(e)] > 0) {
            const next = plus(c, e),
              run = axes[t],
              line = at[axes[n]] + size[axes[n]] / 2;
            const reach = [flip([u, v][t]), [u, v][t]].map((d) => {
              if (filled(plus(plus(c, d), out)) || filled(plus(plus(next, d), out))) return cut;
              return filled(plus(c, d)) && filled(plus(next, d)) ? 0 : -cut;
            });
            const part = [-half[t] - reach[0], half[t] + reach[1]]
              .map((p) => at[run] + p * signs[t])
              .sort((p, q) => p - q) as Span;
            const id = [normal, out[normal], at[normal].toFixed(3), run, line.toFixed(3)].join();
            const found = lines.get(id) ?? { out, plane: at[normal], run, line, parts: [] };
            found.parts.push(part);
            lines.set(id, found);
          }
        } else if (first) {
          // The cut corner between this face and the one round the edge.
          strip([t0, t1], half[n], -cut, edge);
          for (const last of [0, 1]) {
            const d = (last ? [u, v][t] : flip([u, v][t])) as Vec3,
              side = last ? 1 : -1,
              open = ends[t][last] === 'corner' && ending(c, e, d) === 'corner',
              end = flat[t][last];
            if (gone.some(([lo, up]) => lo < end && end < up)) continue;
            // Three cut edges meet in one small triangle. Against the next
            // block, the triangle closes the end of the seam instead.
            if (!open || (normal === 0 && axisOf(e) === 1))
              b.patch(
                [
                  [point(end, near, 0), point(end, near, 0)],
                  [point(end, half[n], -cut), point(side * (half[t] - (open ? 0 : gap)), near, -cut)],
                ],
                edge,
              );
          }
        }
      }

    if (!detail) return;
    // The largest clear flat takes a pattern, and so does its twin on the far
    // side of a gun or a pad in the middle of the block.
    const busy = [...taken, ...holes(o.clear, 1)];
    const margin = 1.5;
    const largest = (rects: Rect[]) => Math.max(0, ...rects.map(area));
    const spots = ([0, 1] as const)
      .map((first) => remains(flat, busy, first))
      .sort((p, q) => largest(q) - largest(p))[0];
    const clear = spots.filter((r) => area(r) > largest(spots) * 0.98 && r.every((s) => length(s) >= 5.5));
    if (!clear.length) return;
    const roll = random(
      [o.seed ?? 'omni', c[0], Math.min(c[1], rows - 1 - c[1]), c[2], normal, out[0] + out[2]].join(),
    );
    const chosen = pick(roll, choice);
    // An end wall lies on its side, so the bars stand upright there and the
    // two halves of the ship match.
    for (const spot of clear) {
      const [us, vs] = spot.map(([lo, hi]) => [lo + margin, hi - margin]) as Rect;
      if (normal) patterns[chosen](b, f, us, vs, tones, detail > 1);
      else patterns[chosen](b, (p, q, w) => f(q, p, w), vs, us, tones, detail > 1);
    }
    // The castings a crane would lift the block by.
    if (detail > 1 && !busy.length)
      for (const [p, i] of flat[0].map((n, i) => [n, i]))
        for (const [q, j] of flat[1].map((n, j) => [n, j]))
          plate(b, f, i ? [p - 1.1, p] : [p, p + 1.1], j ? [q - 1.1, q] : [q, q + 1.1], [0, 0.7], edge);
  };

  o.layers.forEach((layer, l) =>
    layer.forEach((row, j) =>
      [...row].forEach((mark, i) => {
        const c: Vec3 = [-i || 0, rows - 1 - j, l];
        if (mark === '#') for (const out of ways) if (!filled(plus(c, out))) skin(c, out);
      }),
    ),
  );

  for (const { out, plane, run, line, parts } of lines.values()) {
    const normal = axisOf(out),
      cross = 3 - normal - run,
      sign = out[normal];
    const whole = parts
      .sort((p, q) => p[0] - q[0])
      .reduce<Span[]>((all, [from, to]) => {
        const last = all.at(-1);
        if (last && from <= last[1] + 1e-6) last[1] = Math.max(last[1], to);
        else all.push([from, to]);
        return all;
      }, []);
    const gone = (o.cuts ?? [])
      .filter((box) => box[normal][0] < plane && plane < box[normal][1] && box[cross][0] < line && line < box[cross][1])
      .map((box) => box[run]);
    const lay = ([from, to]: Span, width: number, depth: number, paint: number, glow = 0) => {
      const point = (along: number, off: number) => {
        const p: Vec3 = [0, 0, 0];
        p[normal] = (plane - sign * depth) * k;
        p[run] = along * k;
        p[cross] = (line + off) * k;
        return p;
      };
      b.quad(point(from, -width), point(to, -width), point(to, width), point(from, width), paint, glow);
    };
    for (const part of whole.flatMap((s) => minus(s, gone))) {
      lay(part, gap, cut, bed);
      if (glows(cross, line)) lay(part, Math.min(gap, (beam / 2) * (o.light ?? 1)), cut - 0.06, seam, seamGlow);
    }
  }
}

// ── What is let into a stack ────────────────────────────────────────────

type Well = {
  /** How far the rim stands out of the skin. The box ends at the top of the rim. */
  proud?: number;
  /** The width of the rim. */
  wall?: number;
  paint?: number;
  floor?: number;
  glow?: number;
  /** Leaves out the end wall at the bow, for a barrel that looks out. */
  open?: boolean;
};
/** A well with a rim, let into the skin along `out`: the box is the clear room inside. Give the
 * same box to `cuts` of the stack. Returns the place in the middle of its floor. */
export function well(b: HullBuilder, k: number, box: Box, out: Vec3, o: Well = {}): Face {
  const normal = axisOf(out),
    sign = out[normal],
    depth = length(box[normal]);
  const at = box.map(middle) as Vec3;
  at[normal] = box[normal][sign > 0 ? 0 : 1];
  const f = place(k, at, out),
    [u, v] = directions(out, at[1] < -1e-6).map((d) => length(box[axisOf(d)]) / 2);
  const wall = o.wall ?? 0.8,
    paint = o.paint ?? block,
    foot = depth - (o.proud ?? 0) - 1,
    chamfer = Math.min(0.3, wall * 0.4);
  const hoop = (grow: number, w: number): Vec3[] => [
    f(-u - grow, -v - grow, w),
    f(u + (o.open ? 0 : grow), -v - grow, w),
    f(u + (o.open ? 0 : grow), v + grow, w),
    f(-u - grow, v + grow, w),
  ];
  const hoops: [Vec3[], number][] = [
    [hoop(wall, foot), paint],
    [hoop(wall, depth - chamfer), edge],
    [hoop(wall - chamfer, depth), edge],
    [hoop(0, depth), second],
    [hoop(0, 0), second],
  ];
  // The second side of the hoop is the bow end.
  for (let j = 1; j < hoops.length; j++)
    for (let i = 0; i < 4; i++) {
      if (o.open && i === 1) continue;
      const [a, c] = [hoops[j - 1][0], hoops[j][0]],
        n = (i + 1) % 4;
      b.quad(a[i], a[n], c[n], c[i], hoops[j - 1][1]);
    }
  const floor = hoops[4][0];
  b.quad(floor[0], floor[1], floor[2], floor[3], o.floor ?? bed, o.glow);
  return f;
}

/** A box about a point on the skin: `along` and `across` as for `place`, from `deep` below the skin to `proud` above it. */
export function boxAt(at: Vec3, out: Vec3, along: number, across: number, deep: number, proud: number): Box {
  const normal = axisOf(out),
    [u] = directions(out, false),
    sign = out[normal];
  return at.map((n, i): Span => {
    if (i === normal) return sign > 0 ? [n - deep, n + proud] : [n - proud, n + deep];
    const reach = (i === axisOf(u) ? along : across) / 2;
    return [n - reach, n + reach];
  }) as Box;
}

/** The clear room for the part `cells-m`, 30 by 19 metres, about a point on the skin. `upright` stands
 * the rack on end. The part's mount goes on the floor, `rackDeep` below the skin, and the rim ends
 * level with the doors of the cells. */
export const rackDeep = 0.3;
const rackRim = 2.5;
export const rackBox = (at: Vec3, out: Vec3, upright = false): Box =>
  upright ? boxAt(at, out, 19.8, 31, rackDeep, rackRim) : boxAt(at, out, 31, 19.8, rackDeep, rackRim);
/** The well for a rack of missile cells, with lugs that hold its rim. */
export function rackWell(b: HullBuilder, k: number, box: Box, out: Vec3) {
  const f = well(b, k, box, out, { proud: rackRim, wall: 1 });
  const [u, v] = directions(out, false).map((d) => length(box[axisOf(d)]) / 2);
  // Lugs on the two long sides of the rim.
  const tall = v > u,
    [long, short] = tall ? [v, u] : [u, v];
  for (const t of [-0.72, 0, 0.72])
    for (const side of [-1, 1]) {
      const run: Span = [t * long - 1.1, t * long + 1.1],
        off: Span = side > 0 ? [short + 0.2, short + 1.5] : [-short - 1.5, -short - 0.2];
      plate(b, f, tall ? off : run, tall ? run : off, [-0.3, rackDeep + rackRim + 0.35], second);
    }
}

/** The room for a trap hatch of 12 by 7 metres, about a point on the skin. */
export const hatchBox = (at: Vec3, out: Vec3): Box => boxAt(at, out, 12, 7, 1.1, 0.35);
/** Two leaves on six hinges, with a cold line where they part. They open when the ship dies. */
export function trapHatch(b: HullBuilder, k: number, box: Box, out: Vec3) {
  const f = well(b, k, box, out, { proud: 0.35, wall: 0.7 });
  for (const side of [-1, 1]) {
    plate(b, f, [-5.7, 5.7], side > 0 ? [0.35, 3.3] : [-3.3, -0.35], [0, 0.95], second);
    for (const t of [-4, 0, 4])
      plate(b, f, [t - 0.7, t + 0.7], side > 0 ? [2.5, 4.2] : [-4.2, -2.5], [0.9, 1.75], block);
  }
  plate(b, f, [-5.7, 5.7], [-0.17, 0.17], [0, 0.3], seam, { rim: seam, glow: seamGlow });
}

/** A trench for a fixed gun, open at the bow, with saddles for the barrel. The gun's mount goes on its floor. */
export function trench(b: HullBuilder, k: number, box: Box, out: Vec3, saddles: number[], proud = 0.6) {
  const f = well(b, k, box, out, { proud, wall: 1.1, open: true });
  const [u, v] = directions(out, false).map((d) => length(box[axisOf(d)]) / 2),
    deep = length(box[axisOf(out)]);
  // Saddles stand where the ship says, in metres from the middle of the ship.
  for (const x of saddles) {
    const s = x - middle(box[0]);
    plate(b, f, [s - 1.1, s + 1.1], [-v, v], [0, 0.5], second);
    for (const side of [-1, 1])
      plate(b, f, [s - 1.1, s + 1.1], side > 0 ? [v - 1, v] : [-v, 1 - v], [0, deep * 0.72], block);
  }
  // The seam lights go on along the foot of both walls.
  for (const side of [-1, 1]) {
    const y = side * (v - 0.35);
    b.quad(f(-u, y - 0.17, 0.06), f(u, y - 0.17, 0.06), f(u, y + 0.17, 0.06), f(-u, y + 0.17, 0.06), seam, seamGlow);
  }
}

/** A square pad for a turret, `wide` metres across: 6.4 suits S and 15 suits M. The mount goes on its top. */
export function pad(b: HullBuilder, k: number, at: Vec3, out: Vec3, wide: number, high: number) {
  const f = place(k, at, out),
    r = wide / 2;
  plate(b, f, [-r, r], [-r, r], [-0.3, high], second, { cut: 0.4 });
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      plate(b, f, [i * r - 0.55, i * r + 0.55], [j * r - 0.55, j * r + 0.55], [0, high * 0.7], block);
}

/** A square vent block: `cols` by `rows` openings of one size in a common frame, on a flat that looks aft or ahead.
 * They are small on purpose: the Omni Union gives a hull no more thrust than it needs. */
export function vents(
  b: HullBuilder,
  k: number,
  at: Vec3,
  out: Vec3,
  size: [wide: number, high: number],
  cols = 1,
  rows = 1,
  high = 2,
) {
  const f = place(k, at, out),
    [w, h] = size,
    wall = Math.min(w, h) * 0.16,
    [p, q] = [w + wall, h + wall];
  const frame = [cols * p + 2 * wall, rows * q + 2 * wall];
  plate(b, f, [-frame[0] / 2, frame[0] / 2], [-frame[1] / 2, frame[1] / 2], [-0.5, high * 0.45], second);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const u = (i - (cols - 1) / 2) * p,
        v = (j - (rows - 1) / 2) * q;
      const g: Face = (a, c, d) => f(u + a, v + c, d);
      const hoop = (grow: number, d: number): Vec3[] => [
        g(-w / 2 - grow, -h / 2 - grow, d),
        g(w / 2 + grow, -h / 2 - grow, d),
        g(w / 2 + grow, h / 2 + grow, d),
        g(-w / 2 - grow, h / 2 + grow, d),
      ];
      const hoops: [Vec3[], number, number][] = [
        [hoop(wall * 0.5, high * 0.4), block, 0],
        [hoop(wall * 0.42, high), edge, 0],
        [hoop(0, high), bed, 0],
        [hoop(-wall * 0.5, high * 0.62), drive, 1.1],
        [hoop(-wall * 1.6, high * 0.5), core, 2.2],
      ];
      for (let j = 1; j < hoops.length; j++)
        for (let i = 0; i < 4; i++) {
          const [a, c] = [hoops[j - 1][0], hoops[j][0]],
            n = (i + 1) % 4;
          b.quad(a[i], a[n], c[n], c[i], hoops[j - 1][1], hoops[j - 1][2]);
        }
      const [a, c, d, e] = hoops[4][0];
      b.quad(a, c, d, e, core, 2.2);
      // Two vanes across the mouth.
      for (const t of [-1, 1])
        plate(
          b,
          g,
          [-w / 2, w / 2],
          [t * h * 0.17 - wall * 0.2, t * h * 0.17 + wall * 0.2],
          [high * 0.55, high * 0.9],
          bed,
          {
            rim: bed,
          },
        );
    }
}

export type Ram = {
  /** Where it joins the hull and where it strikes, and the same for its half beam and its keel and crown. */
  x: Span;
  y: Span;
  z: [root: Span, tip: Span];
  /** Its own middle, for a ship with several. */
  centre?: number;
  courses?: number;
  /** Bars along its four slopes. A heavy ram has more. */
  ribs?: number;
};
/** A blunt ram: thick courses of plate, each a step smaller, with a lit seam behind each and a barred striking face. */
export function ram(b: HullBuilder, k: number, o: Ram) {
  const { centre = 0, courses = 3, ribs = 3 } = o;
  const [root, tip] = o.x,
    way = Math.sign(tip - root),
    whole = Math.abs(tip - root);
  // The section a distance from the root: a box with its four long edges cut.
  const mix = ([a, c]: Span, t: number) => a + (c - a) * t;
  const section = (s: number, inset: number): Vec3[] => {
    const t = s / whole,
      y = mix(o.y, t) - inset,
      lo = mix([o.z[0][0], o.z[1][0]], t) + inset,
      hi = mix([o.z[0][1], o.z[1][1]], t) - inset,
      // The corners are cut deeper towards the tip.
      c = Math.min(y, (hi - lo) / 2) * (0.1 + 0.16 * t);
    return [
      [y - c, lo],
      [y, lo + c],
      [y, hi - c],
      [y - c, hi],
      [c - y, hi],
      [-y, hi - c],
      [-y, lo + c],
      [c - y, lo],
    ].map(([p, q]) => [(root + way * s) * k, (centre + p) * k, q * k]);
  };
  const band = (a: Vec3[], c: Vec3[], paint: number, glow = 0) =>
    a.forEach((_, i) => b.quad(a[i], a[(i + 1) % 8], c[(i + 1) % 8], c[i], paint, glow));
  const cap = (r: Vec3[], paint: number) => {
    b.quad(r[0], r[1], r[6], r[7], paint);
    b.quad(r[1], r[2], r[5], r[6], paint);
    b.quad(r[2], r[3], r[4], r[5], paint);
  };
  // A square flange closes the block behind it.
  const [wide, tall0] = [o.y[0] - 0.4, length(o.z[0]) / 2 - 0.4];
  plate(b, place(k, [root, centre, middle(o.z[0])], [way, 0, 0]), [-wide, wide], [-tall0, tall0], [0, 1.4], block, {
    cut: 0.6,
  });
  const pitch = whole / courses,
    slot = Math.min(0.9, pitch * 0.1),
    bevel = Math.min(0.8, pitch * 0.12);
  for (let i = 0; i < courses; i++) {
    const from = i * pitch,
      // The last plate ends a hair short, so the dark slots on it are seen.
      to = (i + 1) * pitch - (i === courses - 1 ? 0.03 : 0),
      step = i * 0.7,
      paint = i % 2 ? second : block,
      back = from + (i && slot);
    // The neck of the seam, with its light half way. The hull has the first.
    if (i) {
      const neck = [-0.2, 0.3, 0.7, 1.2].map((s) => section(from + s * slot, step + 0.9));
      band(neck[0], neck[1], bed);
      band(neck[1], neck[2], seam, seamGlow);
      band(neck[2], neck[3], bed);
    }
    const rings = [
      section(back, step + 2.6),
      section(back, step + bevel),
      section(back + bevel, step),
      section(to - bevel, step),
      section(to, step + bevel),
    ];
    band(rings[0], rings[1], bed);
    band(rings[1], rings[2], edge);
    band(rings[2], rings[3], paint);
    band(rings[3], rings[4], edge);
    cap(rings[4], i === courses - 1 ? edge : bed);
    // Bars that brace the slopes of this course.
    const a = back + bevel * 1.4,
      z = to - bevel * 1.4;
    for (let r = 0; r < ribs; r++) {
      const share = ribs === 1 ? 0 : (r / (ribs - 1)) * 2 - 1;
      const [p, q] = [a, z].map((s) => {
        const t = s / whole;
        return {
          s,
          y: mix(o.y, t) - step,
          lo: mix([o.z[0][0], o.z[1][0]], t) + step,
          hi: mix([o.z[0][1], o.z[1][1]], t) - step,
        };
      });
      // One rib on the crown and the keel, across the beam, and one on each side.
      const rib = (at: (e: typeof p, off: number, lift: number) => [number, number]) => {
        const hoop = (e: typeof p, lift: number, wide: number): Vec3[] =>
          [-wide, wide].map((off) => {
            const [y, w] = at(e, off, lift);
            return [(root + way * e.s) * k, (centre + y) * k, w * k];
          });
        const [f0, f1] = [hoop(p, -0.1, 1), hoop(q, -0.1, 1)],
          [t0, t1] = [hoop(p, 0.8, 0.7), hoop(q, 0.8, 0.7)];
        b.quad(t0[0], t0[1], t1[1], t1[0], i % 2 ? block : second);
        for (const n of [0, 1]) b.quad(f0[n], t0[n], t1[n], f1[n], edge);
        b.quad(f0[0], f0[1], t0[1], t0[0], edge);
        b.quad(f1[0], f1[1], t1[1], t1[0], edge);
      };
      for (const crown of [-1, 1])
        rib((e, off, lift) => [share * e.y * 0.62 + off, (crown > 0 ? e.hi : e.lo) + crown * lift]);
      if (r < Math.max(1, ribs - 1))
        for (const side of [-1, 1])
          rib((e, off, lift) => {
            const n = Math.max(1, ribs - 1),
              level = n === 1 ? 0.5 : 0.32 + (0.36 * r) / (n - 1);
            return [side * (e.y + lift), mix([e.lo, e.hi], level) + off];
          });
    }
  }
  // Dark slots across the striking face.
  const step = (courses - 1) * 0.7 + bevel,
    y = o.y[1] - step,
    [lo, hi] = o.z[1];
  const f = place(k, [tip, centre, (lo + hi) / 2], [way, 0, 0]);
  const tall = (hi - lo) / 2 - step;
  const n = Math.min(6, Math.max(2, Math.round(tall / 2.2))),
    thick = Math.max(0.45, (tall / n) * 0.22);
  for (let i = 0; i < n; i++) {
    const v = ((i + 0.5) / n - 0.5) * 2 * tall * 0.8;
    plate(b, f, [-y * 0.7, y * 0.7], [v - thick, v + thick], [-0.3, 0], bed, { cut: 0.01, rim: bed });
  }
}
