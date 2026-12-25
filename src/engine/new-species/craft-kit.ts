import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import type { Pen, Span } from '../fitting/shapes';
import { ease, stops, U } from '../hull-kit';
import { block, paint, place, shift, wall, type Place } from './us-kit';

// What the smooth small craft of the United Systems are drawn from. They fly
// in air, so they have rounded bodies and real wings and none of the bark.
// Lengths are in metres, and a station is counted from the bow.

/** A craft being built. `m` and the pen draw in metres from her middle. `b`
 * draws in hull units, for the pieces of the big ships' kit. */
export function yard(metres: number) {
  const m = new HullBuilder(),
    b = new HullBuilder(),
    k = 400 / metres;
  const pen: Pen = { b: m, detail: 'near', near: true, steps: 20 };
  return {
    metres,
    m,
    b,
    k,
    pen,
    /** A station as a place along the keel. */
    x: (s: number) => metres / 2 - s,
    done(): BufferGeometry {
      const pieces = [m.geometry().scale(k, k, k), b.geometry()].filter((piece) => piece.index!.count);
      return mergeGeometries(pieces);
    },
  };
}
export type Yard = ReturnType<typeof yard>;

/** A flat end for a ring of any number of points. */
export function lid(b: HullBuilder, ring: Vec3[], tint: number, glow = 0) {
  for (let i = 1; i < ring.length - 1; i += 2)
    b.quad(ring[0], ring[i], ring[i + 1], ring[Math.min(i + 2, ring.length - 1)], tint, glow);
}

// ── Bodies ──────────────────────────────────────────────────────────────

/** One section of a body: station, half beam, crown, keel, height of the
 * widest line, how square it is (2 is an ellipse, 8 nearly a box), and how
 * far each metre of height leans the section forward. */
export type Cut = [s: number, half: number, crown: number, keel: number, waist: number, square: number, rake: number];
export type Body = {
  cuts: Cut[];
  y: number;
  /** A point of the skin. The turn runs 0 at the port side, a quarter at the crown, three quarters at the keel. */
  point(s: number, turn: number): Vec3;
  /** The same as a place of the big ships' kit, lifted so many metres off the skin. */
  spot(s: number, turn: number, lift?: number): Place;
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const toward = (a: Vec3, b: Vec3): Vec3 => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d];
};
export function body(yard: Yard, cuts: Cut[], y = 0): Body {
  const point = (s: number, turn: number): Vec3 => {
    const [, half, crown, keel, waist, square, rake] = ease(cuts, s);
    const a = turn * Math.PI * 2,
      [c, d] = [Math.cos(a), Math.sin(a)].map((v) => Math.sign(v) * Math.abs(v) ** (2 / square)),
      z = d * (d > 0 ? crown - waist : waist - keel);
    return [yard.x(s) + rake * z, y + half * c, waist + z];
  };
  return {
    cuts,
    y,
    point,
    spot(s, turn, lift = 0) {
      const f = toward(point(s + 0.02, turn), point(s - 0.02, turn)),
        round = toward(point(s, turn - 0.004), point(s, turn + 0.004)),
        u = cross(round, f),
        o = point(s, turn).map((v, i) => (v + u[i] * lift) * yard.k) as Vec3;
      return { o, f, l: cross(u, f), u };
    },
  };
}
type Skin = {
  from?: number;
  to?: number;
  n?: number;
  step?: number;
  /** Stations of the joints between panels: a thin dark line right round. */
  seams?: number[];
  seam?: number;
  /** Paint of the flat ends. Leave it out for an open end. */
  bow?: number;
  tail?: number;
};
// Two stations close together, so a joint is a line and not a band.
const lined = (marks: number[], seams: number[], wide: number) =>
  [...marks, ...seams.flatMap((s) => [s - wide / 2, s + wide / 2])]
    .filter((s) => s >= marks[0] && s <= marks.at(-1)!)
    .sort((a, b) => a - b);
/** Lay the skin of a body. The paint may depend on the station and the turn. */
export function lay({ m }: Yard, form: Body, tone: number | ((s: number, turn: number) => number), o: Skin = {}) {
  const { from = form.cuts[0][0], to = form.cuts.at(-1)![0], n = 40, seams = [], seam = 0.03 } = o;
  const marks = lined(stops(form.cuts, o.step ?? 0.4, from, to), seams, seam);
  const rings = marks.map((s) => Array.from({ length: n }, (_, i) => form.point(s, i / n)));
  const color = typeof tone === 'number' ? () => tone : tone;
  m.shell(rings, (j, i) => {
    const s = (marks[j] + marks[j + 1]) / 2;
    return seams.some((v) => Math.abs(v - s) < seam * 0.4) ? paint.recess : color(s, (i + 0.5) / n);
  });
  if (o.bow !== undefined) lid(m, rings[0], o.bow);
  if (o.tail !== undefined) lid(m, rings.at(-1)!, o.tail);
}
/** A band laid just off the skin of a body, between two stations and two turns: glass, a painted stripe or a lamp. */
export function strip(
  { m }: Yard,
  form: Body,
  [s0, s1]: Span,
  [t0, t1]: Span,
  tint: number,
  { lift = 0.015, glow = 0, along = 0.35 }: { lift?: number; glow?: number; along?: number } = {},
) {
  const rows = Math.max(1, Math.ceil((s1 - s0) / along)),
    across = Math.max(2, Math.ceil(Math.abs(t1 - t0) / 0.02));
  const spots = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: across + 1 }, (_, i) => {
      const s = s0 + ((s1 - s0) * j) / rows,
        turn = t0 + ((t1 - t0) * i) / across,
        p = form.point(s, turn),
        a = form.point(s, turn - 0.004),
        c = form.point(s, turn + 0.004),
        d = Math.hypot(c[1] - a[1], c[2] - a[2]) || 1;
      return [p[0], p[1] + ((c[2] - a[2]) / d) * lift, p[2] - ((c[1] - a[1]) / d) * lift] as Vec3;
    }),
  );
  m.patch(spots, tint, glow);
}
/** The mouth of a duct in the front of a body: a lip, and dark walls that narrow into it. */
export function intake({ m }: Yard, form: Body, deep: number, lip: number, n = 40) {
  const s = form.cuts[0][0],
    rim = Array.from({ length: n }, (_, i) => form.point(s, i / n)),
    middle = rim.reduce((sum, p) => sum.map((v, k) => v + p[k] / n) as Vec3, [0, 0, 0] as Vec3);
  const ring = (back: number, k: number) =>
    rim.map((p) => p.map((v, i) => (i ? middle[i] + (v - middle[i]) * k : v - back)) as Vec3);
  m.shell([rim, ring(-lip * 0.5, 1 - lip * 0.6), ring(0, 1 - lip * 1.4)], paint.pale);
  m.shell([ring(0, 1 - lip * 1.4), ring(deep, 0.72)], paint.recess);
  lid(m, ring(deep, 0.72), 0x0c1118);
}

// ── Wings ───────────────────────────────────────────────────────────────

/** One rib: how far out it is, its leading and trailing stations, its thickness, and its y and z. */
export type Rib = [out: number, lead: number, trail: number, thick: number, y: number, z: number];
// Half the thickness of a wing section along its chord, 0.5 at the thickest.
const camber = (c: number) =>
  5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1015 * c ** 4);
/** A smooth wing or fin through its ribs, with its own hinge line and joints. */
export function wing(
  { m, x }: Yard,
  ribs: Rib[],
  up: Vec3,
  tone: (out: number, chord: number, top: boolean) => number,
  o: { step?: number; hinge?: number; seams?: number[]; seam?: number } = {},
) {
  const { hinge = 0.76, seams = [], seam = 0.03 } = o;
  const marks = lined(stops(ribs, o.step ?? 0.35), seams, seam);
  const chord = [0, 0.012, 0.05, 0.11, 0.2, 0.32, 0.46, 0.6, hinge - 0.004, hinge + 0.004, 0.88, 0.97, 1];
  const last = chord.length - 1;
  const rings = marks.map((out) => {
    const [, lead, trail, thick, y, z] = ease(ribs, out);
    const spot = (c: number, side: number): Vec3 => {
      const t = side * camber(c) * thick;
      return [x(lead + (trail - lead) * c) + up[0] * t, y + up[1] * t, z + up[2] * t];
    };
    return [...chord.map((c) => spot(c, 1)), ...chord.slice(1).reverse().map((c) => spot(c, -1))]; // prettier-ignore
  });
  m.shell(rings, (j, i) => {
    const out = (marks[j] + marks[j + 1]) / 2,
      top = i < last,
      at = Math.min(last - 1, top ? i : rings[0].length - 1 - i),
      c = i === last ? 1 : (chord[at] + chord[at + 1]) / 2;
    if (seams.some((v) => Math.abs(v - out) < seam * 0.4) || Math.abs(c - hinge) < 0.003) return paint.recess;
    return tone(out, c, top);
  });
  for (const end of [rings[0], rings.at(-1)!]) lid(m, end, tone(marks[0], 0.5, true));
}

// ── Engines ─────────────────────────────────────────────────────────────

/** A round nozzle that fires aft, with its lip at a station. The petals are ribs on its outside. */
export function nozzle(
  { m, x }: Yard,
  s: number,
  y: number,
  z: number,
  r: number,
  long: number,
  { petals = 14, tint = paint.deep }: { petals?: number; tint?: number } = {},
) {
  const turn = (profile: Span[], shade: number, glow = 0) => m.lathe(x(s), y, z, profile, shade, glow, 'x', 28);
  turn([[r * 1.12, long], [r * 1.14, long * 0.62], [r * 1.04, long * 0.2], [r, 0]], tint); // prettier-ignore
  turn([[r, 0], [r * 0.93, 0]], paint.pale); // prettier-ignore
  turn([[r * 0.93, 0], [r * 0.84, long * 0.4], [r * 0.76, long * 0.62]], paint.recess); // prettier-ignore
  turn([[r * 0.76, long * 0.62], [r * 0.5, long * 0.66]], paint.drive, 0.8); // prettier-ignore
  turn([[r * 0.5, long * 0.66], [r * 0.26, long * 0.68]], paint.drive, 1.7); // prettier-ignore
  turn([[r * 0.26, long * 0.68], [0, long * 0.7]], paint.core, 2.4); // prettier-ignore
  for (let i = 0; i < petals; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / petals,
      half = (Math.PI / petals) * 0.86;
    const row = (at: number, k: number) =>
      [-1, -0.4, 0.4, 1].map((e): Vec3 => {
        const reach = r * k * (Math.abs(e) === 1 ? 1 : 1.035);
        return [x(s) + at * long, y + reach * Math.cos(a + e * half), z + reach * Math.sin(a + e * half)];
      });
    m.patch([row(0.66, 1.145), row(0.3, 1.1), row(0.04, 1.025)], i % 5 === 2 ? paint.weathered : paint.plate);
  }
}

// ── Small things ────────────────────────────────────────────────────────

/** Metres to thousandths of the ship, for the pieces of the big ships' kit. */
export const thousandths = (yard: Yard, v: number) => (v * yard.k) / U;
/** A place on a wall, at a station, a y and a height. */
export const upon = (yard: Yard, s: number, y: number, z: number, out: Vec3) =>
  wall(thousandths(yard, s), thousandths(yard, y), thousandths(yard, z), out);
/** The same on a deck or a plate, and the way ahead is the bow. */
export const upright = (yard: Yard, s: number, y: number, z: number, out: Vec3) =>
  place(thousandths(yard, s), thousandths(yard, y), thousandths(yard, z), out);
export const moved = (yard: Yard, p: Place, ahead: number, left: number, out = 0) =>
  shift(p, thousandths(yard, ahead), thousandths(yard, left), thousandths(yard, out));
/** A panel on a place, so long and so wide, from one height over the skin to another. */
export function panel(
  yard: Yard,
  p: Place,
  long: number,
  wide: number,
  [low, high]: Span,
  tint: number,
  { round = 0, bevel = 0, glow = 0 } = {},
) {
  const [l, w] = [long, wide].map((v) => thousandths(yard, v / 2));
  block(yard.b, p, [-l, l], [-w, w], [thousandths(yard, low), thousandths(yard, high)], tint, {
    round: thousandths(yard, round),
    bevel: thousandths(yard, bevel),
    glow,
  });
}
