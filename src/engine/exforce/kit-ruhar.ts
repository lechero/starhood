import type { Vec3 } from '../../lib/astro/kepler';
import { portsOf, type Port } from './docking';
import {
  at,
  bell,
  collar,
  curve,
  ease,
  fillet,
  finish,
  type HullBuilder,
  type P2,
  type P3,
  sides,
  spot,
  stops,
  tube,
  U,
} from './parts';

// The Ruhar style: a dark body full of machinery, and glossy blue-grey shells
// laid over it like the wing cases of a car body. No corner is sharp. What
// shows between the shells is the detail, and it stays below their surface.
//
// Every hull starts from a Form, a rounded body whose section changes along the
// keel. The shells, guns, windows and pipes are then set on it by a station and
// an angle in degrees: 0 is the port side, 90 the back, -90 the belly and 180
// the starboard side.

// Glossy blue-grey, darker on the back and pale below, as on an orca.
export const hide = 0x6d879c,
  back = 0x41566a,
  belly = 0xb3c4cf,
  // The body under the shells, and the machinery on it.
  under = 0x2a333d,
  iron = 0x3d4852,
  pewter = 0x77838d,
  dark = 0x141a21,
  // The one warm accent, the colour of their fur.
  fur = 0xd8a052,
  pane = 0x16303f,
  hearth = 0xffdca6,
  // Warm white drives.
  warm = 0xffd49a,
  core = 0xfff3dd,
  bolt = 0xffe6bd;

// The same paint, darker or lighter. Seams and joints take the paint they cut.
export const shade = (hex: number, k: number) =>
  [16, 8, 0].reduce((sum, bit) => sum | (Math.min(255, Math.round(((hex >> bit) & 255) * k)) << bit), 0);

// Station, half beam, top and bottom. Then, if given: the centreline's own y,
// the height of the widest line, and how square the upper and the lower half
// are (2 is round, 4 is boxy, 1.6 has an edge).
export type Form = {
  knots: number[][];
  // The length over which each end closes to a round tip. 0 leaves it open.
  nose?: number;
  tail?: number;
  // How blunt the tips are. 2 is an ellipse.
  blunt?: number;
};
type Cut = { half: number; top: number; low: number; y: number; mid: number; up: number; down: number };
const rad = Math.PI / 180;
const cuts = new WeakMap<Form, Map<number, Cut>>();

export const first = (f: Form) => f.knots[0][0];
export const last = (f: Form) => f.knots.at(-1)![0];

export function cut(form: Form, s: number): Cut {
  let known = cuts.get(form);
  if (!known) cuts.set(form, (known = new Map()));
  const old = known.get(s);
  if (old) return old;
  const [, half, top, low, y = 0, mid = (top + low) / 2, up = 2, down = up] = ease(form.knots, s);
  const e = form.blunt ?? 2,
    close = (run: number, length = 0) => {
      const t = Math.min(1, Math.max(0, length ? run / length : 1));
      return (1 - (1 - t) ** e) ** (1 / e);
    };
  const g = Math.max(0.004, close(s - first(form), form.nose) * close(last(form) - s, form.tail));
  const made = { half: half * g, top: mid + (top - mid) * g, low: mid + (low - mid) * g, y, mid, up, down };
  known.set(s, made);
  return made;
}

// A point of the surface in model units.
export function skinAt(form: Form, s: number, a: number): Vec3 {
  const { half, top, low, y, mid, up, down } = cut(form, s);
  const c = Math.cos(a * rad),
    d = Math.sin(a * rad),
    p = 2 / (d >= 0 ? up : down);
  return [
    at(s),
    (y + half * Math.sign(c) * Math.abs(c) ** p) * U,
    (mid + Math.abs(d) ** p * (d >= 0 ? top - mid : low - mid)) * U,
  ];
}

// The angle of the point that stands so far off the centreline, on the back or
// on the belly. Use it on flat hulls, where equal angles are far from even.
export const abeam =
  (form: Form, y: number, top = false) =>
  (s: number) => {
    const { half, up, down } = cut(form, s),
      a = Math.acos(Math.min(1, Math.abs(y) / half) ** ((top ? up : down) / 2)) / rad;
    return (y < 0 ? 180 - a : a) * (top ? 1 : -1);
  };

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
const move = (p: Vec3, ...steps: [Vec3, number][]): Vec3 =>
  steps.reduce<Vec3>((q, [v, d]) => [q[0] + v[0] * d, q[1] + v[1] * d, q[2] + v[2] * d], p);
const flip = (p: Vec3): Vec3 => [p[0], -p[1], p[2]];

// A point with the way out, the way to the bow and the way round the hull.
export type Frame = { p: Vec3; out: Vec3; fore: Vec3; round: Vec3 };
export function frame(form: Form, s: number, a: number): Frame {
  const p = skinAt(form, s, a),
    h = 0.5,
    lo = Math.max(first(form), s - h),
    hi = Math.min(last(form), s + h);
  const fore = unit(sub(skinAt(form, lo, a), skinAt(form, hi, a))),
    round = unit(sub(skinAt(form, s, a + 0.6), skinAt(form, s, a - 0.6)));
  let out = unit(cross(fore, round));
  const { y, mid } = cut(form, s);
  if (out[1] * (p[1] - y * U) + out[2] * (p[2] - mid * U) < 0) out = [-out[0], -out[1], -out[2]];
  return { p, out, fore, round };
}

// Stations between two marks, close together where a tip rounds off.
export function stations(form: Form, step: number, from = first(form), to = last(form)) {
  const { nose = 0, tail = 0 } = form,
    tip = [0, 0.02, 0.07, 0.16, 0.28, 0.44, 0.62, 0.81, 1];
  const marks = [
    ...stops(form.knots, step, from, to),
    ...(nose ? tip.map((t) => first(form) + nose * t) : []),
    ...(tail ? tip.map((t) => last(form) - tail * t) : []),
  ]
    .filter((s) => s >= from && s <= to)
    .sort((a, b) => a - b);
  const near = step * 0.12;
  return marks.filter((s, i) => i === 0 || i === marks.length - 1 || s - marks[i - 1] > (s - first(form) < nose * 0.2 || last(form) - s < tail * 0.2 ? 0.05 : near));
}

// Close a ring with a fan to its middle.
export function lid(b: HullBuilder, ring: Vec3[], paint: number, glow = 0) {
  const middle = ring.reduce<Vec3>((m, p) => move(m, [p, 1 / ring.length]), [0, 0, 0]);
  b.patch([[...ring, ring[0]], [...ring, ring[0]].map(() => middle)], paint, glow);
}

export type Tint = number | ((s: number, a: number) => number);
// A hole in the body between two stations and two angles, `lo` to `hi` with
// -90 <= lo < hi <= 270.
export type Gap = { from: number; to: number; lo: number; hi: number };
// The body itself, painted cell by cell if the paint is a function.
export function trunk(
  b: HullBuilder,
  form: Form,
  paint: Tint,
  o: { n?: number; step?: number; from?: number; to?: number; cap?: number; lift?: number; gaps?: Gap[]; open?: boolean } = {},
) {
  const n = o.n ?? 32,
    gaps = o.gaps ?? [],
    from = o.from ?? first(form),
    to = o.to ?? last(form);
  const marks = [from, ...new Set(gaps.flatMap((g) => [g.from, g.to])), to].sort((x, y) => x - y);
  const point = (s: number, a: number) => {
    if (!o.lift) return skinAt(form, s, a);
    const f = frame(form, s, a);
    return move(f.p, [f.out, o.lift * U]);
  };
  // The paint knows angles from -90 to 270 only.
  const home = (a: number) => (a > 270 ? a - 360 : a);
  const lay = (rows: number[], angles: number[], open: boolean) =>
    b.shell(
      rows.map((s) => angles.map((a) => point(s, a))),
      typeof paint === 'number' ? paint : (j, i) => paint((rows[j] + rows[j + 1]) / 2, home(open ? (angles[i] + angles[i + 1]) / 2 : angles[i] + 180 / n)),
      { open },
    );
  const whole = Array.from({ length: n }, (_, i) => -90 + (360 * (i + 0.5)) / n);
  for (let k = 1; k < marks.length; k++) {
    const rows = stations(form, o.step ?? 16, marks[k - 1], marks[k]),
      here = gaps.filter((g) => g.from <= marks[k - 1] && g.to >= marks[k]).sort((x, y) => x.lo - y.lo);
    if (!here.length) lay(rows, whole, false);
    // What is left between the holes, once round the hull.
    here.forEach((g, i) => {
      const a = g.hi,
        c = here[i + 1]?.lo ?? here[0].lo + 360,
        slack = 90 / n;
      // The points between them stay where the whole rings have theirs, so that
      // the skin before a hole and the skin beside it meet without a crack.
      const between = [...whole, ...whole.map((x) => x + 360)].filter((x) => x > a + slack && x < c - slack);
      if (c - a > 0.5) lay(rows, [a, ...between, c], true);
    });
  }
  const cap = o.cap ?? dark,
    end = (s: number) => whole.map((a) => point(s, a));
  // An open bow is left for the hangar behind it.
  if (!o.open) lid(b, end(from), cap);
  lid(b, end(to), cap);
}

// ---- Shells.

type Angle = number | ((s: number) => number);
const angleAt = (a: Angle, s: number) => (typeof a === 'number' ? a : a(s));
export type Cowl = {
  // How far it stands off the body, in thousandths, and how wide its soft edge is.
  lift?: number;
  soft?: number;
  // How far the rim reaches down, where the body lies deeper than the form.
  sink?: number;
  // Corner radius in plan.
  round?: number;
  n?: number;
  step?: number;
  // Stripes along the shell: where one ends, as a share of the way from `lo` to
  // `hi`, and the paints between them, one more than there are ends.
  split?: number[];
  paints?: number[];
  glow?: number;
  // Draw it on the side it is given for only.
  one?: boolean;
  // Fewer steps round the edge, for craft with a small budget.
  plain?: boolean;
  // Fine panel lines: across the shell at these shares of its length, and along
  // it at these shares of its height. Then how wide a line is.
  joints?: number[];
  strakes?: number[];
  line?: number;
};
// A glossy shell over a part of the body, with a soft edge and round corners.
// It is drawn on both sides of the ship unless told otherwise.
export function cowl(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  lo: Angle,
  hi: Angle,
  paint: number,
  o: Cowl = {},
) {
  const lift = o.lift ?? 3,
    soft = Math.min(o.soft ?? lift * 1.3, (to - from) * 0.3),
    n = o.n ?? 6;
  // Lengths round the hull from `lo`, to step evenly where a section is square.
  const measure = (s: number) => {
    const a = angleAt(lo, s),
      c = angleAt(hi, s),
      sums = [0];
    let p = skinAt(form, s, a);
    for (let i = 1; i <= 20; i++) {
      const q = skinAt(form, s, a + ((c - a) * i) / 20);
      sums.push(sums[i - 1] + Math.hypot(q[1] - p[1], q[2] - p[2]) / U);
      p = q;
    }
    const wide = Math.max(sums[20], 0.01);
    const angle = (x: number) => {
      let i = 1;
      while (i < 20 && sums[i] < x) i++;
      const t = (x - sums[i - 1]) / (sums[i] - sums[i - 1] || 1);
      return a + ((c - a) * (i - 1 + Math.min(1, Math.max(0, t)))) / 20;
    };
    return { wide, angle };
  };
  const r = Math.max(0.01, Math.min(o.round ?? 14, 0.48 * measure((from + to) / 2).wide, 0.48 * (to - from)));
  // Rows close together where the edge rolls, then at even turns round a corner.
  const turns = o.plain ? [0.36, 1] : r > 36 ? [0.07, 0.16, 0.28, 0.44, 0.68, 1] : r > 17 ? [0.14, 0.28, 0.44, 0.68, 1] : [0.36, 0.64, 1];
  const edge = [0, (o.plain ? 0.3 : 0.22) * soft, soft, ...turns.map((k) => k * r).filter((d) => d === r || d > soft * 1.2)];
  const marks = [
    ...edge.map((d) => from + d),
    ...edge.map((d) => to - d),
    ...stations(form, o.step ?? 14, from, to).filter((s) => s - from > r * 1.05 && to - s > r * 1.05),
  ].sort((x, y) => x - y);
  const rows = marks.filter((s, i) => !i || i === marks.length - 1 || s - marks[i - 1] > 0.13 * soft);
  const rise = (d: number, e: number) => (d >= e ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / e) ** 2)));
  // Every stripe keeps its own columns, so its edge runs clean round a corner.
  const ends = [0, ...(o.split ?? []), 1],
    lanes = ends.slice(1).map((v, i) => Math.max(1, Math.round((v - ends[i]) * n)));
  const outs: Vec3[][] = [];
  const surface = rows.map((s, j) => {
    outs.push([]);
    const d = Math.min(s - from, to - s),
      { wide, angle } = measure(s),
      corner = d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : 0,
      inset = Math.min(corner, wide * 0.49),
      run = wide - 2 * inset,
      e = Math.min(soft, run * 0.3);
    const bound = ends.map((v) => Math.min(run - e, Math.max(e, v * wide - inset)));
    const columns = lanes.flatMap((k, i) =>
      Array.from({ length: k }, (_, j) => bound[i] + ((bound[i + 1] - bound[i]) * (j + 1)) / k),
    );
    const across = o.plain ? [0, 0.35 * e, ...columns, run] : [0, 0.2 * e, e, ...columns, run - 0.2 * e, run];
    if (o.plain) across.splice(-1, 1, run - 0.35 * e, run);
    return across.map((x) => {
      const f = frame(form, s, angle(inset + x)),
        up = rise(d, soft) * rise(Math.min(x, run - x), e);
      outs[j].push(f.out);
      return move(f.p, [f.out, (up < 0.02 ? -(o.sink ?? 0.8) : up * lift) * U]);
    });
  });
  const stripes = lanes.flatMap((k, i) => Array.from({ length: k }, () => o.paints?.[i] ?? paint));
  const tone = o.paints
    ? (_: number, i: number) => stripes[Math.min(stripes.length - 1, Math.max(0, i - 2))]
    : paint;
  b.shell(surface, tone, { open: true, glow: o.glow });
  if (!o.one)
    b.shell(
      surface.map((row) => row.map(flip)),
      tone,
      { open: true, glow: o.glow },
    );
  // The lines run from corner to corner of the mesh, so they lie flat on it.
  const wide = ((o.line ?? 1.2) * U) / 2,
    last = surface[0].length - 1,
    inner = rows.flatMap((s, j) => (Math.min(s - from, to - s) > Math.max(soft, r * 0.55) ? [j] : []));
  const near = (s: number) => inner.reduce((a, j) => (Math.abs(rows[j] - s) < Math.abs(rows[a] - s) ? j : a), inner[0]);
  const rule = (points: [j: number, i: number][], along: boolean) => {
    if (points.length < 2) return;
    const edges = points.map(([j, i]) => {
      const [p, q] = along ? [surface[j][Math.max(0, i - 1)], surface[j][Math.min(last, i + 1)]] : [surface[j - 1][i], surface[j + 1][i]];
      const way = unit(sub(q, p));
      return [-wide, wide].map((w) => move(surface[j][i], [way, w], [outs[j][i], 0.1 * U]));
    });
    const hue = (k: number) => shade(tone === paint ? paint : (tone as (j: number, i: number) => number)(0, along ? points[k][1] : points[k][1]), 0.42);
    for (const to2 of o.one ? [(p: Vec3) => p] : [(p: Vec3) => p, flip]) b.shell(edges.map((e) => e.map(to2)), hue, { open: true });
  };
  if (inner.length) {
    for (const j of new Set((o.joints ?? []).map((t) => near(from + (to - from) * t))))
      rule(Array.from({ length: last - 3 }, (_, i) => [j, i + 2]), false);
    for (const t of o.strakes ?? []) {
      const i = Math.min(last - 2, Math.max(2, 2 + Math.round(t * (last - 4))));
      rule(inner.map((j) => [j, i]), true);
    }
  }
}

// One smooth band right round the body, with rolled edges.
export function girdle(b: HullBuilder, form: Form, from: number, to: number, lift: number, paint: number, o: { n?: number; soft?: number; line?: number } = {}) {
  const n = o.n ?? 40,
    soft = Math.min(o.soft ?? lift * 1.3, (to - from) * 0.45);
  const rows: [number, number][] = [
    [from, -0.8],
    [from + soft * 0.2, lift * 0.6],
    [from + soft, lift],
    ...(o.line ? ([[(from + to) / 2 - o.line / 2, lift], [(from + to) / 2 + o.line / 2, lift]] as [number, number][]) : []),
    [to - soft, lift],
    [to - soft * 0.2, lift * 0.6],
    [to, -0.8],
  ];
  b.shell(
    rows.map(([s, up]) =>
      Array.from({ length: n }, (_, i) => {
        const f = frame(form, s, -90 + (360 * (i + 0.5)) / n);
        return move(f.p, [f.out, up * U]);
      }),
    ),
    (j) => (o.line && j === 3 ? fur : paint),
  );
}

// A way over the surface as stations and angles.
export type Way = [s: number, a: number][];
// A thin line on the surface: a seam, a stripe or a row of paint. Long legs are
// cut up so that the line keeps to the curve.
export function trace(
  b: HullBuilder,
  form: Form,
  way: Way,
  width: number,
  paint: number,
  o: { lift?: number; glow?: number; closed?: boolean; step?: number; one?: boolean } = {},
) {
  const marks = o.closed ? [...way, way[0]] : way,
    step = o.step ?? 14;
  const points = marks.flatMap(([s, a], i): Way => {
    if (!i) return [[s, a]];
    const [s0, a0] = marks[i - 1],
      n = Math.max(1, Math.ceil(Math.max(Math.abs(s - s0) / step, Math.abs(a - a0) / 9)));
    return Array.from({ length: n }, (_, j) => [s0 + ((s - s0) * (j + 1)) / n, a0 + ((a - a0) * (j + 1)) / n]);
  });
  const placed = points.map(([s, a]) => {
    const f = frame(form, s, a);
    return { out: f.out, p: move(f.p, [f.out, (o.lift ?? 0.2) * U]) };
  });
  const m = placed.length - 1;
  const edges = placed.map(({ p, out }, i) => {
    const before = i ? placed[i - 1].p : o.closed ? placed[m - 1].p : p,
      after = i < m ? placed[i + 1].p : o.closed ? placed[1].p : p;
    const side = unit(cross(out, sub(after, before)));
    return [move(p, [side, (-width * U) / 2]), move(p, [side, (width * U) / 2])];
  });
  b.patch(edges, paint, o.glow);
  if (!o.one) b.patch(edges.map((e) => e.map(flip)), paint, o.glow);
}

// A fleck of paint in the shape of a leaf, such as the patch behind the eye of
// an orca. It runs along the angle `mid` and is `half` degrees to each side.
export function fleck(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  mid: Angle,
  half: number,
  paint: number,
  o: { lift?: number; n?: number; lean?: number; one?: boolean } = {},
) {
  const n = o.n ?? 18;
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const t = (1 - Math.cos((Math.PI * i) / n)) / 2,
      s = from + (to - from) * t,
      // The leaf is fullest a third of the way along.
      w = half * Math.sqrt(Math.max(0, 1 - (2 * t ** (o.lean ?? 0.75) - 1) ** 2));
    return [-1, -0.5, 0, 0.5, 1].map((k) => {
      const f = frame(form, s, angleAt(mid, s) + k * w);
      return move(f.p, [f.out, (o.lift ?? 0) * U]);
    });
  });
  b.patch(rows, paint);
  if (!o.one) b.patch(rows.map((r) => r.map(flip)), paint);
}

// The edge of a door or a hatch: a rounded box between two stations and angles.
export function hatch(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  lo: number,
  hi: number,
  width: number,
  paint: number,
  o: { round?: number; lift?: number; one?: boolean; glow?: number } = {},
) {
  const s = (from + to) / 2,
    p = skinAt(form, s, lo),
    q = skinAt(form, s, hi),
    // Thousandths to the degree, to keep the corners round.
    k = Math.hypot(q[1] - p[1], q[2] - p[2]) / U / (hi - lo);
  const box = fillet(
    [
      [from, lo * k],
      [to, lo * k],
      [to, hi * k],
      [from, hi * k],
    ],
    o.round ?? Math.min(to - from, (hi - lo) * k) * 0.25,
    3,
  ).map(([x, y]): [number, number] => [x, y / k]);
  trace(b, form, box, width, paint, { ...o, closed: true });
}

// A door cut from the skin of the body and swung out about its edge at the
// angle `hinge`, by a number of degrees. Drawn on both sides.
export function leaf(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  hinge: number,
  edge: number,
  turn: number,
  paint: number,
  o: { thick?: number; n?: number; steps?: number } = {},
) {
  const steps = o.steps ?? 8,
    n = o.n ?? 6,
    c = Math.cos(turn * rad),
    d = Math.sin(turn * rad);
  const face = (lift: number) =>
    Array.from({ length: steps + 1 }, (_, j) => {
      const s = from + ((to - from) * j) / steps,
        [, hy, hz] = skinAt(form, s, hinge);
      return Array.from({ length: n + 1 }, (_, i): Vec3 => {
        const f = frame(form, s, hinge + ((edge - hinge) * i) / n),
          [x, y, z] = move(f.p, [f.out, lift * U]);
        return [x, hy + (y - hy) * c - (z - hz) * d, hz + (y - hy) * d + (z - hz) * c];
      });
    });
  const thick = o.thick ?? 5,
    outside = face(0),
    inside = face(-thick);
  const rims = (a: Vec3[][], z: Vec3[][]) => [
    [a[0], z[0]],
    [a.at(-1)!, z.at(-1)!],
    [a.map((r) => r[0]), z.map((r) => r[0])],
    [a.map((r) => r.at(-1)!), z.map((r) => r.at(-1)!)],
  ];
  for (const to2 of [(p: Vec3) => p, flip]) {
    const a = outside.map((r) => r.map(to2)),
      z = inside.map((r) => r.map(to2));
    b.patch(a, paint);
    b.patch(z, iron);
    for (const [p, q] of rims(a, z)) b.patch([p, q], pewter);
    // Lamps along the free edge.
    for (let j = 1; j < steps; j++) {
      const [x, y, w] = z[j].at(-2)!;
      b.box(x, y, w, 2.4 * U, 2.4 * U, 2.4 * U, hearth, 1.5);
    }
  }
}

// ---- Machinery in the gaps.

// A steady stream of numbers from 0 to 1, so that every build is the same.
export function dice(seed: number) {
  let n = seed * 7919 + 17;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

// A block with its long side fore and aft, standing on the surface.
export function brick(
  b: HullBuilder,
  f: Frame,
  long: number,
  wide: number,
  tall: number,
  paint: number,
  o: { glow?: number; sink?: number; taper?: number; mirror?: boolean } = {},
) {
  const k = 1 - (o.taper ?? 0.16);
  const level = (u: number, g: number): Vec3[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) =>
      move(f.p, [f.fore, (x * g * long * U) / 2], [f.round, (y * g * wide * U) / 2], [f.out, u * U]),
    );
  const draw = (to: (p: Vec3) => Vec3) => {
    const low = level(-(o.sink ?? 1), 1).map(to),
      top = level(tall, k).map(to);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      b.quad(low[i], low[j], top[j], top[i], paint, o.glow);
    }
    b.quad(top[0], top[1], top[2], top[3], paint, o.glow);
  };
  draw((p) => p);
  if (o.mirror !== false) draw(flip);
}

// A tank on its side: a long round capsule, half sunk in the surface.
export function tank(b: HullBuilder, f: Frame, long: number, wide: number, tall: number, paint: number, o: { mirror?: boolean; band?: number } = {}) {
  const ring = (x: number, k: number): Vec3[] =>
    [0, 0.22, 0.5, 0.78, 1].map((t) => {
      const a = Math.PI * t;
      return move(f.p, [f.fore, (x * long * U) / 2], [f.round, (-Math.cos(a) * k * wide * U) / 2], [f.out, (Math.sin(a) * k * tall - 0.4) * U]);
    });
  const round = Math.min(0.5, (0.7 * wide) / long);
  const rings = [ring(-1, 0.3), ring(-1 + round * 0.55, 0.86), ring(-0.08, 1), ring(0.08, 1), ring(1 - round * 0.55, 0.86), ring(1, 0.3)];
  for (const to of o.mirror === false ? [(p: Vec3) => p] : [(p: Vec3) => p, flip])
    b.shell(rings.map((r) => r.map(to)), (j) => (j === 2 ? (o.band ?? iron) : paint), { open: true });
}

// Tanks, coolers, housings and lamps over an open part of the body, in bays
// between low frames. They keep below `tall`.
export function works(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  lo: Angle,
  hi: Angle,
  o: { seed?: number; pitch?: number; lanes?: number; tall?: number; lamps?: number; one?: boolean; plain?: boolean } = {},
) {
  const roll = dice(o.seed ?? 1),
    pitch = o.pitch ?? 14,
    lanes = o.lanes ?? 2,
    tall = o.tall ?? 2.4,
    mirror = !o.one;
  const wideAt = (m: number, lane: number) => {
    const a0 = angleAt(lo, m),
      a1 = angleAt(hi, m);
    const p = skinAt(form, m, a0 + ((a1 - a0) * lane) / lanes),
      q = skinAt(form, m, a0 + ((a1 - a0) * (lane + 1)) / lanes);
    return { wide: Math.hypot(q[1] - p[1], q[2] - p[2]) / U, a: a0 + ((a1 - a0) * (lane + 0.5)) / lanes };
  };
  // Frames across the trench, at a steady pace.
  const frames = o.plain ? 1 : Math.max(1, Math.round((to - from) / (pitch * 3.2))),
    bay = (to - from) / frames,
    post = Math.min(pitch * 0.13, 2.4);
  for (let i = 1; i < frames; i++) {
    const s = from + i * bay;
    for (let lane = 0; lane < lanes; lane++) {
      const { wide, a } = wideAt(s, lane);
      brick(b, frame(form, s, a), post, wide * 1.04, tall * 0.8, shade(pewter, 0.8), { mirror, taper: 0.05 });
    }
  }
  for (let i = 0; i < frames; i++)
    for (let lane = 0; lane < lanes; lane++) {
      let s = from + i * bay + post;
      const end = from + (i + 1) * bay - post;
      while (end - s > pitch * 0.3) {
        const left = end - s,
          size = pitch * (0.55 + 0.8 * roll()),
          long = size > left * 0.72 ? left : size,
          m = s + long / 2;
        const { wide, a } = wideAt(m, lane),
          f = frame(form, m, a),
          pick = roll(),
          high = tall * (0.45 + 0.5 * roll());
        if (pick < (o.lamps ?? 0.06)) {
          brick(b, f, long * 0.9, wide * 0.8, tall * 0.25, under, { mirror });
          brick(b, f, Math.min(long * 0.6, 4), Math.min(wide * 0.4, 2), tall * 0.45, hearth, { glow: 1.5, mirror });
        } else if (o.plain || pick > 0.72) {
          brick(b, f, long * 0.94, wide * 0.84, high, pick > 0.9 ? pewter : iron, { mirror });
          if (!o.plain && high < tall * 0.8) brick(b, f, long * 0.4, wide * 0.5, tall, pick > 0.86 ? iron : shade(pewter, 0.8), { mirror, sink: -high });
        } else if (pick < 0.36) tank(b, f, long * 0.92, wide * 0.8, high * 1.1, pick < 0.16 ? pewter : pick < 0.2 ? shade(fur, 0.75) : shade(hide, 0.72), { mirror });
        else if (pick < 0.54) {
          // A cooler: fins across a low block.
          brick(b, f, long * 0.92, wide * 0.8, tall * 0.3, under, { mirror });
          const n = Math.max(2, Math.min(5, Math.round((long / pitch) * 5)));
          for (let k = 0; k < n; k++) {
            const x = ((k + 0.5) / n - 0.5) * long * 0.84;
            brick(b, { ...f, p: move(f.p, [f.fore, x * U]) }, (long * 0.3) / n, wide * 0.72, tall * 0.72, shade(pewter, 0.9), { mirror, taper: 0.04 });
          }
        } else {
          // A pair of ducts.
          for (const k of [-0.24, 0.24]) tank(b, { ...f, p: move(f.p, [f.round, k * wide * U]) }, long, wide * 0.36, high * 0.7, k > 0 ? iron : shade(pewter, 0.8), { mirror });
        }
        s += long + pitch * 0.07;
      }
    }
}

// A pipe along the body at a height above it.
export function pipe(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  a: Angle,
  r: number,
  paint: number,
  o: { lift?: number; n?: number; steps?: number; glow?: number; one?: boolean } = {},
) {
  const steps = o.steps ?? 10;
  const path = Array.from({ length: steps + 1 }, (_, i): P3 => {
    const s = from + ((to - from) * i) / steps,
      f = frame(form, s, angleAt(a, s)),
      p = move(f.p, [f.out, (o.lift ?? r * 0.4) * U]);
    return [s, p[1] / U, p[2] / U];
  });
  tube(b, path, r, paint, { n: o.n ?? 6, glow: o.glow });
  if (!o.one) tube(b, path.map(([s, y, z]): P3 => [s, -y, z]), r, paint, { n: o.n ?? 6, glow: o.glow });
}

// A band round the body along one station line: a rib, a lip or a frame.
export function rib(
  b: HullBuilder,
  form: Form,
  s: (a: number) => number,
  lo: number,
  hi: number,
  r: number | number[],
  paint: number,
  o: { lift?: number; n?: number; steps?: number; glow?: number; one?: boolean; flat?: number } = {},
) {
  const steps = o.steps ?? 8;
  const path = Array.from({ length: steps + 1 }, (_, i): P3 => {
    const a = lo + ((hi - lo) * i) / steps,
      f = frame(form, s(a), a),
      p = move(f.p, [f.out, (o.lift ?? 0) * U]);
    return [(200 - p[0]) / U, p[1] / U, p[2] / U];
  });
  const draw = { n: o.n ?? 6, glow: o.glow, flat: o.flat };
  tube(b, path, r, paint, draw);
  if (!o.one) tube(b, path.map(([x, y, z]): P3 => [x, -y, z]), r, paint, draw);
}

// Gills that let the heat out, one behind another. Each is a scale that rises
// from the hull and ends in a dark step, and a low light shows from under it.
export function gills(
  b: HullBuilder,
  form: Form,
  from: number,
  pitch: number,
  count: number,
  lo: number,
  hi: number,
  o: { rake?: number; lip?: number; lift?: number; paint?: number; glow?: number; steps?: number } = {},
) {
  const lip = (o.lip ?? pitch * 0.2) * 1.25,
    rake = o.rake ?? pitch * 0.8,
    steps = o.steps ?? 8,
    paint = o.paint ?? hide;
  // Shares of the pitch, and heights in lips.
  const scale = [
    [0, 0],
    [0.3, 0.5],
    [0.56, 0.9],
    [0.68, 1],
    [0.74, 0.92],
    [0.76, 0.16],
    [0.92, 0.1],
  ];
  for (let i = 0; i < count; i++) {
    const inset = (Math.abs(i - (count - 1) / 2) * (hi - lo)) / 14;
    const rows = scale.map(([t, h]) =>
      Array.from({ length: steps + 1 }, (_, k) => {
        const u = k / steps,
          full = Math.sin(Math.PI * u) ** 0.55,
          f = frame(form, from + (i + t) * pitch + rake * (2 * u - 1) ** 2, lo + inset + (hi - lo - 2 * inset) * u);
        return move(f.p, [f.out, ((o.lift ?? 1) - 0.7 * (1 - full) + (h * lip + 0.2) * full) * U]);
      }),
    );
    for (const to of [(p: Vec3) => p, flip])
      b.shell(rows.map((r) => r.map(to)), (j) => (j === 5 ? warm : j === 4 ? dark : j === 3 ? shade(paint, 1.25) : paint), {
        open: true,
        glow: (j, k) => (j === 5 && k && k < steps - 1 ? (o.glow ?? 1.05) : 0),
      });
  }
}

// ---- Glass and windows.

// A row of small lit windows on the body or on a shell of a known lift.
export function ports(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  a: Angle,
  n: number,
  o: { size?: number; long?: number; lift?: number; skip?: number; tint?: number; glow?: number; one?: boolean; round?: boolean } = {},
) {
  const pitch = (to - from) / n,
    skip = o.skip ?? 6;
  for (let i = 0; i < n; i++) {
    if (skip && i % skip === skip - 2) continue;
    const s = from + (i + 0.5) * pitch;
    const f = frame(form, s, angleAt(a, s)),
      long = pitch * (o.long ?? 0.55) * 0.5 * U,
      tall = (o.size ?? 1.6) * 0.5 * U,
      out = ((o.lift ?? 0) + 0.35) * U;
    // One lit pane, just clear of the surface. There are hundreds of them.
    const corner = (x: number, y: number) => move(f.p, [f.out, out], [f.fore, x * long], [f.round, y * tall]);
    const tint = i % 7 === 3 ? core : (o.tint ?? hearth),
      rim = o.round ? [30, 90, 150, 210, 270, 330] : [225, 315, 45, 135],
      reach = o.round ? 1 : Math.SQRT2;
    const q = rim.map((r) => corner(reach * Math.cos(r * rad), reach * Math.sin(r * rad)));
    for (const side of o.one ? [q] : [q, q.map(flip)])
      for (let k = 3; k < q.length; k += 2) b.quad(side[0], side[k - 2], side[k - 1], side[k], tint, o.glow ?? 1.5);
  }
}

// Rows of windows at their true size. `metre` is a metre in thousandths of the
// ship. Nobody is at home behind some of them.
export function windows(
  b: HullBuilder,
  form: Form,
  from: number,
  to: number,
  a: Angle,
  metre: number,
  o: { lift?: number; tall?: number; long?: number; pitch?: number; group?: number; seed?: number; one?: boolean; frame?: boolean } = {},
) {
  const roll = dice(o.seed ?? 7),
    long = ((o.long ?? 1.7) * metre * U) / 2,
    tall = ((o.tall ?? 1.1) * metre * U) / 2,
    n = Math.max(1, Math.floor((to - from) / ((o.pitch ?? 3.2) * metre))),
    pitch = (to - from) / n,
    group = o.group ?? 6;
  for (let i = 0; i < n; i++) {
    if (group && i % group === group - 1) continue;
    const s = from + (i + 0.5) * pitch,
      f = frame(form, s, angleAt(a, s)),
      pick = roll();
    const pane4 = (k: number, out: number) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => move(f.p, [f.out, ((o.lift ?? 0) + out) * U], [f.fore, x * (long + k * tall)], [f.round, y * tall * (1 + k)]));
    for (const mirrored of o.one ? [false] : [false, true]) {
      const put = (q: Vec3[], paint: number, glow: number) => {
        const [p0, p1, p2, p3] = mirrored ? q.map(flip) : q;
        b.quad(p0, p1, p2, p3, paint, glow);
      };
      if (o.frame) put(pane4(0.45, 0.22), dark, 0);
      put(pane4(0, 0.36), pick < 0.16 ? pane : pick < 0.3 ? shade(hearth, 0.8) : pick > 0.93 ? core : hearth, pick < 0.16 ? 0.5 : pick < 0.3 ? 0.8 : 1.45);
    }
  }
}

// How far a section reaches to the side at a height.
export function beamAt(form: Form, s: number, z: number) {
  const { half, top, low, mid, up, down } = cut(form, s),
    u = z >= mid ? (z - mid) / (top - mid) : (mid - z) / (mid - low),
    p = z >= mid ? up : down;
  return u >= 1 ? 0 : half * (1 - u ** p) ** (1 / p);
}

// The rooms behind the glass: a floor for every deck, and on it a wall of lit
// windows and doors that stands back from the edge. Heights are in metres.
export function storeys(
  b: HullBuilder,
  form: Form,
  metre: number,
  o: { floor: number; high?: number; set?: number; seed?: number; from?: number; to?: number; roof?: number; bay?: number; gap?: number },
) {
  const roll = dice(o.seed ?? 5),
    high = (o.high ?? 3.4) * metre,
    from = o.from ?? first(form),
    to = o.to ?? last(form),
    bay = (o.bay ?? 2.2) * metre,
    crown = Math.max(...form.knots.map((k) => k[2]));
  for (let z = o.floor, deck = 0; z + 2.3 * metre < crown; z += high, deck++) {
    const n = Math.ceil((to - from) / bay),
      marks = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
    const edge = (s: number) => beamAt(form, s, z + 0.6 * metre) - (o.gap ?? 0.45) * metre,
      wall = (s: number) => Math.min(edge(s) - (o.set ?? 1.7) * metre, beamAt(form, s, z + high * 0.9) - (o.gap ?? 0.5) * metre);
    const deckOf = marks.filter((s) => edge(s) > 0.5 * metre),
      roomOf = marks.filter((s) => wall(s) > 0.7 * metre);
    if (deckOf.length < 2) continue;
    const at3 = (s: number, y: number, h: number): Vec3 => [at(s), (cut(form, s).y + y) * U, h * U];
    b.patch(deckOf.map((s) => [-1, 0, 1].map((k) => at3(s, k * edge(s), z))), 0x7b6a56, 0.3);
    // The rim of the floor, with a rail of light along it.
    for (const k of sides)
      b.shell(deckOf.map((s) => [z + 0.12 * metre, z - 0.1 * metre, z - 0.4 * metre].map((h) => at3(s, k * edge(s), h))), (_, i) => (i ? pewter : hearth), {
        open: true,
        glow: (_, i) => (i ? 0.1 : 1.2),
      });
    if (roomOf.length < 3) continue;
    const cells = roomOf.slice(1).map(() => roll());
    const tones = [0xffd49a, 0xffc37a, 0xffe9c8, 0xa7cbd8];
    const up = [0, 0.3, 2.3, high / metre - 0.45].map((h) => z + h * metre);
    for (const k of sides)
      b.shell(
        roomOf.map((s) => up.map((h) => at3(s, k * wall(s), h))),
        (j, i) => (i === 1 && j % 2 === 0 ? (cells[j] < 0.18 ? pane : tones[Math.floor(cells[j] * 97) % 4]) : j % 2 ? 0x59646c : iron),
        { open: true, glow: (j, i) => (i === 1 && j % 2 === 0 ? (cells[j] < 0.18 ? 0.3 : 0.55 + 0.75 * cells[j]) : 0.16) },
      );
    b.patch(roomOf.map((s) => [-1, 1].map((k) => at3(s, k * wall(s), up[3]))), o.roof ?? iron, 0.08);
    for (const s of [roomOf[0], roomOf.at(-1)!]) b.patch([up[0], up[3]].map((h) => [-1, 1].map((k) => at3(s, k * wall(s), h))), iron, 0.12);
  }
}

// The glazed canopy that every Ruhar ship carries on her back. The form is the
// bubble. With a `metre` it is a real one: slim hoops, tinted glass along the
// crown, and clear bays below it through which the decks inside can be seen.
// Without one it is a band of panes, as a small craft has.
export function glaze(
  b: HullBuilder,
  form: Form,
  o: {
    panes?: number;
    lanes?: number;
    lo?: number;
    hi?: number;
    bar?: number;
    from?: number;
    to?: number;
    sill?: number;
    paint?: number;
    bright?: number;
    seed?: number;
    metre?: number;
    // Height of the lowest deck.
    floor?: number;
    // How many lanes along the crown are tinted.
    crown?: number;
    high?: number;
    set?: number;
    // Metres from one window of the rooms to the next.
    bay?: number;
    // Radius of a hoop, for glass much larger than a canopy.
    rod?: number;
    // Metres between the edge of a deck and the glass.
    gap?: number;
    // Glass with no decks behind it, for a cockpit.
    bare?: boolean;
  } = {},
) {
  const panes = o.panes ?? 9,
    lanes = o.lanes ?? 6,
    lo = o.lo ?? 6,
    hi = o.hi ?? 180 - lo,
    from = o.from ?? first(form),
    to = o.to ?? last(form),
    roll = dice(o.seed ?? 3),
    bar = o.bar ?? 0.09,
    r = o.sill ?? 1.6;
  const mark = (t: number) => from + ((to - from) * (1 - Math.cos((Math.PI * t) / panes))) / 2,
    turn = (t: number) => lo + ((hi - lo) * t) / lanes;
  if (o.metre) {
    const thin = o.rod ?? Math.max(0.26 * o.metre, 0.55);
    if (!o.bare) storeys(b, form, o.metre, { floor: o.floor ?? form.knots[1][5], seed: o.seed, high: o.high, set: o.set, bay: o.bay, gap: o.gap });
    const line = (path: Vec3[], radius: number | number[], tint: number) =>
      tube(b, path.map(([x, y, z]): P3 => [(200 - x) / U, y / U, z / U]), radius, tint, { n: 4 });
    // Hoops from sill to sill, every third one stout, and bars along the ship.
    for (let j = 1; j < panes; j++)
      line(Array.from({ length: lanes * 2 + 1 }, (_, i) => skinAt(form, mark(j), turn(i / 2))), j % 3 ? thin * 0.8 : thin * 1.5, j % 3 ? pewter : (o.paint ?? hide));
    const way = Array.from({ length: panes * 2 + 1 }, (_, i) => mark(i / 2));
    for (let i = 1; i < lanes; i++) line(way.map((s) => skinAt(form, s, turn(i))), thin * 0.8, pewter);
    // The tinted panes, each a shade of its own.
    const tinted = o.crown ?? 2,
      start = (lanes - tinted) / 2,
      tones = Array.from({ length: panes * tinted }, () => roll());
    const glass = way.map((s) => Array.from({ length: tinted * 2 + 1 }, (_, i) => skinAt(form, s, turn(start + i / 2))));
    const cell = (j: number, i: number) => tones[(j >> 1) * tinted + (i >> 1)];
    b.shell(glass, (j, i) => (cell(j, i) < 0.3 ? shade(pane, 1.5) : pane), { open: true, glow: (j, i) => 0.2 + 0.5 * cell(j, i) });
  } else {
    // Every pane is drawn with its own half of the bars round it.
    const split = (k: number) => Array.from({ length: k }, (_, i) => [i + (i ? bar / 2 : 0), i + 1 - bar / 2]).flat();
    const rows = [...split(panes), panes].map(mark),
      across = [...split(lanes), lanes].map(turn);
    const lit = Array.from({ length: panes * lanes }, () => roll());
    const isPane = (j: number, i: number) => j % 2 === 0 && i % 2 === 0;
    // With a sill the lowest row is bright. A dome of glass has no lowest row.
    const level = (i: number) => (o.sill === 0 ? ((i / 2) % 3 ? 2 : 1) : Math.min(i / 2, lanes - 1 - i / 2));
    b.shell(
      rows.map((s) => across.map((a) => skinAt(form, s, a))),
      (j, i) => (isPane(j, i) ? (level(i) < 1 ? 0xc79a63 : level(i) < 2 ? 0x4a5a62 : pane) : pewter),
      {
        open: true,
        glow: (j, i) => {
          if (!isPane(j, i)) return 0;
          const chance = lit[(j / 2) * lanes + i / 2];
          return (o.bright ?? 1) * (level(i) < 1 ? 0.75 + 0.6 * chance : level(i) < 2 ? 0.25 + 0.5 * chance : 0.35);
        },
      },
    );
  }
  // A coaming that rolls from the glass down on to the hull.
  if (!r) return;
  const edge = stations(form, (to - from) / (panes < 7 ? 6 : 18), from, to);
  const rim = [...edge.map((s) => skinAt(form, s, lo)), ...edge.map((s) => skinAt(form, s, hi)).reverse()];
  const n = rim.length;
  // The way out in plan. The two tips are single points, so look past them.
  const away = rim.map((_, i): Vec3 => {
    const p = rim[(i + n - 2) % n],
      q = rim[(i + 2) % n];
    return unit([q[1] - p[1], p[0] - q[0], 0]);
  });
  const middle = at((from + to) / 2),
    sign = away.reduce((k, d, i) => k + d[0] * (rim[i][0] - middle) + d[1] * rim[i][1], 0) < 0 ? -1 : 1;
  const steps = panes < 7 ? [[0, 0.4], [1, 0.5], [1.7, -1.4]] : [[-0.2, 0.5], [0.5, 0.8], [1.2, 0.4], [1.8, -0.5], [2.1, -2]];
  const tint = o.paint ?? back;
  b.shell(
    steps.map(([d, z]) => rim.map((p, i) => move(p, [away[i], sign * d * r * U], [[0, 0, 1], z * r * U]))),
    (j) => (j === 0 && steps.length > 3 ? shade(tint, 1.5) : tint),
  );
}

// ---- Fins.

const foil = [
  [0, 0],
  [0.014, 0.34],
  [0.06, 0.66],
  [0.17, 0.94],
  [0.34, 1],
  [0.56, 0.8],
  [0.8, 0.42],
  [1, 0.05],
];
// A smooth blade through a leading and a trailing edge, each a few points from
// root to tip that a curve runs through. The nose of the section is round, and
// so is the tip. The root swells where it leaves the hull, and a dark hinge
// line parts the rudder from the blade.
export function fluke(
  b: HullBuilder,
  lead: P3[],
  trail: P3[],
  thick: number[],
  paint: number,
  o: {
    edge?: number;
    tail?: number;
    steps?: number;
    tip?: number;
    mirror?: boolean;
    plain?: boolean;
    // How far up the blade the swelling at the root reaches, and how fat it is.
    root?: number;
    swell?: number;
    // Joints across the blade, as shares of the way to the tip.
    joints?: number[];
    // A line of light along the chord near the tip.
    lamp?: number;
  } = {},
) {
  const steps = o.steps ?? (o.plain ? 2 : 6),
    a = curve(lead, steps),
    c = curve(trail, steps),
    end = o.tip ?? 0.16,
    count = a.length;
  // Shares of the chord and of the thickness. The rudder starts at the hinge.
  const section = o.plain ? foil.filter((_, i) => i % 2 === 0 || i === foil.length - 1) : [...foil.slice(0, 5), [0.5, 0.88], [0.645, 0.675], [0.656, 0.56], [0.667, 0.645], ...foil.slice(6)],
    hinge = o.plain ? 99 : 6;
  const spread = (list: number[], t: number) => {
    const u = t * (list.length - 1),
      i = Math.min(list.length - 2, Math.floor(u));
    return list[i] + (list[i + 1] - list[i]) * (u - i);
  };
  // Extra ribs at the root, where it swells, and at the tip, where it rounds off.
  const line = 0.0032,
    root = o.root ?? 0.3,
    joints = o.plain ? [] : [...(o.joints ?? [0.44, 0.7]), ...(o.lamp ? [o.lamp] : [])];
  const marks = [
    ...Array.from({ length: count }, (_, i) => i / (count - 1)).filter((t) => t < 1 - end && joints.every((j) => Math.abs(t - j) > 0.012)),
    ...(o.plain ? [0, 0.6, 0.9, 1] : [0, 0.35, 0.65, 0.86, 0.96, 1]).map((u) => 1 - end + end * u).filter((t) => joints.every((j) => Math.abs(t - j) > 0.012)),
    ...(o.plain ? [] : [0.25, 0.5, 0.75].map((u) => u * root)),
    ...joints.flatMap((t) => [t - line, t + line]),
  ].sort((x, y) => x - y);
  const along = (path: P3[], t: number): Vec3 => {
    const u = t * (count - 1),
      i = Math.min(count - 2, Math.floor(u)),
      k = u - i;
    return spot(path[i].map((v, j) => v + (path[i + 1][j] - v) * k) as P3);
  };
  const rings = marks.map((t) => {
    const p = along(a, t),
      q = along(c, t),
      over = Math.max(0, (t - (1 - end)) / end),
      g = Math.max(0.002, Math.sqrt(Math.max(0, 1 - over * over))),
      fat = 1 + (o.swell ?? (o.plain ? 0 : 0.9)) * Math.max(0, 1 - t / root) ** 2;
    const m = move(p, [sub(q, p), 0.55]),
      lo = Math.max(0, t - 0.02),
      hi = Math.min(1, t + 0.02);
    const reach = sub(move(along(a, hi), [along(c, hi), 1]), move(along(a, lo), [along(c, lo), 1]));
    const up = unit(cross(sub(p, q), reach)),
      h = spread(thick, t) * U * 0.5 * Math.sqrt(g) * fat;
    const put = (k: number, w: number) => move(m, [sub(move(p, [sub(q, p), k]), m), g * (1 + (fat - 1) * 0.08)], [up, w * h]);
    return [...section.map(([k, w]) => put(k, w)), ...section.slice(1).map(([k, w]) => put(k, -w)).reverse()];
  });
  const stride = rings[0].length,
    band = o.plain ? 2 : 3,
    after = o.plain ? 2 : hinge;
  const lit = (j: number) => !!o.lamp && Math.abs((marks[j] + marks[j + 1]) / 2 - o.lamp) < 1e-3;
  const cut3 = (j: number) => joints.some((x) => Math.abs((marks[j] + marks[j + 1]) / 2 - x) < 1e-3);
  const chord = (i: number) => Math.min(i, stride - 1 - i);
  const tone = (j: number, i: number) => {
    const k = chord(i),
      base = k < band ? (o.edge ?? paint) : k > after ? (o.tail ?? paint) : paint;
    if (lit(j) && k >= band && k < hinge) return hearth;
    return k === hinge || k === hinge + 1 ? shade(base, 0.4) : cut3(j) && k >= band ? shade(base, 0.55) : base;
  };
  const glow = (j: number, i: number) => (lit(j) && chord(i) >= band && chord(i) < hinge ? 1.3 : 0);
  b.shell(rings, tone, { glow });
  if (o.mirror !== false) b.shell(rings.map((r) => r.map(flip)), tone, { glow });
}

// ---- Guns.

export type Seat = { s: number; y: number; z: number; normal: P2 };
// A place for a gun or a dome on the surface, and its mirror image.
export function seat(form: Form, s: number, a: number, lift = 0): Seat {
  const { p, out } = frame(form, s, a),
    d = Math.hypot(out[1], out[2]) || 1;
  return { s, y: p[1] / U + (out[1] / d) * lift, z: p[2] / U + (out[2] / d) * lift, normal: [out[1] / d, out[2] / d] };
}
export const across = ({ s, y, z, normal: [ny, nz] }: Seat): Seat => ({ s, y: -y, z, normal: [-ny, nz] });
const local =
  ({ s, y, z, normal: [ny, nz] }: Seat, size: number, aim = 1) =>
  (f: number, l: number, u: number): Vec3 => [
    at(s) + aim * f * size * U,
    (y + (l * nz + u * ny) * size) * U,
    (z + (u * nz - l * ny) * size) * U,
  ];
const disc = (put: (f: number, l: number, u: number) => Vec3, r: number, u: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) * 2 * Math.PI) / n;
    return put(r * Math.cos(a), r * Math.sin(a), u);
  });

// A gun under a smooth dome that sits flush in a round well. Size is the radius
// of the dome. Returns the bores, for the weapons display.
export function turret(
  b: HullBuilder,
  place: Seat,
  size: number,
  o: { aim?: number; reach?: number; barrels?: number; paint?: number; ring?: number; tall?: number; lit?: number; n?: number } = {},
): Vec3[] {
  const put = local(place, size, o.aim),
    n = o.n ?? 20,
    k = (o.tall ?? 0.7) / 0.7,
    circle = (r: number, u: number) => disc(put, r, u * k, n);
  // The well: a raised lip round a dark trough.
  b.shell(
    [circle(1.52, -0.34), circle(1.44, 0.02), circle(1.36, 0.12), circle(1.26, 0.12), circle(1.18, 0.04), circle(1.16, -0.08), circle(0.9, -0.1)],
    (j) => (j < 4 ? (o.ring ?? back) : dark),
  );
  const paint = o.paint ?? hide,
    slim = n < 12;
  const cap: [number, number][] = slim
    ? [[1.02, -0.1], [1.02, 0.12], [0.99, 0.24], [0.9, 0.4], [0.72, 0.55], [0.46, 0.66], [0.01, 0.705]]
    : [[1.02, -0.1], [1.02, 0.12], [1.0, 0.2], [0.97, 0.28], [0.9, 0.4], [0.72, 0.55], [0.5, 0.645], [0.47, 0.64], [0.45, 0.665], [0.2, 0.7], [0.01, 0.705]];
  b.shell(
    cap.map(([r, u]) => circle(r, u)),
    slim ? (j) => (j === 1 ? fur : j > 4 ? back : paint) : (j) => (j === 1 ? fur : j === 6 || j === 7 ? dark : j > 7 ? back : paint),
  );
  const reach = o.reach ?? 2.1,
    spread = (o.barrels ?? 2) === 1 ? [0] : [-0.32, 0.32];
  return spread.map((l) => {
    const u = 0.3 * k,
      hoop = (f: number, r: number) =>
        Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return put(f, l + r * Math.cos(a), u + r * Math.sin(a));
        });
    // The slot that the barrel lifts in, a soft sleeve, and a slim barrel with a lens.
    if (!slim) b.shell([0.12, 0.62].map((h, i) => [-0.17, 0.17].map((w) => put(Math.sqrt(1.045 - (l + w) ** 2) - (i ? 0.34 : 0.0), l + w, h * k))), dark, { open: true });
    b.skin(
      slim
        ? [hoop(0.5, 0.24), hoop(1.14, 0.17), hoop(1.16, 0.115), hoop(reach - 0.28, 0.1), hoop(reach, 0.14)]
        : [hoop(0.5, 0.24), hoop(1.02, 0.23), hoop(1.12, 0.18), hoop(1.15, 0.115), hoop(reach * 0.72, 0.105), hoop(reach * 0.73, 0.14), hoop(reach * 0.78, 0.14), hoop(reach * 0.79, 0.1), hoop(reach - 0.3, 0.1), hoop(reach - 0.27, 0.15), hoop(reach, 0.14)],
      iron,
      o.lit ?? warm,
    );
    return move(put(reach, l, u), [[1, 0, 0], 0.1 * (o.aim ?? 1)]);
  });
}

// A half dome: a sensor or a hatch cover.
export function dome(b: HullBuilder, place: Seat, r: number, paint: number, o: { tall?: number; n?: number; glow?: number; ring?: number } = {}) {
  const put = local(place, r),
    n = o.n ?? 14,
    k = o.tall ?? 0.7;
  if (o.ring !== undefined) b.shell([disc(put, 1.3, -0.3, n), disc(put, 1.24, 0.12, n), disc(put, 0.95, 0.1, n)], o.ring);
  b.shell(
    [0, 0.3, 0.6, 0.84, 1].map((t) => disc(put, Math.max(0.01, Math.cos((t * Math.PI) / 2)), Math.sin((t * Math.PI) / 2) * k, n)),
    paint,
    { glow: o.glow },
  );
}

// A lens that looks straight out of the surface, wherever that points: the eyes
// round a nose. Drawn on both sides unless told otherwise.
export function eye(b: HullBuilder, f: Frame, r: number, o: { one?: boolean; rim?: number; tint?: number; glow?: number } = {}) {
  const loop = (k: number, u: number): Vec3[] =>
    Array.from({ length: 14 }, (_, i) => {
      const a = (i * Math.PI) / 7;
      return move(f.p, [f.fore, r * k * Math.cos(a) * U], [f.round, r * k * Math.sin(a) * U], [f.out, r * u * U]);
    });
  const rings = [loop(1.3, -0.2), loop(1.24, 0.14), loop(1.08, 0.2), loop(0.98, 0.1), loop(0.9, 0.12), loop(0.6, 0.3), loop(0.25, 0.37), loop(0.01, 0.38)];
  for (const to of o.one ? [(p: Vec3) => p] : [(p: Vec3) => p, flip])
    b.shell(rings.map((q) => q.map(to)), (j) => (j < 3 ? (o.rim ?? pewter) : j < 4 ? dark : (o.tint ?? pane)), { glow: (j) => (j < 4 ? 0 : (o.glow ?? 0.7) * (j > 5 ? 1.5 : 1)) });
}

// A sensor lens that closes the round tip of a hull. It takes the shape of the
// section at station s and bulges out to `tip`.
export function snout(b: HullBuilder, form: Form, s: number, tip: number, o: { rim?: number; tint?: number; glow?: number; n?: number; grow?: number } = {}) {
  const { half, top, low, y, mid } = cut(form, s),
    n = o.n ?? 24,
    g = o.grow ?? 1.2;
  const loop = (k: number, x: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * 2 * Math.PI) / n;
      return spot([x, y + half * g * k * Math.cos(a), mid + ((top - low) / 2) * g * k * Math.sin(a)]);
    });
  const run = tip - s,
    x = (t: number) => s + run * t;
  b.shell(
    [loop(1.04, x(-0.5)), loop(1.06, x(0.1)), loop(0.99, x(0.4)), loop(0.86, x(0.5)), loop(0.82, x(0.36)), loop(0.76, x(0.42)), loop(0.52, x(0.8)), loop(0.24, x(0.96)), loop(0.004, x(1))],
    (j) => (j < 3 ? (o.rim ?? pewter) : j < 5 ? dark : (o.tint ?? pane)),
    { glow: (j) => (j < 5 ? 0 : (o.glow ?? 0.5) * (j > 6 ? 1.6 : 1)) },
  );
}

// A missile silo: a round plate with a ring of tubes in it, each under a door of
// its own a few metres wide. `r` is the radius of the plate.
export function silo(b: HullBuilder, place: Seat, r: number, door: number, o: { paint?: number; tint?: number; count?: number; n?: number } = {}) {
  const put = local(place, 1),
    n = o.n ?? 16,
    count = o.count ?? 6;
  const ring = (k: number, u: number) => disc(put, r * k, u, n);
  b.shell([ring(1.08, -2.4), ring(1.04, 0.7), ring(0.94, 0.7), ring(0.92, 0.2), ring(0.01, 0.5)], (j) => (j < 1 ? shade(o.paint ?? hide, 0.7) : j < 2 ? (o.paint ?? hide) : j < 3 ? dark : shade(under, 1.35)));
  const seats: P2[] = [[0, 0], ...Array.from({ length: count }, (_, i): P2 => [r * 0.58 * Math.cos((2 * Math.PI * i) / count), r * 0.58 * Math.sin((2 * Math.PI * i) / count)])];
  seats.forEach(([f, l], i) => {
    const cap = (k: number, u: number) =>
      Array.from({ length: 6 }, (_, j) => {
        const a = ((j + 0.5) * Math.PI) / 3;
        return put(f + door * k * Math.cos(a), l + door * k * Math.sin(a), u);
      });
    b.shell([cap(1.08, 0.2), cap(0.94, 1.5), cap(0.01, 1.8)], (j) => (j < 1 ? iron : shade(o.tint ?? pewter, i % 3 ? 1 : 0.84)));
  });
  // Two marks on the rim show the loaders where the plate locks.
  for (const x of [-1, 1]) b.quad(put(x * r * 0.95, -1.6, 0.9), put(x * r * 1.03, -1.6, 0.9), put(x * r * 1.03, 1.6, 0.9), put(x * r * 0.95, 1.6, 0.9), fur, 0.3);
}

// Attitude jets: a soft pad with three small throats, for turning the ship.
export function jets(b: HullBuilder, place: Seat, r: number, o: { paint?: number; count?: number; mirror?: boolean } = {}) {
  const count = o.count ?? 3;
  for (const seat of o.mirror === false ? [place] : [place, across(place)]) {
    const put = local(seat, r);
    const loop = (k: number, u: number) =>
      Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 0.5) * Math.PI) / 6;
        return put(Math.cos(a) * k + Math.sign(Math.cos(a)) * (count - 1) * 0.42 * k, Math.sin(a) * k * 0.72, u);
      });
    b.shell([loop(1, -0.4), loop(0.94, 0.08), loop(0.82, 0.2), loop(0.3, 0.22)], (j) => (j < 1 ? shade(o.paint ?? back, 0.7) : (o.paint ?? back)));
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.86,
        ring = (k: number, u: number) => Array.from({ length: 6 }, (_, j) => put(x + k * Math.cos((j * Math.PI) / 3), k * Math.sin((j * Math.PI) / 3), u));
      b.shell([ring(0.36, 0.2), ring(0.33, 0.34), ring(0.26, 0.34), ring(0.01, 0.24)], (j) => (j < 2 ? pewter : dark));
    }
  }
}

// ---- Drives, intakes and the docking collar.

// A round drive: a glossy shroud with a rolled lip, a dark gap with the jacks
// that turn the bell, and the bell itself, made of petals. Inside it lies a bed
// of light round a dark plug. The bell ends at station s, a little behind the
// shroud. `from` is the size of the shroud where it leaves the hull.
export function drive(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  r: number,
  o: { shroud?: number; depth?: number; paint?: number; n?: number; ring?: number; squash?: number; from?: number; plain?: boolean; seams?: number } = {},
) {
  const depth = o.depth ?? r * 1.1,
    shroud = o.shroud ?? r * 2,
    n = o.n ?? 32,
    lip = s - r * 0.3,
    q = o.squash ?? 1,
    paint = o.paint ?? hide;
  const circle = (x: number, k: number, flute = 0) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * 2 * Math.PI) / n,
        w = r * k * (1 + (i % 2 ? flute : -flute));
      return spot([x, y + w * Math.cos(a), z + w * q * Math.sin(a)]);
    });
  const k0 = o.from ?? 1.16,
    band = lip - r * 0.62;
  if (o.plain)
    b.shell(
      [circle(lip - shroud, k0 * 0.8), circle(lip - shroud * 0.92, k0), circle(band, 1.3), circle(band + r * 0.16, 1.3), circle(lip, 1.2), circle(lip - r * 0.5, 1.08)],
      (j) => (j === 2 ? (o.ring ?? fur) : j < 4 ? paint : dark),
    );
  else {
    // The shroud swells in one curve from the hull to its widest line.
    const grow = [0, 0.14, 0.38, 0.68, 1].map((t): [number, number] => [lip - shroud + (band - lip + shroud) * t, k0 + (1.3 - k0) * Math.sin((t * Math.PI) / 2)]);
    const rings: [number, number][] = [
      [lip - shroud + r * 0.1, k0 * 0.86],
      [lip - shroud - r * 0.02, k0 * 0.95],
      ...grow,
      [band + r * 0.13, 1.3],
      [lip - r * 0.16, 1.285],
      [lip - r * 0.04, 1.25],
      [lip, 1.19],
      [lip - r * 0.05, 1.13],
      [lip - r * 0.7, 1.08],
    ];
    const seam = o.seams ?? 8,
      every = Math.max(2, Math.round(n / seam));
    b.shell(
      rings.map(([x, k]) => circle(x, k)),
      (j) => (j === 6 ? (o.ring ?? fur) : j < 10 ? paint : dark),
    );
    // Joints along the shroud, and jacks and lamps in the gap round the bell.
    for (let i = 0; i < n; i += every) {
      const a = ((i + 0.5) * 2 * Math.PI) / n,
        w = 0.35 / r + 0.012;
      b.shell(
        grow.map(([x, k]) => [-w, w].map((d) => spot([x, y + r * (k + 0.006) * Math.cos(a + d), z + r * (k + 0.006) * q * Math.sin(a + d)]))),
        shade(paint, 0.45),
        { open: true },
      );
      tube(b, [[lip - r * 0.42, y + r * 1.1 * Math.cos(a), z + r * 1.1 * q * Math.sin(a)], [lip + r * 0.1, y + r * 0.98 * Math.cos(a), z + r * 0.98 * q * Math.sin(a)]], r * 0.035, i % (every * 2) ? pewter : fur, { n: 4 });
    }
  }
  if (o.plain) {
    bell(b, s, y, z, r, depth, pewter, warm, core, { n, squash: o.squash });
    return;
  }
  // The bell: petals that open towards the stern, burnt dark at the lip.
  const flute = 0.012;
  b.shell(
    [
      circle(s - depth, 0.78),
      circle(s - depth * 0.62, 0.94, flute),
      circle(s - depth * 0.3, 0.995, flute),
      circle(s - depth * 0.08, 1.0, flute),
      circle(s, 0.965, flute),
      circle(s - depth * 0.04, 0.9, flute),
      circle(s - depth * 0.3, 0.78, flute),
      circle(s - depth * 0.6, 0.66),
    ],
    (j) => (j < 2 ? pewter : j < 3 ? shade(pewter, 0.8) : j < 5 ? shade(pewter, 0.55) : j < 6 ? 0x8a7560 : 0xc09468),
    { glow: (j) => (j < 5 ? 0 : j < 6 ? 0.2 : 0.55) },
  );
  // The light, brighter towards the middle, and the plug it streams round.
  const bed = s - depth * 0.52;
  b.shell([circle(bed, 0.72), circle(bed + depth * 0.03, 0.56), circle(bed + depth * 0.05, 0.4), circle(bed + depth * 0.05, 0.2)], (j) => (j < 1 ? warm : core), { glow: (j) => (j < 1 ? 1.5 : 2.3) });
  b.shell([circle(bed, 0.26), circle(bed + depth * 0.12, 0.235), circle(bed + depth * 0.26, 0.15), circle(bed + depth * 0.36, 0.004)], (j) => (j < 1 ? core : 0x9a7a58), { glow: (j) => (j < 1 ? 1.6 : 0.5) });
  // Vanes from the plug to the wall.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6,
      e = 0.03;
    const p = (k: number, d: number, x: number) => spot([bed + depth * x, y + r * (k * Math.cos(a) - d * Math.sin(a)), z + r * q * (k * Math.sin(a) + d * Math.cos(a))]);
    b.quad(p(0.2, -e, 0.12), p(0.2, e, 0.12), p(0.71, e, 0.1), p(0.71, -e, 0.1), 0x6d5a48, 0.3);
  }
}

// An air or sensor mouth that faces the bow, faired into the hull behind it.
// With a rake the upper lip leans ahead of the lower one.
export function intake(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  w: number,
  h: number,
  length: number,
  o: { paint?: number; tail?: number; power?: number; drop?: number; glow?: number; n?: number; plain?: boolean; rake?: number; vanes?: number } = {},
) {
  const n = o.n ?? 26,
    p = 2 / (o.power ?? 2.4),
    rake = o.rake ?? 0,
    drop = o.drop ?? 0,
    tail = o.tail ?? 0.4;
  const loop = (x: number, k: number, sink = 0) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * 2 * Math.PI) / n,
        c = Math.cos(a),
        d = Math.sin(a),
        v = Math.sign(d) * Math.abs(d) ** p;
      return spot([
        x - rake * v * Math.max(0, 1 - (x - s) / length),
        y + (w / 2) * k * Math.sign(c) * Math.abs(c) ** p,
        z + (h / 2) * k * v + sink,
      ]);
    });
  const lip = Math.min(w, h) * 0.12;
  const taper = (o.plain ? [1, 0.55, 0.12] : [1, 0.86, 0.7, 0.54, 0.38, 0.22, 0.1]).map((t) => loop(s + length * t, tail + (1 - tail) * (1 - t ** 1.9) + 0.05 * Math.sin(Math.PI * t), drop * t ** 1.4));
  const mouth = o.plain ? [[1, 1], [0, 0.9], [0.4, 0.8], [3, 0.74]] : [[1, 1], [0.35, 0.975], [0, 0.93], [0.05, 0.88], [0.6, 0.82], [3, 0.76], [6, 0.7]];
  const rings = [...taper, ...mouth.map(([x, k]) => loop(s + lip * x, k))],
    rim = taper.length + (o.plain ? 0 : 2);
  b.shell(rings, (j) => (j < rim ? (o.paint ?? hide) : j === rim ? shade(o.paint ?? hide, 1.35) : dark));
  const deep = o.plain ? 3 : 6;
  lid(b, loop(s + lip * deep, o.plain ? 0.75 : 0.71), dark);
  // Vanes, with a glow behind them.
  lid(b, loop(s + lip * (deep - 0.1), 0.5), warm, o.glow ?? 0.5);
  const count = o.vanes ?? (o.plain ? 3 : 7);
  for (let i = 0; i < count; i++) {
    const v = ((i + 0.5) / count - 0.5) * w * 0.74;
    b.box(at(s + lip * (deep * 0.6)), (y + v) * U, z * U, lip * deep * 0.55 * U, w * 0.022 * U, h * 0.7 * U, pewter);
  }
}

// A lit hangar behind a mouth in the hull. `to` turns a depth, a distance
// across the mouth and a height above its middle into a place on the ship.
export type Place = (depth: number, across: number, up: number) => P3;
export function hangar(
  b: HullBuilder,
  to: Place,
  w: number,
  h: number,
  depth: number,
  o: { round?: number; ribs?: number; lamps?: number; lip?: number; lipPaint?: number; bright?: number; from?: number } = {},
) {
  const round = o.round ?? Math.min(w, h) * 0.3,
    bright = o.bright ?? 0.3,
    start = o.from ?? 0;
  const outline = (inset: number) =>
    fillet(
      [
        [-w / 2 + inset, -h / 2 + inset],
        [w / 2 - inset, -h / 2 + inset],
        [w / 2 - inset, h / 2 - inset],
        [-w / 2 + inset, h / 2 - inset],
      ],
      round,
      4,
    );
  const loop = (d: number, inset = 0) => outline(inset).map(([u, v]) => spot(to(d, u, v)));
  // Floor, walls and roof. The points run from the floor round to the roof.
  b.shell([loop(start), loop(depth * 0.5), loop(depth)], (_, i) => (i === 4 ? 0x59646d : i === 14 ? 0x39434c : 0x8b979f), { glow: bright });
  lid(b, loop(depth), 0x4b565f, bright);
  // Frames, and lamps along both sides of the roof.
  const ribs = o.ribs ?? 5;
  for (let i = 0; i < ribs; i++) {
    const d = start + ((depth - start) * (i + 0.7)) / ribs,
      t = Math.min(w, h) * 0.018;
    const path = outline(t * 0.6).map(([u, v]) => to(d, u, v));
    tube(b, [...path, path[0]], t, pewter, { n: 4, glow: bright * 0.4 });
  }
  const lamps = o.lamps ?? 8,
    cell = (depth - start) / lamps;
  const patch = (d0: number, d1: number, u0: number, u1: number, v: number, paint: number, glow: number) =>
    b.quad(spot(to(d0, u0, v)), spot(to(d1, u0, v)), spot(to(d1, u1, v)), spot(to(d0, u1, v)), paint, glow);
  for (let i = 0; i < lamps; i++)
    for (const side of sides) {
      const d = start + cell * i;
      patch(d + cell * 0.2, d + cell * 0.8, side * w * 0.2, side * w * 0.24, h * 0.485, hearth, 1.7);
      // Guide lines on the deck.
      patch(d + cell * 0.15, d + cell * 0.7, side * w * 0.3, side * w * 0.315, -h * 0.488, fur, 0.7);
    }
  // A lit gallery across the far wall.
  for (let i = 0; i < 7; i++) {
    const u = ((i - 3) * w) / 9,
      half = w / 24;
    const at2 = (x: number, v: number) => spot(to(depth - 0.4, x, v));
    b.quad(at2(u - half, h * 0.12), at2(u + half, h * 0.12), at2(u + half, h * 0.26), at2(u - half, h * 0.26), hearth, 1.3);
  }
  if (o.lip) {
    const path = outline(0).map(([u, v]) => to(0, u, v));
    tube(b, [...path, path[0]], o.lip, o.lipPaint ?? hide, { n: 8 });
  }
}

// A great hangar at true size: frames along walls and roof, galleries with lit
// windows, doors at the level of the deck, a crane, and lamps. The craft that
// stand in it have pads of their own. Distances are thousandths, as elsewhere.
export function hall(
  b: HullBuilder,
  to: Place,
  w: number,
  h: number,
  depth: number,
  metre: number,
  o: { round?: number; bright?: number; bays?: number; rows?: number; crane?: number; seed?: number } = {},
) {
  const round = o.round ?? 6 * metre,
    bright = o.bright ?? 0.3,
    bays = o.bays ?? Math.max(2, Math.round(depth / (20 * metre))),
    bay = depth / bays,
    roll = dice(o.seed ?? 13);
  const outline = (inset: number) =>
    fillet(
      [
        [-w / 2 + inset, -h / 2 + inset],
        [w / 2 - inset, -h / 2 + inset],
        [w / 2 - inset, h / 2 - inset],
        [-w / 2 + inset, h / 2 - inset],
      ],
      round,
      4,
    );
  const loop = (d: number, inset = 0) => outline(inset).map(([u, v]) => spot(to(d, u, v)));
  // Floor, walls and roof. The points run from the floor round to the roof.
  const floor = [0x55616a, 0x5c6871],
    wall = [0x8b979f, 0x808c95];
  b.shell(
    Array.from({ length: bays + 1 }, (_, i) => loop(i * bay)),
    (j, i) => (i === 4 ? floor[j % 2] : i === 14 ? 0x343e47 : wall[j % 2]),
    { glow: bright },
  );
  lid(b, loop(depth), 0x46515a, bright);
  // A frame stands between two bays, from the deck up and over.
  const arch = [...Array.from({ length: 12 }, (_, i) => i + 8), 0, 1];
  for (let i = 1; i < bays; i++) {
    const d = i * bay,
      t = 0.7 * metre;
    const ring = (x: number, inset: number) => {
      const all = loop(x, inset);
      return arch.map((k) => all[k]);
    };
    b.shell([ring(d - t, 0), ring(d - t * 0.9, 1.1 * metre), ring(d + t * 0.9, 1.1 * metre), ring(d + t, 0)], (j) => (j === 1 ? pewter : iron), { open: true, glow: bright * 0.6 });
  }
  // A rectangle on a side wall (0), on the far wall (1), or flat over the deck or
  // under the roof (2), given by its middle and its size.
  const quad = (kind: 0 | 1 | 2, d: number, u: number, v: number, a: number, c: number, paint: number, glow: number) => {
    const p = (x: number, y: number): Vec3 => spot(kind === 0 ? to(d + (x * a) / 2, u, v + (y * c) / 2) : kind === 1 ? to(d, u + (x * a) / 2, v + (y * c) / 2) : to(d + (x * a) / 2, u + (y * c) / 2, v));
    b.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), paint, glow);
  };
  const deck = -h / 2,
    pick = () => {
      const x = roll();
      return x < 0.2 ? pane : x < 0.6 ? hearth : x < 0.9 ? shade(hearth, 0.85) : 0xbfe0ea;
    };
  const levels = Array.from({ length: o.rows ?? 2 }, (_, i) => deck + (8.5 + i * 4) * metre);
  for (const side of sides) {
    const u = side * (w / 2 - 0.25 * metre);
    for (let i = 0; i < bays; i++) {
      const n = Math.max(1, Math.floor(bay / (4.4 * metre)) - 1);
      for (const v of levels) for (let k = 0; k < n; k++) quad(0, i * bay + ((k + 1) / (n + 1)) * bay, u, v, 2.6 * metre, 1.5 * metre, pick(), 1.1);
      // A door to the workshops in every other bay, and a dado under the windows.
      if (i % 2) quad(0, (i + 0.5) * bay, side * (w / 2 - 0.5 * metre), deck + 2.6 * metre + round * 0.4, 4 * metre, 4 * metre, 0x2c3740, bright);
      if (i % 2) quad(0, (i + 0.5) * bay, side * (w / 2 - 0.6 * metre), deck + 5.2 * metre + round * 0.4, 4 * metre, 0.5 * metre, fur, 0.9);
      quad(0, (i + 0.5) * bay, side * (w / 2 - 0.3 * metre), deck + 7 * metre, bay - 2 * metre, 0.4 * metre, fur, 0.4);
    }
    // A walk under the lower windows, with a rail of light.
    const walk = levels[0] - 1.6 * metre;
    b.quad(...([[0.03, 0], [0.97, 0], [0.97, 1], [0.03, 1]].map(([x, y]) => spot(to(depth * x, side * (w / 2 - y * 2.6 * metre), walk))) as [Vec3, Vec3, Vec3, Vec3]), iron, bright);
    b.quad(...([[0.03, 0], [0.97, 0], [0.97, 1], [0.03, 1]].map(([x, y]) => spot(to(depth * x, side * (w / 2 - 2.6 * metre), walk + (y - 0.5) * 0.9 * metre))) as [Vec3, Vec3, Vec3, Vec3]), pewter, bright);
  }
  // The far wall: rows of windows, and tall doors to the holds.
  const doors = Math.max(1, Math.round(w / (60 * metre))),
    gate = Math.min(24 * metre, w * 0.7);
  for (const v of [...levels, levels.at(-1)! + 4 * metre].filter((v) => v < h / 2 - 5 * metre))
    for (let i = 0, n = Math.floor((w * 0.86) / (4.4 * metre)); i < n; i++) quad(1, depth - 0.3 * metre, ((i + 0.5) / n - 0.5) * w * 0.86, v + 8 * metre, 2.6 * metre, 1.5 * metre, pick(), 1.1);
  for (let i = 0; i < doors; i++) {
    const u = ((i + 0.5) / doors - 0.5) * w * 0.9;
    quad(1, depth - 0.4 * metre, u, deck + gate / 4, gate, gate / 2, fur, 0.35);
    for (const x of [-0.24, 0.24]) quad(1, depth - 0.6 * metre, u + x * gate, deck + gate / 4, gate * 0.46, gate * 0.46, 0x2c3740, bright);
  }
  // Lamps under the roof, two rails, and a crane that runs on them.
  const roof = h / 2 - 1.3 * metre;
  for (let i = 0; i < bays; i++) for (const x of [-0.32, 0, 0.32]) quad(2, (i + 0.5) * bay, x * w, h / 2 - 0.3 * metre, bay * 0.55, 1.5 * metre, hearth, 1.6);
  for (const x of [-0.2, 0.2]) tube(b, [to(bay * 0.2, x * w, roof), to(depth - bay * 0.2, x * w, roof)], 0.6 * metre, pewter, { n: 4 });
  if (o.crane !== 0) {
    const d = depth * (o.crane ?? 0.7);
    for (const x of [-1, 1]) tube(b, [to(d + x * 2 * metre, -0.24 * w, roof - 1.4 * metre), to(d + x * 2 * metre, 0.24 * w, roof - 1.4 * metre)], 0.8 * metre, fur, { n: 4 });
    tube(b, [to(d, 0.06 * w, roof - 1.4 * metre), to(d, 0.06 * w, roof - 6 * metre)], [1.8 * metre, 1.4 * metre], iron, { n: 8 });
  }
}

// Lamps let into a deck, or into the belly if `up` is -1: one lit pane each.
export function lamps(b: HullBuilder, points: P3[], size: number, o: { up?: number; tint?: number; glow?: number } = {}) {
  const h = size / 2;
  for (const [s, y, z] of points) {
    const p = (f: number, l: number) => spot([s + f * h, y + l * h, z + 0.25 * (o.up ?? 1)]);
    b.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), o.tint ?? hearth, o.glow ?? 1.8);
  }
}

// The paint of a landing pad: a broken ring, a bar for the nose and a lamp at
// each corner. `ahead` is where the nose points, as a step of station and side.
export function pad(b: HullBuilder, [s, y, z]: P3, r: number, metre: number, ahead: P2 = [-1, 0]) {
  const lift = z + 0.12 * metre;
  const p = (f: number, l: number): Vec3 => spot([s + ahead[0] * f - ahead[1] * l, y + ahead[1] * f + ahead[0] * l, lift]);
  const n = 20;
  for (let i = 0; i < n; i++) {
    if (i % 5 === 4) continue;
    const a = ((i - 1.5) * 2 * Math.PI) / n,
      c = a + (1.7 * Math.PI) / n,
      k = r - 0.7 * metre;
    b.quad(p(r * Math.cos(a), r * Math.sin(a)), p(r * Math.cos(c), r * Math.sin(c)), p(k * Math.cos(c), k * Math.sin(c)), p(k * Math.cos(a), k * Math.sin(a)), fur, 0.45);
  }
  const bar = (f0: number, f1: number, l0: number, l1: number, paint: number, glow: number) => b.quad(p(f0, l0), p(f1, l0), p(f1, l1), p(f0, l1), paint, glow);
  bar(-r * 0.62, r * 0.62, -0.3 * metre, 0.3 * metre, hearth, 0.5);
  bar(r * 0.62, r * 0.62 + 0.8 * metre, -r * 0.2, r * 0.2, hearth, 0.5);
  for (const [f, l] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bar(f * r * 0.8, f * r * 0.8 + 0.9 * metre, l * r * 0.8, l * r * 0.8 + 0.9 * metre, core, 1.8);
}

// A mouth across the whole bow: a lip that rolls from the skin of the hull at
// station s in to a rounded opening. The hangar behind it is drawn apart.
export function maw(
  b: HullBuilder,
  form: Form,
  s: number,
  o: { half: number; top: number; low: number; n?: number; roll?: number; paint?: number },
) {
  const n = o.n ?? 40,
    mid = (o.top + o.low) / 2,
    inner: Form = { knots: [-1, 1].map((d) => [s + d, o.half, o.top, o.low, 0, mid, 6, 6]) };
  b.shell(
    (n > 30 ? [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1] : [0, 0.2, 0.5, 0.7, 1]).map((t) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = -90 + (360 * (i + 0.5)) / n,
          p = skinAt(form, s, a),
          q = skinAt(inner, s, a);
        return [at(s - (o.roll ?? 15) * Math.sin(Math.PI * t)), p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      }),
    ),
    (j) => (j === (n > 30 ? 4 : 2) ? fur : j > (n > 30 ? 4 : 2) ? pewter : (o.paint ?? hide)),
  );
}

// The docking place: a smooth keel that swells out of the hull to a flat landing,
// the galaxy's one collar in the middle of it, four latch blocks for the jaws of
// a clamp, and lamps that lead a pilot in. `keel` is how far the flat stands off
// the hull, `long` and `wide` are the half lengths of the swelling at its foot.
export function dock(
  b: HullBuilder,
  place: Seat,
  size: number,
  o: { form?: Form; keel?: number; long?: number; wide?: number; paint?: number; floor?: number; aft?: number } = {},
) {
  const put = local(place, size),
    down = place.normal[1] < 0 ? -1 : 1,
    keel = o.keel ?? 0,
    lift = keel / size,
    n = 40;
  const landing = 1.66;
  if (o.form) {
    const form = o.form,
      long = o.long ?? size * 3,
      wide = o.wide ?? size * 2;
    // Where the swelling meets the hull at an angle round it.
    const foot = (a: number, k: number): Vec3 => {
      const c = Math.cos(a),
        d = Math.sin(a),
        p = 2 / 2.3,
        s = place.s - Math.sign(c) * Math.abs(c) ** p * (c < 0 ? (o.aft ?? long) : long) * k,
        y = Math.sign(d) * Math.abs(d) ** p * wide * k;
      const [, , z] = skinAt(form, s, abeam(form, Math.max(-cut(form, s).half * 0.98, Math.min(cut(form, s).half * 0.98, y)), down > 0)(s));
      return [at(s), y * U, z];
    };
    const flat = (place.z + down * keel) * U;
    const rows = [0, 0.1, 0.25, 0.42, 0.6, 0.78, 0.92, 1].map((t) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = ((i + 0.5) * 2 * Math.PI) / n,
          f = foot(a, 1),
          g = put(landing * Math.cos(a), down * landing * Math.sin(a), lift),
          near = foot(a, 1 - t * 0.6),
          h = t * t * (3 - 2 * t);
        const q: Vec3 = [f[0] + (g[0] - f[0]) * t, f[1] + (g[1] - f[1]) * t, 0];
        return [q[0], q[1], near[2] + (flat - near[2]) * h - (t === 0 ? down * 0.8 * U : 0)];
      }),
    );
    b.shell(rows, (j) => (j > 5 ? back : (o.paint ?? belly)));
  } else b.shell([disc(put, 1.86, -0.5, n), disc(put, 1.8, 0, n), disc(put, landing, lift, n)], o.paint ?? back);
  // The flat, a groove round the collar, and the collar.
  b.shell(
    [[landing, 0], [1.62, 0.015], [1.3, 0.015], [1.24, -0.03], [1.14, -0.03], [1.12, 0], [0.9, 0]].map(([r, u]) => disc(put, r, lift + u, n)),
    (j) => (j === 1 ? (o.floor ?? 0x39454f) : j === 0 ? pewter : dark),
  );
  const off = keel + size * 0.12;
  collar(b, place.s, place.y + place.normal[0] * off, place.z + place.normal[1] * off, size, place.normal, pewter, hearth);
  // Paint and lamps on the flat.
  const bar = (r0: number, r1: number, a: number, w: number, paint: number, glow: number, u = 0.03) => {
    const c = Math.cos(a),
      d = Math.sin(a),
      p = (r: number, v: number) => put(r * c - v * d, r * d + v * c, lift + u);
    b.quad(p(r0, -w), p(r1, -w), p(r1, w), p(r0, w), paint, glow);
  };
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * Math.PI) / 12;
    if (i % 6 === 2 || i % 6 === 3) continue;
    bar(1.5, 1.57, a, 0.07, i % 2 ? fur : hearth, i % 2 ? 0.1 : 1.5);
  }
  // Four latch blocks, each with a slot for the hook of a jaw.
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2,
      c = Math.cos(a),
      d = Math.sin(a);
    const box = (r0: number, r1: number, w: number, u: number) =>
      [
        [r0, -w],
        [r1, -w],
        [r1, w],
        [r0, w],
      ].map(([r, v]) => put(r * c - v * d, r * d + v * c, lift + u));
    b.skin([box(1.3, 1.58, 0.17, 0), box(1.31, 1.57, 0.165, 0.1), box(1.35, 1.53, 0.13, 0.15)], pewter);
    b.skin([box(1.38, 1.5, 0.08, 0.14), box(1.38, 1.5, 0.08, 0.158)], dark, fur);
  }
}

// A leg for a craft on the ground: a strut, a brace and a round foot.
export function leg(b: HullBuilder, [s, y, z]: P3, ground: number, r: number) {
  tube(b, [[s, y, z], [s, y, ground + r * 1.2]], [r * 0.62, r * 0.5], pewter, { n: 8 });
  tube(b, [[s + r * 4, y, z], [s, y, ground + r * 2.4]], r * 0.36, iron, { n: 6 });
  const foot = (k: number, u: number) =>
    Array.from({ length: 12 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 6;
      return spot([s + r * k * Math.cos(a), y + r * k * Math.sin(a), ground + u]);
    });
  b.skin([foot(1.7, 0), foot(1.8, r * 0.3), foot(1.3, r * 0.9), foot(0.6, r * 1.3)], iron);
}

// Close the builder and draw the ship out to exactly 400 units. A shell or a
// lamp may stand a hair past an end, and no hull file should have to count it.
// A state with its nose folded away keeps the scale it was drawn at.
export function launch(b: HullBuilder, guns: Vec3[] = [], fit = true) {
  const mesh = finish(b, guns);
  if (!fit) return mesh;
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!,
    k = 400 / (max.x - min.x),
    d = 200 - max.x * k;
  const { position } = mesh.attributes;
  for (let i = 0; i < position.count; i++) position.setX(i, position.getX(i) * k + d);
  mesh.userData.muzzles = guns.map(([x, y, z]): Vec3 => [x * k + d, y, z]);
  mesh.userData.ports = portsOf(mesh).map((p): Port => ({ ...p, at: [p.at[0] * k + d, p.at[1], p.at[2]] }));
  mesh.boundingBox = null;
  return mesh;
}
