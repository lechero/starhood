import { Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder, type Tone } from '../../aurora/mesh';
import { body } from '../../aurora/surfaces';
import { font, sides, strokes } from '../../classes/kit';
import { coat, paint, raised, turned, type Ctx, type Place } from '../kit';

// What the smooth parts of the fighter are made with, and the kit does not have: the
// same part on both sides of her, a round part on any axis, a pipe through points, and
// paint that bends with the skin under it. All faces look outwards.

/** Draws into another builder, with every point moved on the way. `flip` is for a mirror, which turns faces inside out. */
class Moved extends HullBuilder {
  private onto: HullBuilder;
  private way: (p: Vec3) => Vec3;
  private flip: boolean;
  constructor(onto: HullBuilder, way: (p: Vec3) => Vec3, flip: boolean) {
    super();
    this.onto = onto;
    this.way = way;
    this.flip = flip;
  }
  private row(points: Vec3[]) {
    const moved = points.map(this.way);
    return this.flip ? moved.reverse() : moved;
  }
  override patch(rows: Vec3[][], hex: number, glow = 0) {
    const moved = rows.map((r) => r.map(this.way));
    // Rows for columns turns the faces round and still cuts every four corners along the same line.
    this.onto.patch(this.flip ? moved[0].map((_, i) => moved.map((r) => r[i])) : moved, hex, glow);
  }
  override shell(rings: Vec3[][], hex: number | Tone, o: { open?: boolean; glow?: number | Tone } = {}) {
    const n = rings[0].length,
      turn = <T extends number | Tone | undefined>(tone: T) =>
        typeof tone === 'function' && this.flip
          ? (j: number, i: number) => tone(j, o.open ? n - 2 - i : (2 * n - 2 - i) % n)
          : tone;
    this.onto.shell(
      rings.map((r) => this.row(r)),
      turn(hex),
      { ...o, glow: turn(o.glow) },
    );
  }
}
/** Builds a part to port, and the same part mirrored to starboard. Never put a word or a number in it. */
export function both(c: Ctx, build: (c: Ctx, side: number) => void) {
  for (const side of sides) build(side > 0 ? c : { ...c, b: new Moved(c.b, ([x, y, z]) => [x, -y, z], true) }, side);
}
/** The same builder with everything turned about a line along the keel: the outer wing about its hinge. */
export function swung(c: Ctx, y: number, z: number, angle: number): Ctx {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return {
    ...c,
    b: new Moved(c.b, ([x, v, w]) => [x, y + (v - y) * cos - (w - z) * sin, z + (v - y) * sin + (w - z) * cos], false),
  };
}

const vec = (p: Vec3) => new Vector3(...p);
/** Two ways across an axis, so that the three are a right-handed frame. */
function frame(axis: Vec3) {
  const a = vec(axis).normalize(),
    u = Math.abs(a.z) < 0.9 ? new Vector3(0, 0, 1).cross(a).normalize() : new Vector3(0, 1, 0).cross(a).normalize();
  return { a, u, v: a.clone().cross(u) };
}
/**
 * A round part about any axis: radius and way along it, in the order in which its outside
 * runs forward along the axis. A run back along it is the inside of a bell. Two points at
 * one place leave a crease.
 */
export function lathe(
  c: Ctx,
  foot: Vec3,
  axis: Vec3,
  profile: number[][],
  hex: number | ((k: number, i: number) => number),
  o: { n?: number; glow?: number | ((k: number, i: number) => number); squash?: number } = {},
) {
  const n = o.n ?? (c.fine ? 20 : 8),
    { a, u, v } = frame(axis),
    at0 = vec(foot);
  const ring = ([r, d]: number[]) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const t = (i * 2 * Math.PI) / n;
      return at0
        .clone()
        .addScaledVector(a, d)
        .addScaledVector(u, r * Math.cos(t))
        .addScaledVector(v, r * Math.sin(t) * (o.squash ?? 1))
        .toArray() as Vec3;
    });
  // A crease ends one shell and starts the next, so that there are no faces without a size.
  const tone = (t: typeof hex | typeof o.glow, run: number[]) =>
    typeof t === 'function' ? (j: number, i: number) => t(run[j], i) : t;
  let run = [0];
  for (let k = 1; k <= profile.length; k++) {
    const same =
      k < profile.length && Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]) < 1e-6;
    if (k < profile.length && !same) {
      run.push(k);
      continue;
    }
    const kept = c.fine ? run : corners(profile, run, 0.45);
    if (kept.length > 1)
      c.b.shell(
        kept.map((j) => ring(profile[j])),
        tone(hex, kept)!,
        { glow: tone(o.glow, kept) },
      );
    run = [k];
  }
}
/** The points of a line that it cannot do without: what is left of it is nowhere further off than this. */
function corners(line: number[][], run: number[], slack: number): number[] {
  if (run.length < 3) return run;
  const [a, b] = [line[run[0]], line[run[run.length - 1]]],
    d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0,
    most = slack;
  for (let i = 1; i < run.length - 1; i++) {
    const p = line[run[i]],
      off = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / d;
    if (off > most) [far, most] = [i, off];
  }
  return far
    ? [...corners(line, run.slice(0, far + 1), slack), ...corners(line, run.slice(far), slack).slice(1)]
    : [run[0], run[run.length - 1]];
}
/** A pipe through points, with closed ends. */
export function pipe(
  c: Ctx,
  points: Vec3[],
  r: number | number[],
  hex: number | ((k: number) => number),
  n = c.fine ? 8 : 4,
  glow = 0,
) {
  const p = points.map(vec),
    way = p.map((_, i) =>
      p[Math.min(p.length - 1, i + 1)]
        .clone()
        .sub(p[Math.max(0, i - 1)])
        .normalize(),
    );
  let { u } = frame(way[0].toArray() as Vec3);
  const rings = p.map((q, i) => {
    // Carried along, so that the pipe does not twist.
    u = u.clone().addScaledVector(way[i], -u.dot(way[i])).normalize();
    const v = way[i].clone().cross(u),
      size = Array.isArray(r) ? r[i] : r;
    return Array.from({ length: n }, (_, k): Vec3 => {
      const t = (k * 2 * Math.PI) / n;
      return q
        .clone()
        .addScaledVector(u, size * Math.cos(t))
        .addScaledVector(v, size * Math.sin(t))
        .toArray() as Vec3;
    });
  });
  const end = (i: number) => rings[i].map(() => points[i]);
  c.b.shell([end(0), rings[0]], typeof hex === 'number' ? hex : hex(0), { glow });
  c.b.shell(rings, typeof hex === 'number' ? hex : (j) => hex(j), { glow });
  c.b.shell([rings[rings.length - 1], end(points.length - 1)], typeof hex === 'number' ? hex : hex(points.length - 2), {
    glow,
  });
}

/** A sheet of points, turned so that its face looks the way that is given. */
export function sheet(c: Ctx, rows: Vec3[][], out: Vec3, hex: number, glow = 0) {
  const j = (rows.length - 1) >> 1,
    i = (rows[0].length - 1) >> 1,
    a = vec(rows[j][i]);
  const n = vec(rows[j][i + 1])
    .sub(a)
    .cross(vec(rows[j + 1][i]).sub(a));
  if (n.lengthSq() < 1e-12)
    n.copy(
      vec(rows[j + 1][i + 1])
        .sub(a)
        .cross(vec(rows[j + 1][i]).sub(a)),
    );
  c.b.patch(n.dot(vec(out)) < 0 ? rows.map((r) => [...r].reverse()) : rows, hex, glow);
}

/** Closes the end of a part. The caps of `surfaces` all look forward, so one at a stern is inside out. */
export function lid(c: Ctx, ring: Vec3[], out: Vec3, hex: number, glow = 0) {
  const a = vec(ring[0]),
    n = new Vector3();
  for (let i = 1; i + 1 < ring.length; i++)
    n.add(
      vec(ring[i])
        .sub(a)
        .cross(vec(ring[i + 1]).sub(a)),
    );
  const r = n.dot(vec(out)) < 0 ? [...ring].reverse() : ring;
  for (let i = 1; i < r.length - 1; i += 2) c.b.quad(r[0], r[i], r[i + 1], r[(i + 2) % r.length], hex, glow);
}
/** A block along the keel with every edge rounded, and closed at both ends. That of `surfaces` is open astern. */
export function rounded(
  c: Ctx,
  x: number,
  y: number,
  z: number,
  l: number,
  w: number,
  h: number,
  hex: number,
  o: { n?: number; bevel?: number } = {},
) {
  const e = Math.min(o.bevel ?? Math.min(w, h) * 0.3, l * 0.4),
    knot = (at: number, inset: number) => [at, w / 2 - inset, h / 2 - inset, inset - h / 2, 4.5];
  const { rings } = body(
    c.b,
    [knot(x - l / 2, e), knot(x - l / 2 + e, 0), knot(x + l / 2 - e, 0), knot(x + l / 2, e)],
    hex,
    { y, z, n: o.n ?? 12, step: 99, capFore: hex },
  );
  lid(c, rings[0], [-1, 0, 0], hex);
}
/** Four small bells on a foot, one to each side: what turns her. */
export function jets(c: Ctx, place: Place, size: number) {
  raised(c, place, size * 1.5, size * 1.5, size * 0.5, paint.pale, { bevel: size * 0.3, rim: paint.shaded });
  const n = c.fine ? 8 : 5;
  for (let q = 0; q < 4; q++) {
    const way = turned(place, q),
      ring = (r: number, out: number): Vec3[] =>
        Array.from({ length: n + 1 }, (_, i) =>
          way(r * Math.cos((i * 2 * Math.PI) / n), out, size * 0.42 - r * Math.sin((i * 2 * Math.PI) / n)),
        );
    c.b.patch([ring(size * 0.16, size * 0.55), ring(size * 0.3, size * 1.02)], paint.belt);
    c.b.patch([ring(size * 0.27, size), ring(0.01, size * 0.7)], paint.tar);
  }
}

/** A spot of a place: across, and up. */
export type Spot = [a: number, u: number];
const steps = (long: number, cell: number) => Math.max(1, Math.ceil(Math.abs(long) / cell - 1e-6));
/** Paint between four corners of a place, in cells that are small enough to follow the skin. */
export function decal(
  c: Ctx,
  place: Place,
  [p, q, r, s]: [Spot, Spot, Spot, Spot],
  hex: number,
  o: { n?: number; glow?: number; lift?: number; cell?: number } = {},
) {
  const cell = (o.cell ?? 2.6) * (c.fine ? 1 : 3),
    long = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nu = steps(Math.max(long(p, q), long(s, r)), cell),
    nv = steps(Math.max(long(p, s), long(q, r)), cell);
  const number = o.n ?? 1,
    lift = o.lift ?? 0.05 + 0.05 * number;
  const rows = Array.from({ length: nv + 1 }, (_, j) =>
    Array.from({ length: nu + 1 }, (_, i) => {
      const [t, v] = [i / nu, j / nv];
      const on = (k: 0 | 1) => (p[k] * (1 - t) + q[k] * t) * (1 - v) + (s[k] * (1 - t) + r[k] * t) * v;
      return place(on(0), on(1), lift);
    }),
  );
  const mid = place((p[0] + r[0]) / 2, (p[1] + r[1]) / 2, 0),
    out = vec(place((p[0] + r[0]) / 2, (p[1] + r[1]) / 2, 1)).sub(vec(mid));
  sheet(c, rows, out.toArray() as Vec3, hex, o.glow ?? coat(number));
}
/** The same as an upright patch about the middle of a place. */
export const block = (c: Ctx, place: Place, w: number, h: number, hex: number, o: Parameters<typeof decal>[4] = {}) =>
  decal(
    c,
    place,
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    hex,
    o,
  );
/** A line of paint through spots, so wide. A closed one comes back to its start. */
export function scribe(
  c: Ctx,
  place: Place,
  spots: Spot[],
  wide: number,
  hex: number,
  o: { n?: number; glow?: number; lift?: number; closed?: boolean; cell?: number } = {},
) {
  const n = spots.length,
    way = (i: number, j: number): Spot => {
      const [a, b] = [spots[(i + n) % n], spots[(j + n) % n]],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    };
  // Where two runs meet, the corner is cut along the middle.
  const edge = (i: number): [Spot, Spot] => {
    const before = i || o.closed ? way(i - 1, i) : way(0, 1),
      after = i < n - 1 || o.closed ? way(i, i + 1) : way(n - 2, n - 1);
    const m: Spot = [-(before[1] + after[1]), before[0] + after[0]],
      d = Math.hypot(...m) || 1,
      half = wide / 2 / Math.max(0.35, (m[0] * -before[1] + m[1] * before[0]) / d);
    const [x, y] = spots[i],
      [dx, dy] = [(m[0] / d) * half, (m[1] / d) * half];
    return [
      [x + dx, y + dy],
      [x - dx, y - dy],
    ];
  };
  for (let i = 0; i < (o.closed ? n : n - 1); i++) {
    const [a, b] = [edge(i), edge((i + 1) % n)];
    decal(c, place, [a[1], b[1], b[0], a[0]], hex, { cell: 3.4, ...o });
  }
}
/** The outline of a door, with its corners cut. */
export const door = (w: number, h: number, cut = Math.min(w, h) * 0.18): Spot[] => [
  [-w / 2 + cut, -h / 2],
  [w / 2 - cut, -h / 2],
  [w / 2, -h / 2 + cut],
  [w / 2, h / 2 - cut],
  [w / 2 - cut, h / 2],
  [-w / 2 + cut, h / 2],
  [-w / 2, h / 2 - cut],
  [-w / 2, -h / 2 + cut],
];
/** A seam between two plates. */
export const seam = (c: Ctx, place: Place, spots: Spot[], closed = true, wide = 0.34) =>
  c.fine && scribe(c, place, spots, wide, paint.belt, { closed });
/** A word in the Navy's square capitals that bends with the skin under it. The kit has one for flat sides. */
export function word(c: Ctx, text: string, size: number, place: Place, hex: number, n = 3, lift?: number) {
  const cell = size / 5;
  [...text].forEach((letter, i) => {
    const x0 = ((i - (text.length - 1) / 2) * 4 - 1.5) * cell;
    for (const [col, row, w, h] of font[letter] ? strokes(font[letter]) : [])
      decal(
        c,
        place,
        [
          [x0 + col * cell, (2.5 - row - h) * cell],
          [x0 + (col + w) * cell, (2.5 - row - h) * cell],
          [x0 + (col + w) * cell, (2.5 - row) * cell],
          [x0 + col * cell, (2.5 - row) * cell],
        ],
        hex,
        { n, lift, cell: 2 },
      );
  });
}
/** A small bell that stands in the skin: a rim, and a dark throat. */
export function nostril(c: Ctx, place: Place, r: number) {
  const n = c.fine ? 10 : 6,
    ring = (k: number, l: number): Vec3[] =>
      Array.from({ length: n + 1 }, (_, i) =>
        place(r * k * Math.cos((i * 2 * Math.PI) / n), r * k * Math.sin((i * 2 * Math.PI) / n), l),
      );
  c.b.patch([ring(1.5, 0), ring(1.12, 0.34 * r), ring(0.94, 0.34 * r)], paint.shaded);
  c.b.patch([ring(0.94, 0.34 * r), ring(0.5, 0.12), ring(0.01, 0.1)], paint.tar);
}
/** A strip that glows faintly, by which another pilot sees in the dark how she lies. */
export const nightStrip = (c: Ctx, place: Place, w: number, h: number) => {
  block(c, place, w + 0.7, h + 0.7, paint.shaded, { n: 1 });
  block(c, place, w, h, 0xcfe08a, { n: 2, glow: 0.75 });
};
