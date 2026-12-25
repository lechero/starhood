import { Color, type BufferGeometry } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, strand, type HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';

// ---- Bones, muscles and gear, shared by all who stand on two legs.

export const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1);
export const between = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, sub(b, a), t);
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Vec3): Vec3 => add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));
// The part of a that is square to the unit vector b.
const square = (a: Vec3, b: Vec3) => unit(add(a, b, -dot(a, b)));

// A place to build in: its middle, and the ways that are front, left and up.
export type Frame = { at: Vec3; x: Vec3; y: Vec3; z: Vec3 };
const axes = ([r, p, w]: Vec3): [Vec3, Vec3, Vec3] => {
  const [cr, sr, cp, sp, cy, sy] = [Math.cos(r), Math.sin(r), Math.cos(p), Math.sin(p), Math.cos(w), Math.sin(w)];
  return [
    [cy * cp, sy * cp, -sp],
    [cy * sp * sr - sy * cr, sy * sp * sr + cy * cr, cp * sr],
    [cy * sp * cr + sy * sr, sy * sp * cr - cy * sr, cp * cr],
  ];
};
const angles = (x: Vec3, y: Vec3, z: Vec3): Vec3 => [
  Math.atan2(y[2], z[2]),
  Math.asin(Math.max(-1, Math.min(1, -x[2]))),
  Math.atan2(x[1], x[0]),
];
export function frame(at: Vec3, turn: Vec3 = [0, 0, 0]): Frame {
  const [x, y, z] = axes(turn);
  return { at, x, y, z };
}
// A frame that looks along `out`, with its top as near to `up` as it can be.
export function facing(at: Vec3, out: Vec3, up: Vec3 = [0, 0, 1]): Frame {
  const x = unit(out),
    z = square(up, x);
  return { at, x, y: cross(z, x), z };
}
export const way = (f: Frame, d: Vec3): Vec3 => add(add(add([0, 0, 0], f.x, d[0]), f.y, d[1]), f.z, d[2]);
export const spotOn = (f: Frame, p: Vec3): Vec3 => add(f.at, way(f, p));
// The way back: a point of the world as the frame sees it.
export const within = (f: Frame, p: Vec3, size = 1): Vec3 => {
  const d = sub(p, f.at);
  return [dot(d, f.x) / size, dot(d, f.y) / size, dot(d, f.z) / size];
};
export const inside = (f: Frame, g: Frame): Frame => ({ at: spotOn(f, g.at), x: way(f, g.x), y: way(f, g.y), z: way(f, g.z) });
const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
export const mirror = (f: Frame): Frame => ({ at: flip(f.at), x: flip(f.x), y: flip(f.y), z: flip(f.z) });
// Lumps built round the origin, moved into a frame and made larger or smaller.
export const pose = (f: Frame, lumps: Lump[], size = 1): Lump[] =>
  lumps.map((l) => {
    const big = (p: Vec3): Vec3 => [p[0] * size, p[1] * size, p[2] * size];
    const out = { ...l, a: spotOn(f, big(l.a)), k: (l.k ?? 0.03) * size };
    if (l.b) out.b = spotOn(f, big(l.b));
    if (l.ra) out.ra = l.ra * size;
    if (l.rb) out.rb = l.rb * size;
    if (l.size) {
      const [x, y, z] = axes(l.turn ?? [0, 0, 0]).map((d) => way(f, d));
      out.size = big(l.size);
      out.turn = angles(x, y, z);
    }
    return out;
  });

export type Rest = Omit<Lump, 'a' | 'b' | 'ra' | 'rb' | 'size' | 'turn'>;
// An egg from a to b, so wide across and so deep toward `face`.
export function muscle(a: Vec3, b: Vec3, wide: number, deep: number, face: Vec3, rest: Rest): Lump {
  const z = unit(sub(b, a)),
    x = square(face, z);
  return { ...rest, a: between(a, b, 0.5), size: [deep, wide, Math.hypot(...sub(b, a)) / 2], turn: angles(x, cross(z, x), z) };
}
// A flat egg whose thin side looks along `out`: thick, wide and tall.
export function slab(at: Vec3, out: Vec3, up: Vec3, size: Vec3, rest: Rest): Lump {
  const f = facing(at, out, up);
  return { ...rest, a: at, size, turn: angles(f.x, f.y, f.z) };
}
// A place on a limb from a to b, so far off its bone on the side that faces
// `out`. Its up runs back along the limb.
export const onLimb = (a: Vec3, b: Vec3, t: number, out: Vec3, off: number): Frame => {
  const z = unit(sub(a, b)),
    x = square(out, z);
  return { at: add(between(a, b, t), x, off), x, y: cross(z, x), z };
};
// Where the elbow or the knee must be between two ends.
export function bend(a: Vec3, c: Vec3, upper: number, lower: number, toward: Vec3): Vec3 {
  const d = sub(c, a),
    long = Math.min(Math.hypot(...d), (upper + lower) * 0.999),
    u = unit(d),
    s = (upper * upper - lower * lower + long * long) / (2 * long);
  return add(add(a, u, s), square(toward, u), Math.sqrt(Math.max(0, upper * upper - s * s)));
}

// The muscles of an arm. `out` points away from the body at the shoulder.
export function arm(s: Vec3, e: Vec3, w: Vec3, out: Vec3, r: number, rest: Rest): Lump[] {
  const down = unit(sub(e, s)),
    fore = unit(sub(w, e)),
    f = square(fore, down),
    o = square(out, down),
    q = square(o, fore),
    n = cross(fore, q);
  const on = (t: number, front: number, side: number) => add(add(between(s, e, t), f, front * r), o, side * r);
  const low = (t: number, side: number, back: number) => add(add(between(e, w, t), q, side * r), n, back * r);
  const m = { k: 0.02, ...rest };
  return [
    { ...m, a: s, b: e, ra: 0.046 * r, rb: 0.037 * r },
    { ...m, a: e, b: w, ra: 0.036 * r, rb: 0.026 * r },
    muscle(on(-0.12, 0.004, 0.012), on(0.52, 0.0, 0.03), 0.056 * r, 0.042 * r, o, m),
    muscle(on(0.16, 0.026, 0), on(0.98, 0.02, 0), 0.036 * r, 0.036 * r, f, m),
    muscle(on(0.08, -0.024, 0.008), on(0.86, -0.028, 0.004), 0.044 * r, 0.034 * r, f, m),
    { ...m, a: on(1, -0.012, 0), ra: 0.031 * r, k: 0.015 },
    muscle(low(-0.16, 0.014, 0), low(0.66, 0.012, 0), 0.032 * r, 0.03 * r, q, m),
    muscle(low(-0.02, -0.014, 0.008), low(0.7, -0.008, 0), 0.034 * r, 0.026 * r, q, m),
  ];
}
// The muscles of a leg. `front` is the way the kneecap looks.
export function leg(h: Vec3, k: Vec3, a: Vec3, front: Vec3, out: Vec3, r: number, rest: Rest): Lump[] {
  const down = unit(sub(k, h)),
    shin = unit(sub(a, k));
  const f = square(front, down),
    o = square(out, down),
    g = square(front, shin),
    q = square(out, shin);
  const on = (t: number, fr: number, side: number) => add(add(between(h, k, t), f, fr * r), o, side * r);
  const low = (t: number, fr: number, side: number) => add(add(between(k, a, t), g, fr * r), q, side * r);
  const m = { k: 0.025, ...rest };
  return [
    { ...m, a: h, b: k, ra: 0.074 * r, rb: 0.048 * r },
    { ...m, a: k, b: a, ra: 0.046 * r, rb: 0.033 * r },
    muscle(on(0, 0.03, 0.006), on(0.95, 0.022, 0), 0.056 * r, 0.05 * r, f, m),
    muscle(on(0.1, 0.012, 0.038), on(0.98, 0.012, 0.022), 0.05 * r, 0.04 * r, o, m),
    muscle(on(0.48, 0.022, -0.028), on(1.0, 0.016, -0.026), 0.036 * r, 0.034 * r, f, m),
    muscle(on(0.05, -0.034, 0), on(0.96, -0.026, 0), 0.06 * r, 0.046 * r, f, m),
    muscle(on(-0.02, 0, -0.03), on(0.62, 0, -0.026), 0.055 * r, 0.05 * r, f, m),
    { ...m, a: low(0, 0.026, 0), ra: 0.036 * r, k: 0.018 },
    muscle(low(-0.02, -0.024, -0.02), low(0.6, -0.022, -0.014), 0.034 * r, 0.044 * r, g, m),
    muscle(low(0, -0.022, 0.02), low(0.54, -0.02, 0.014), 0.034 * r, 0.042 * r, g, m),
    muscle(low(0.02, 0.016, 0.004), low(0.95, 0.008, 0), 0.026 * r, 0.026 * r, g, m),
  ];
}

// Cloth that bunches round a limb between two points on its way from a to b.
export function bunch(a: Vec3, b: Vec3, from: number, to: number, r: number, n: number, seed: number, rest: Rest): Lump[] {
  const roll = dice(seed),
    axis = unit(sub(b, a)),
    [u, v] = [square([0.3, 1, 0.2], axis), cross(axis, square([0.3, 1, 0.2], axis))];
  return Array.from({ length: n }, (_, i) => {
    const t = from + ((to - from) * (i + 0.3 * roll())) / Math.max(1, n - 1),
      lean = 0.55 * (i % 2 ? 1 : -1) * (0.6 + 0.6 * roll()),
      twist = 2.4 * (roll() - 0.5);
    const out = add(add(axis, u, lean * Math.cos(twist)), v, lean * Math.sin(twist));
    return slab(add(between(a, b, t), v, r * 0.12 * (roll() - 0.5)), out, u, [r * 0.15, r * (1.05 + 0.09 * roll()), r * (1.05 + 0.09 * roll())], { k: r * 0.4, ...rest });
  });
}

export type HandShape = {
  wrist: Vec3;
  // From the wrist to the knuckles, and the way the palm looks.
  along: Vec3;
  palm: Vec3;
  left: boolean;
  // Length and half-width of the palm, length of a finger and its radius.
  long: number;
  wide: number;
  finger: number;
  thick: number;
  // One row for each finger from the forefinger on: the bend at each joint.
  curl: [number, number, number][];
  spread?: number;
  // The two bones of the thumb, each as [along, out to the side, palm].
  thumb: [Vec3, Vec3];
};
export type Tip = { at: Vec3; along: Vec3; palm: Vec3; r: number };
// A hand with as many fingers as there are curls, and where each finger ends.
export function hand(h: HandShape, rest: Rest): { lumps: Lump[]; tips: Tip[] } {
  const A = unit(h.along),
    P = square(h.palm, A),
    S = add([0, 0, 0], cross(A, P), h.left ? -1 : 1);
  const on = (a: number, s: number, p: number) => add(add(add(h.wrist, A, a), S, s), P, p);
  const { long, wide, thick } = h,
    n = h.curl.length,
    m = { k: thick * 0.9, ...rest },
    lumps: Lump[] = [],
    tips: Tip[] = [];
  lumps.push(
    slab(on(long * 0.5, 0, 0), P, A, [thick * 1.25, wide * 0.92, long * 0.62], m),
    muscle(on(0, wide * 0.4, thick * 0.6), on(long * 0.75, wide * 0.75, thick * 0.9), thick * 1.3, thick * 1.35, P, m),
    muscle(on(0, -wide * 0.55, thick * 0.4), on(long * 0.8, -wide * 0.7, thick * 0.4), thick * 1.1, thick * 1.2, P, m),
  );
  h.curl.forEach((bends, i) => {
    const across = n > 1 ? 1 - (2 * i) / (n - 1) : 0,
      reach = h.finger * (1 - 0.13 * Math.abs(i - (n - 1) * 0.4) * (4 / n)),
      fan = across * (h.spread ?? 0.08);
    let at = on(long * (1 - 0.06 * Math.abs(across)), across * (wide - thick), 0);
    lumps.push({ ...m, a: on(long * 0.15, across * wide * 0.4, -thick * 0.35), b: add(at, P, -thick * 0.25), ra: thick * 0.8, rb: thick * 1.05 });
    let angle = 0,
      along = A,
      palm = P;
    const F = unit(add(A, S, fan));
    [0.46, 0.31, 0.23].forEach((part, j) => {
      angle += bends[j];
      along = add(add([0, 0, 0], F, Math.cos(angle)), P, Math.sin(angle));
      palm = add(add([0, 0, 0], P, Math.cos(angle)), F, -Math.sin(angle));
      const next = add(at, along, reach * part),
        r = thick * (1 - 0.1 * j);
      lumps.push({ ...m, a: at, ra: r * 1.08, k: thick * 0.4 }, { ...m, a: at, b: next, ra: r * 0.95, rb: r * 0.86, k: thick * 0.4 });
      at = next;
    });
    tips.push({ at, along, palm, r: thick * 0.7 });
  });
  const [t0, t1] = h.thumb.map((d) => unit(add(add(add([0, 0, 0], A, d[0]), S, d[1]), P, d[2])));
  const root = on(long * 0.22, wide * 0.6, thick * 0.5),
    joint = add(root, t0, h.finger * 0.52),
    end = add(joint, t1, h.finger * 0.36);
  lumps.push(
    { ...m, a: root, b: joint, ra: thick * 1.35, rb: thick * 1.02 },
    { ...m, a: joint, b: end, ra: thick * 1.08, rb: thick * 0.85, k: thick * 0.4 },
  );
  tips.unshift({ at: end, along: t1, palm: P, r: thick * 0.75 });
  return { lumps, tips };
}

// ---- Thin and hard things, for `extras`.

// Numbers from 0 to 1 that come out the same every time.
export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const tint = (hex: number, f: number) => new Color(hex).multiplyScalar(f).getHex();
export const blend = (a: number, b: number, t: number) => new Color(a).lerp(new Color(b), Math.max(0, Math.min(1, t))).getHex();

export type Leaf = { along: Vec3; long: number; wide: number; lift: number; paint: number; shape?: number[][] };
export const tuft = [[0, 0.7, 0], [0.45, 1, 0.55], [1, 0, 1]],
  scale = [[0, 0.85, 0], [0.55, 1, 0.9], [1, 0.3, 1]];
// A coat of small leaves on clay: scales, or tufts of fur. There is one leaf
// for every point of the mesh handed in, so its grid sets how close they lie.
// `stir` metres of disorder hide the rows of that grid.
export function coat(
  b: HullBuilder,
  skin: BufferGeometry,
  seed: number,
  stir: number,
  leaf: (p: Vec3, n: Vec3, paint: number, roll: () => number) => Leaf | undefined,
) {
  const { position, normal, color } = skin.attributes,
    roll = dice(seed),
    c = new Color();
  for (let i = 0; i < position.count; i++) {
    const p: Vec3 = [position.getX(i), position.getY(i), position.getZ(i)],
      n: Vec3 = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const l = leaf(p, n, c.setRGB(color.getX(i), color.getY(i), color.getZ(i)).getHex(), roll);
    if (!l) continue;
    const a = square(l.along, n),
      s = cross(a, n),
      q = add(add(p, a, stir * (roll() - 0.5)), s, stir * (roll() - 0.5));
    b.patch(
      (l.shape ?? tuft).map(([t, w, h]) =>
        [-1, 0, 1].map((u) => add(add(add(q, a, t * l.long), s, u * w * l.wide), n, h * l.lift + (u ? 0 : 0.35 * w * l.wide))),
      ),
      l.paint,
    );
  }
}

export type P2 = [number, number];
// More points on each side of an outline, so that a plate can curve.
const finer = (points: P2[], most: number) =>
  points.flatMap(([u, v], i) => {
    const [p, q] = points[(i + 1) % points.length],
      n = Math.max(1, Math.ceil(Math.hypot(p - u, q - v) / most));
    return Array.from({ length: n }, (_, j): P2 => [u + ((p - u) * j) / n, v + ((q - v) * j) / n]);
  });
const wound = (points: P2[], f: Frame) => {
  const area = points.reduce((sum, [u, v], i) => {
    const [p, q] = points[(i + 1) % points.length];
    return sum + u * q - p * v;
  }, 0);
  return area * dot(cross(f.y, f.z), f.x) > 0 ? points : [...points].reverse();
};
export type PlateStyle = {
  paint: number;
  // Paint of the bevelled edge, where armour wears first.
  edge?: number;
  thick?: number;
  bevel?: number;
  // How far the plate falls away at its sides and at its ends, and how much
  // of that comes as two flat sides off a keel down the middle.
  drop?: P2;
  keel?: number;
  // The half-width and half-height at which those falls are reached. A badge
  // that lies on a plate takes the numbers of the plate.
  span?: P2;
  glow?: number;
};
// A curved plate of armour. The outline is [left, up] in metres on the frame,
// and must be plump enough to shrink toward its middle.
export function plate(b: HullBuilder, f: Frame, outline: P2[], o: PlateStyle) {
  const { thick = 0.012, bevel = 0.004, drop = [0, 0], keel = 0 } = o;
  const own = [0, 1].map((i) => Math.max(...outline.map((p) => Math.abs(p[i])))),
    [wide, tall] = o.span ?? own;
  const points = wound(finer(outline, Math.max(...own) / 2.6), f),
    mid = [0, 1].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length);
  const inner = 1 - (1.4 * bevel) / Math.min(...[0, 1].map((i) => Math.max(...points.map((p) => Math.abs(p[i] - mid[i])))));
  const ring = (s: number, h: number) =>
    points.map(([u, v]) => {
      const y = mid[0] + (u - mid[0]) * s,
        z = mid[1] + (v - mid[1]) * s;
      return spotOn(f, [h - drop[0] * (y / wide) ** 2 - drop[1] * (z / tall) ** 2 - keel * Math.abs(y / wide), y, z]);
    });
  b.shell(
    [ring(1, -thick), ring(1, -bevel), ring(1, -bevel), ring(inner, 0), ring(inner, 0), ring(inner * 0.72, 0), ring(inner * 0.38, 0), ring(0, 0)],
    (j) => (j < 3 ? (o.edge ?? o.paint) : o.paint),
    { glow: o.glow },
  );
}
// Both halves of an outline, from the right half given bottom to top.
export const whole = (half: P2[]): P2[] => [...half, ...half.filter((p) => p[0]).reverse().map(([u, v]): P2 => [-u, v])];
export type Band = {
  // Half-axes front and left, and what the top edge adds to both.
  size: P2;
  flare?: number;
  low: number | ((a: number) => number);
  high: number | ((a: number) => number);
  thick: number;
  // Angles from the front, counted to the left. All the way round if absent.
  from?: number;
  to?: number;
  paint: number;
  edge?: number;
  n?: number;
  glow?: number;
};
// A wall round the up axis of a frame: collars, belts and cuffs.
export function band(b: HullBuilder, f: Frame, o: Band) {
  const { from = -Math.PI, to = Math.PI, n = 32, flare = 0, thick: t } = o;
  const value = (v: Band['low'], a: number) => (typeof v === 'number' ? v : v(a));
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n,
      on = (r: number, z: number) => spotOn(f, [(o.size[0] + r) * Math.cos(a), (o.size[1] + r) * Math.sin(a), z]);
    const [z, h] = [value(o.low, a), value(o.high, a)];
    return [on(0, z), on(t, z), on(t + flare, h), on(flare, h)];
  });
  for (let j = 0; j < 4; j++) b.patch(rows.map((r) => [r[(j + 1) % 4], r[j]]), j === 2 ? (o.edge ?? o.paint) : o.paint, o.glow);
  for (const r of [rows[0], rows[n]]) b.quad(r[0], r[1], r[2], r[3], o.edge ?? o.paint);
}
export type Drape = {
  paint: number;
  lining?: number;
  edge?: number;
  // How many folds hang across the cloth, and how deep they are at the hem.
  folds: number;
  depth: number;
  // How far the middle stands out from the straight line between top and hem.
  belly?: number;
  thick?: number;
  rows?: number;
  n?: number;
};
// Points round a frame at one height, from one angle to a smaller one. Angles
// are counted from the front to the left.
export const loop = (f: Frame, [rx, ry]: P2, z: number, from = Math.PI, to = -Math.PI, n = 16): Vec3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return spotOn(f, [rx * Math.cos(a), ry * Math.sin(a), z]);
  });
// Cloth that hangs from one line of points to another. Seen from outside, both
// lines run to the left.
export function drape(b: HullBuilder, top: Vec3[], hem: Vec3[], o: Drape) {
  const { rows = 12, n = 48, thick = 0.007 } = o;
  const spread = (points: Vec3[]) => {
    const fine = curve(points, 8) as Vec3[];
    return Array.from({ length: n + 1 }, (_, i) => {
      const u = (i / n) * (fine.length - 1),
        j = Math.min(fine.length - 2, Math.floor(u));
      return between(fine[j], fine[j + 1], u - j);
    });
  };
  const [a, c] = [spread(top), spread(hem)];
  const side = (off: number) =>
    Array.from({ length: rows + 1 }, (_, j) => {
      const t = j / rows;
      return a.map((p, i) => {
        const [l, r] = [Math.max(0, i - 1), Math.min(n, i + 1)];
        const out = unit(cross(between(sub(a[r], a[l]), sub(c[r], c[l]), 0.5), sub(c[i], p)));
        const u = (i / n) * o.folds * 2 * Math.PI;
        const wave = 0.75 * Math.sin(u + 0.5 * Math.sin(u * 0.37 + 1) + 0.5 * t) + 0.25 * Math.sin(2.3 * u + 2 + t);
        return add(between(p, c[i], t), out, off + wave * o.depth * t ** 0.7 + (o.belly ?? 0) * 4 * t * (1 - t));
      });
    });
  const [front, back] = [side(thick / 2), side(-thick / 2)];
  const turnedOver = (g: Vec3[][]) => g.map((r) => [...r].reverse());
  b.patch(front, o.paint);
  b.patch(turnedOver(back), o.lining ?? o.paint);
  const edge = o.edge ?? o.paint;
  b.patch([back[rows], front[rows]], edge);
  for (const i of [0, n]) b.patch([front.map((r) => r[i]), back.map((r) => r[i])], edge);
}
// A flat block cut to an outline of [front, up], so many metres to each side
// of the frame. Receivers, stocks, magazines, buckles.
export function block(b: HullBuilder, f: Frame, outline: P2[], half: number, bevel: number, paint: number, edge = paint, glow = 0) {
  const side: Frame = { at: f.at, x: f.y, y: f.x, z: f.z };
  const points = wound(outline, side),
    mid = [0, 1].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length);
  const ring = (inset: number, h: number) =>
    points.map(([u, v]) => {
      const d = Math.hypot(u - mid[0], v - mid[1]) || 1,
        s = Math.max(0.02, 1 - (inset * 1.4) / d);
      return spotOn(side, [h, mid[0] + (u - mid[0]) * s, mid[1] + (v - mid[1]) * s]);
    });
  const [w, e] = [half, half - bevel];
  b.shell(
    [ring(9, -w), ring(bevel, -w), ring(bevel, -w), ring(0, -e), ring(0, -e), ring(0, e), ring(0, e), ring(bevel, w), ring(bevel, w), ring(9, w)],
    (j) => (j === 2 || j === 6 ? edge : paint),
    { glow },
  );
}
// A turned part from a to c: [metres along, radius] for each step.
export function rod(b: HullBuilder, a: Vec3, way_: Vec3, profile: P2[], paint: number, o: { n?: number; cap?: number; glow?: number } = {}) {
  const f = facing(a, way_, Math.abs(unit(way_)[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1]),
    n = o.n ?? 12;
  b.skin(
    profile.map(([s, r]) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i * 2 * Math.PI) / n;
        return spotOn(f, [s, r * Math.cos(t), r * Math.sin(t)]);
      }),
    ),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}
// A claw, horn or tooth that curves from `along` toward `hook`.
export function claw(b: HullBuilder, root: Vec3, along: Vec3, hook: Vec3, long: number, r: number, paint: number, o: { flat?: number; bow?: number; n?: number } = {}) {
  const a = unit(along),
    h = square(hook, a),
    bow = o.bow ?? 0.35;
  strand(
    b,
    [-0.15, 0.15, 0.4, 0.65, 0.85, 1].map((t) => add(add(root, a, long * t * (1 - 0.2 * bow * t)), h, long * bow * t * Math.abs(t))),
    [r, r * 0.95, r * 0.78, r * 0.52, r * 0.28, r * 0.04],
    paint,
    { n: o.n ?? 6, flat: o.flat ?? 0.75, up: h },
  );
}
export type Gaze = {
  // Radians from the middle to the rim of the iris, and the pupil's half-angles.
  iris: number;
  pupil: P2;
  // From the rim to the pupil.
  paint: number[];
  dark?: number;
  glow?: number;
};
// The rims of the lids, two smooth cords over the edge of the clay.
export function lids(b: HullBuilder, at: Vec3, r: number, look: Vec3, up: Vec3, o: { wide: number; high: number; low: number; thick: number; upper: number; lower: number }) {
  const f = facing(at, look, up);
  for (const [top, paint] of [[o.high, o.upper], [-o.low, o.lower]]) {
    const line = Array.from({ length: 11 }, (_, i): Vec3 => {
      const t = i / 5 - 1,
        a = o.wide * t,
        e = top * (1 - Math.abs(t) ** 2.4);
      return spotOn(f, [r * Math.cos(a) * Math.cos(e), r * Math.sin(a) * Math.cos(e), r * Math.sin(e)]);
    });
    strand(b, line, line.map((_, i) => o.thick * (1 - 0.6 * Math.abs(i / 5 - 1) ** 2)), paint, { n: 6 });
  }
}
// The iris and the pupil, laid on an eyeball of clay.
export function gaze(b: HullBuilder, at: Vec3, r: number, look: Vec3, up: Vec3, g: Gaze) {
  const f = facing(at, look, up),
    on = (y: number, z: number, h: number): Vec3 => {
      const a = Math.hypot(y, z),
        s = a ? Math.sin(a) / a : 1;
      return spotOn(f, [r * h * Math.cos(a), r * h * y * s, r * h * z * s]);
    };
  const steps = 2 * g.paint.length;
  b.shell(
    Array.from({ length: steps + 1 }, (_, j) =>
      Array.from({ length: 28 }, (_, i) => {
        const t = (i * 2 * Math.PI) / 28,
          a = g.iris * Math.max(1 - j / steps, 0.02);
        return on(a * Math.cos(t), a * Math.sin(t), 1.015 + 0.01 * (j / steps));
      }),
    ),
    (j) => g.paint[j >> 1],
    { glow: g.glow },
  );
  const [w, h] = g.pupil;
  b.patch(
    Array.from({ length: 13 }, (_, j) => {
      const t = -1 + j / 6,
        c = w * (w < h * 0.6 ? 1 - t * t : Math.sqrt(1 - t * t));
      return [-1, -0.5, 0, 0.5, 1].map((u) => on(u * c, t * h, 1.04));
    }),
    g.dark ?? 0x050506,
  );
}

// ---- A soldier of the Merry Band of Pirates. The face is nobody's.

const flesh = 0xa06f4e, lip = 0x8a4c3f, hair = 0x231712, drab = 0x6a6850, plateCloth = 0x474737, web = 0x35352b, tan = 0x7d6a4c, un = 0x4a93dd,
  sky = 0x6fb2ff, gun_ = 0x202225, sole = 0x1c1a17;
const chest = frame([0, 0.004, 1.292], [-0.02, 0.0, 0.04]),
  hips = frame([-0.004, 0.018, 0.935], [0.05, 0, -0.05]),
  head = frame([0.035, 0.008, 1.672], [0.03, -0.03, 0.22]);
const skin = { color: flesh, stuff: 'skin' as const, k: 0.015 },
  shade = { ...skin, color: 0x7d5038 };
const eye = { at: [0.0725, 0.0315, 0.001] as Vec3, r: 0.0125 };
const mouth: Vec3[] = [[0.0745, 0.0275, -0.0605], [0.0875, 0.0135, -0.0625], [0.0925, 0, -0.063], [0.0875, -0.0125, -0.0635], [0.0755, -0.025, -0.065]];
const skull: Lump[] = [
  { ...skin, a: [-0.014, 0, 0.034], size: [0.093, 0.073, 0.08] },
  { ...skin, a: [0.036, 0, 0.038], size: [0.045, 0.055, 0.044], k: 0.03 },
  { ...skin, a: [0.03, 0, -0.03], size: [0.056, 0.054, 0.074], k: 0.03 },
  ...pair({ ...skin, a: [0.053, 0.042, -0.02], size: [0.025, 0.021, 0.015], turn: [0, 0.2, -0.4], k: 0.02 }),
  ...pair({ ...skin, a: [-0.012, 0.051, -0.046], b: [0.06, 0.013, -0.098], ra: 0.018, rb: 0.013, k: 0.022 }),
  { ...skin, a: [0.069, 0, -0.1], size: [0.0155, 0.018, 0.013], k: 0.014 },
  { ...skin, a: [0.068, 0, -0.063], size: [0.02, 0.026, 0.022], k: 0.016 },
  // The brow and the sockets under it.
  ...pair(muscle([0.086, 0.006, 0.019], [0.062, 0.05, 0.017], 0.008, 0.009, [0, 0, 1], { ...skin, k: 0.012 })),
  ...pair({ ...skin, a: [0.094, 0.032, 0.001], size: [0.014, 0.019, 0.012], cut: true, k: 0.014 }),
  // The nose.
  { ...skin, a: [0.086, 0, 0.012], b: [0.1045, 0, -0.03], ra: 0.0065, rb: 0.0076, k: 0.011 },
  { ...skin, a: [0.1045, 0, -0.0335], ra: 0.0085, k: 0.006 },
  { ...skin, a: [0.089, 0, -0.033], size: [0.016, 0.0105, 0.0105], k: 0.006 },
  ...pair({ ...skin, a: [0.095, 0.0108, -0.0365], size: [0.0095, 0.0062, 0.007], k: 0.005 }),
  ...pair({ ...skin, a: [0.0995, 0.0058, -0.0435], size: [0.0052, 0.0031, 0.0032], cut: true, k: 0.002, color: 0x2a140e }),
  // Lids and eyes.
  ...pair({ ...skin, a: eye.at, ra: eye.r + 0.0038, k: 0.005 }),
  ...pair({ ...shade, a: add(eye.at, [0.0115, 0.002, 0]), size: [0.0125, 0.0148, 0.005], turn: [0.08, 0, 0.18], cut: true, k: 0.0025, color: 0x2a1610 }),
  ...pair({ a: eye.at, ra: eye.r, color: 0x9a8f84, stuff: 'eye', k: 0 }),
  // Lips, with one corner on its way to a joke.
  muscle([0.0885, 0.001, -0.0565], [0.0745, 0.0265, -0.0605], 0.0052, 0.0068, [0, 0, 1], { ...skin, color: lip, k: 0.004 }),
  muscle([0.0885, -0.001, -0.0565], [0.076, -0.0245, -0.0635], 0.0052, 0.0068, [0, 0, 1], { ...skin, color: lip, k: 0.004 }),
  { ...skin, a: [0.083, 0.0006, -0.0695], size: [0.0085, 0.0185, 0.0056], color: lip, k: 0.005 },
  ...mouth.slice(1).map((p, i): Lump => ({ ...skin, a: mouth[i], b: p, ra: 0.0026, cut: true, k: 0.003, color: 0x5a2c24 })),
  { ...skin, a: [0.0855, 0.017, -0.043], b: [0.0715, 0.033, -0.062], ra: 0.0018, cut: true, k: 0.008 },
  // Ears.
  ...pair(slab([-0.012, 0.073, -0.008], [0.25, 1, 0.05], [-0.22, 0, 1], [0.0085, 0.0165, 0.031], { ...skin, k: 0.005 })),
  ...pair(slab([-0.007, 0.081, -0.004], [0.3, 1, 0], [-0.22, 0, 1], [0.006, 0.0085, 0.017], { ...shade, k: 0.004, cut: true })),
  // Hair drawn back into a knot.
  { ...skin, a: [-0.024, 0, 0.044], size: [0.0935, 0.078, 0.083], color: hair, stuff: 'fur', k: 0.004 },
  { ...skin, a: [0.018, 0, 0.076], size: [0.054, 0.059, 0.041], turn: [0, 0.3, 0], color: hair, stuff: 'fur', k: 0.005 },
  ...pair(muscle([0.036, 0.05, 0.078], [0.002, 0.071, 0.03], 0.02, 0.012, [0.3, 1, 0], { ...skin, color: hair, stuff: 'fur', k: 0.006 })),
  { ...skin, a: [-0.112, 0, 0.012], size: [0.028, 0.033, 0.031], color: hair, stuff: 'fur', k: 0.008 },
];
const headClay = pose(head, skull);
const throat: Lump[] = [
  { ...skin, a: spotOn(chest, [-0.02, 0, 0.17]), b: spotOn(head, [-0.018, 0, -0.05]), ra: 0.06, rb: 0.052, k: 0.02 },
  ...pair(muscle([-0.012, 0.05, 1.615], [0.045, 0.014, 1.465], 0.012, 0.012, [1, 1, 0], { ...skin, k: 0.012 })),
];

type Side = { s: Vec3; e: Vec3; w: Vec3; h: Vec3; k: Vec3; a: Vec3; toe: Vec3; out: Vec3 };
const side = (left: boolean, w: Vec3, elbow: Vec3, a: Vec3, yaw: number): Side => {
  const y = left ? 1 : -1,
    s = spotOn(chest, [-0.005, 0.178 * y, 0.155]),
    h = spotOn(hips, [0, 0.09 * y, -0.03]),
    toe: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
  return { s, w, h, a, toe, e: bend(s, w, 0.285, 0.255, elbow), k: bend(h, a, 0.42, 0.405, add(toe, [0, y, 0], 0.1)), out: [0, y, 0] };
};
// A helmet under the left arm, the right hand on the sling of the rifle.
const left = side(true, [0.17, 0.33, 1.02], [-0.7, 0.9, 0], [-0.01, 0.1, 0.095], 0.12),
  right = side(false, [0.165, -0.205, 1.285], [-0.4, -0.9, -0.7], [0.075, -0.16, 0.095], -0.5);
const helmet = frame([0.075, 0.262, 1.065], [0.5, -0.12, 0.25]);
const glove = { color: web, stuff: 'cloth' as const, k: 0.01 };
const hands = [
  hand({ wrist: left.w, along: [0.72, -0.35, -0.42], palm: [-0.3, -0.95, 0.1], left: true, long: 0.08, wide: 0.038, finger: 0.083, thick: 0.0095, spread: 0.1, curl: [[0.4, 0.5, 0.4], [0.45, 0.55, 0.4], [0.5, 0.6, 0.4], [0.5, 0.65, 0.45]], thumb: [[0.6, 0.7, 0.2], [0.8, 0.1, 0.5]] }, glove),
  hand({ wrist: right.w, along: [0.12, 0.42, 0.85], palm: [-0.9, 0.3, 0.0], left: false, long: 0.08, wide: 0.038, finger: 0.083, thick: 0.0095, curl: [[1.1, 1.3, 0.8], [1.15, 1.35, 0.8], [1.2, 1.35, 0.8], [1.25, 1.35, 0.8]], thumb: [[0.75, 0.3, 0.7], [0.5, -0.7, 0.6]] }, glove),
];

const cloth = { color: drab, stuff: 'cloth' as const, k: 0.025 },
  carrier = { color: plateCloth, stuff: 'cloth' as const, k: 0.006 };
const boot = (l: Side): Lump[] => {
  const m = { color: tan, stuff: 'cloth' as const, k: 0.018 };
  return pose(facing([l.a[0], l.a[1], 0], l.toe), [
    { ...m, a: [0, 0, 0.17], b: [0, 0, 0.08], ra: 0.05, rb: 0.045, k: 0.01 },
    { ...m, a: [-0.032, 0, 0.046], size: [0.044, 0.038, 0.042] },
    { ...m, a: [0.015, 0, 0.076], b: [0.115, 0, 0.042], ra: 0.041, rb: 0.035 },
    { ...m, a: [0.128, 0.003, 0.038], size: [0.064, 0.045, 0.034] },
  ]);
};
const lumps: Lump[] = [
  ...throat,
  ...pose(hips, [
    { ...cloth, a: [0, 0, 0], size: [0.1, 0.145, 0.095] },
    ...pair({ ...cloth, a: [-0.045, 0.058, -0.03], size: [0.07, 0.07, 0.08], k: 0.03 }),
  ]),
  ...[left, right].flatMap((l, i) => [
    ...leg(l.h, l.k, l.a, l.toe, l.out, 1.02, cloth),
    { ...cloth, a: l.k, b: add(l.a, [0, 0, 0.13]), ra: 0.052, rb: 0.055, k: 0.03 },
    ...bunch(l.h, l.k, 0.02, 0.3, 0.079, 2, 40 + i, { ...cloth, k: 0.03 }),
    ...bunch(l.h, l.k, 0.76, 1.0, 0.055, 3, 3 + i, { ...cloth, k: 0.018 }),
    ...bunch(l.k, l.a, 0.1, 0.4, 0.052, 2, 50 + i, { ...cloth, k: 0.018 }),
    ...bunch(l.k, l.a, 0.52, 0.76, 0.058, 4, 9 + i, { ...cloth, k: 0.016 }),
    // A cargo pocket on each thigh.
    ...pose(onLimb(l.h, l.k, 0.55, l.out, 0.066), [{ ...cloth, a: [0, 0, 0], size: [0.024, 0.056, 0.075], k: 0.008 }]),
    ...boot(l),
  ]),
  { ...cloth, a: spotOn(hips, [0, 0, 0.05]), b: spotOn(chest, [0, 0, -0.08]), ra: 0.105, rb: 0.112, k: 0.04 },
  ...bunch(spotOn(hips, [0, 0, 0.06]), spotOn(chest, [0, 0, -0.1]), 0.1, 0.8, 0.108, 3, 31, { ...cloth, k: 0.03 }),
  ...pose(chest, [
    { ...cloth, a: [0, 0, 0], size: [0.112, 0.155, 0.19], k: 0.05 },
    { ...cloth, a: [-0.012, 0, 0.115], size: [0.085, 0.17, 0.07], k: 0.04 },
    ...pair(muscle([-0.02, 0.025, 0.215], [-0.01, 0.172, 0.165], 0.042, 0.032, [0, 0, 1], { ...cloth, k: 0.03 })),
    // The vest that carries the armour plates.
    { ...carrier, a: [0.0, 0, -0.03], size: [0.133, 0.164, 0.155] },
    { ...carrier, a: [0.05, 0, 0.04], size: [0.088, 0.12, 0.12], k: 0.02 },
    { ...carrier, a: [-0.055, 0, 0.04], size: [0.088, 0.125, 0.135], k: 0.02 },
  ]),
  ...[left, right].flatMap((l, i) => [
    ...arm(l.s, l.e, l.w, l.out, 0.95, { ...cloth, k: 0.018 }),
    ...bunch(l.s, l.e, 0.3, 0.55, 0.05, 2, 60 + i, { ...cloth, k: 0.02 }),
    ...bunch(l.s, l.e, 0.76, 1.0, 0.045, 3, 15 + i, { ...cloth, k: 0.015 }),
    ...bunch(l.e, l.w, 0.1, 0.4, 0.042, 3, 19 + i, { ...cloth, k: 0.015 }),
    { ...cloth, a: add(l.e, add(l.w, l.e, -1), 0.5), b: l.w, ra: 0.038, rb: 0.034, k: 0.02 },
  ]),
];

export const figure: Figure = {
  height: 1.8,
  cell: 0.0115,
  lumps,
  // The hands share the fine grid of the face.
  head: { lumps: [...headClay, { ...skin, a: spotOn(head, [-0.018, 0, -0.04]), b: spotOn(head, [-0.03, 0, -0.11]), ra: 0.05, rb: 0.05 }, ...hands.flatMap((h) => h.lumps)], cell: 0.0038 },
  extras: (b) => {
    portrait(b);
    kit(b);
  },
  face: { at: [0.06, 0.01, 1.67], distance: 0.8 },
};

function portrait(b: HullBuilder) {
  const p = (v: Vec3) => spotOn(head, v),
    d = (v: Vec3) => way(head, v),
    roll = dice(9);
  for (const s of [1, -1]) {
    const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
    gaze(b, p(m(eye.at)), eye.r, d([1, -0.06, 0.0]), d([0, 0, 1]), { iris: 0.56, pupil: [0.2, 0.2], paint: [0x24130a, 0x6a4122, 0x916033] });
    lids(b, p(m(eye.at)), eye.r + 0.002, d(m([1, 0.16, 0])), d([0, 0, 1]), { wide: 0.95, high: 0.4, low: 0.34, thick: 0.0017, upper: 0x3a2118, lower: 0x94634a });
    // Eyebrows and lashes, hair by hair.
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      claw(b, p(m([0.0925 - 0.026 * t * t - 0.003 * t, 0.011 + 0.04 * t, 0.0205 + 0.005 * Math.sin(Math.PI * t * 0.8) + 0.0035 * (roll() - 0.5)])), d(m([-0.25 - 0.4 * t, 1, 0.55 - 0.9 * t])), d([1, 0, 0]), 0.0095, 0.00085, hair, { n: 4, bow: 0.2 });
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8 - 0.5;
      claw(b, p(m([0.0855 - 0.02 * t * t - 0.004 * t, 0.0325 + 0.026 * t, 0.0066 - 0.012 * t * t])), d(m([1, 0.25 + 0.6 * t, 0.25])), d([0, 0, 1]), 0.006, 0.0006, 0x120b08, { n: 4, bow: 0.6 });
    }
  }
  strand(b, curve(mouth.map((v) => spotOn(head, add(v, [-0.0022, 0, 0]))) as [number, number, number][], 5), [0.0008, 0.0021, 0.0023, 0.0021, 0.0008], 0x3a1813, { n: 6 });
  coat(b, sculpt({ lumps: headClay, cell: 0.0088 }), 5, 0.007, (q, _, paint, r) => {
    const v = within(head, q);
    if (new Color(paint).r > 0.05 || (v[0] > 0.05 && v[2] < 0.06) || (v[0] > -0.045 && v[2] < 0.03)) return;
    const knot = v[0] < -0.095,
      side: Vec3 = knot ? [0, v[2] > 0.012 ? 1 : -1, 0.4] : [-1, 0, 0.1];
    return { along: d(side), long: 0.024, wide: 0.003, lift: 0.0008, paint: tint(0x2d1e16, 0.75 + 0.7 * r()) };
  });
}

function kit(b: HullBuilder) {
  const c = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(chest, p), way(chest, out), way(chest, up)),
    h = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(hips, p), way(hips, out), way(hips, up));
  const stitched = { paint: plateCloth, edge: tint(plateCloth, 1.5), thick: 0.02, bevel: 0.0025 };
  // Front and back plates, webbing and pouches.
  plate(b, c([0.147, 0, 0.055], [1, 0, 0.1]), whole([[0, -0.1], [0.115, -0.1], [0.12, 0.02], [0.082, 0.098], [0, 0.098]]), { ...stitched, drop: [0.032, 0.006] });
  plate(b, c([-0.147, 0, 0.045], [-1, 0, 0.05]), whole([[0, -0.13], [0.12, -0.13], [0.125, 0.03], [0.09, 0.115], [0, 0.115]]), { ...stitched, drop: [0.034, 0.006] });
  for (let i = 0; i < 3; i++) {
    plate(b, c([0.152 - 0.0015 * i, 0, 0.11 - 0.026 * i], [1, 0, 0.1]), whole([[0, -0.007], [0.098 + 0.006 * i, -0.007], [0.098 + 0.006 * i, 0.007], [0, 0.007]]), { paint: web, thick: 0.005, bevel: 0.0012, span: [0.12, 0.1], drop: [0.032, 0] });
    plate(b, c([-0.152, 0, 0.1 - 0.05 * i], [-1, 0, 0.05]), whole([[0, -0.008], [0.105, -0.008], [0.105, 0.008], [0, 0.008]]), { paint: web, thick: 0.005, bevel: 0.0012, span: [0.12, 0.1], drop: [0.032, 0] });
    const a = 0.5 * (i - 1),
      f = c([0.146 * Math.cos(a), 0.19 * Math.sin(a), -0.115], [Math.cos(a), Math.sin(a) * 0.8, 0]);
    block(b, f, [[-0.012, -0.066], [0.026, -0.064], [0.028, 0.05], [0.018, 0.062], [-0.012, 0.062]], 0.036, 0.004, plateCloth, tint(plateCloth, 1.5));
    block(b, f, [[0.014, 0.018], [0.031, 0.014], [0.032, 0.05], [0.02, 0.066], [0.01, 0.066]], 0.037, 0.003, web, tint(web, 1.6));
    block(b, f, [[0.029, -0.004], [0.032, -0.004], [0.032, 0.02], [0.029, 0.02]], 0.008, 0.001, un);
  }
  for (const y of [1, -1]) {
    // Shoulder straps over the vest.
    strand(b, curve([c([0.125, 0.072 * y, 0.14]).at, c([0.075, 0.085 * y, 0.212]).at, c([-0.02, 0.088 * y, 0.235]).at, c([-0.1, 0.08 * y, 0.2]).at, c([-0.14, 0.072 * y, 0.13]).at] as [number, number, number][], 5), 0.026, web, { n: 8, flat: 0.3, up: [1, 0, 0.1] });
    block(b, c([0.128, 0.072 * y, 0.142], [1, 0, 0.55]), [[-0.004, -0.015], [0.007, -0.015], [0.007, 0.015], [-0.004, 0.015]], 0.02, 0.002, gun_, 0x4a4d50);
  }
  // A radio with its antenna, and the pirates' own badge: two crossed bones, no more.
  const radio = c([0.03, 0.15, 0.0], [0.25, 1, 0]);
  block(b, radio, [[-0.03, -0.06], [0.03, -0.06], [0.03, 0.05], [-0.03, 0.05]], 0.026, 0.005, gun_, 0x4a4d50);
  strand(b, [spotOn(radio, [0.012, 0.014, 0.05]), spotOn(radio, [0.02, 0.02, 0.17]), spotOn(radio, [0.04, 0.03, 0.29])], [0.004, 0.0025, 0.0015], 0x101112, { n: 6 });
  const badge = c([0.1535, 0.062, 0.055], [1, 0.16, 0.1]);
  plate(b, badge, whole([[0, -0.021], [0.027, -0.021], [0.027, 0.021], [0, 0.021]]), { paint: 0x0e0f11, edge: 0x7d8790, thick: 0.004, bevel: 0.0012 });
  for (const s of [1, -1]) plate(b, { ...badge, at: add(badge.at, badge.x, 0.0012) }, [[-0.019, -0.013 * s - 0.0022], [-0.017, -0.013 * s - 0.0022], [0.019, 0.013 * s - 0.0022], [0.019, 0.013 * s + 0.0022], [0.017, 0.013 * s + 0.0022], [-0.019, -0.013 * s + 0.0022]], { paint: 0xe6e4dc, thick: 0.001, bevel: 0.0004 });
  // The blue of the United Nations on the left shoulder, plain, with a pale border.
  const patch = onLimb(left.s, left.e, 0.3, [0.22, 1, 0], 0.074);
  plate(b, patch, whole([[0, -0.036], [0.022, -0.026], [0.03, 0.0], [0.028, 0.028], [0, 0.034]]), { paint: un, edge: 0xe8f1fa, thick: 0.005, bevel: 0.0022, drop: [0.014, 0] });
  // Belt, holster, knee pads, laces and soles.
  band(b, inside(hips, frame([0, 0, 0.05])), { size: [0.112, 0.142], low: -0.02, high: 0.02, thick: 0.007, paint: web, edge: tint(web, 1.6), n: 36 });
  block(b, h([0.122, 0, 0.05]), [[-0.004, -0.018], [0.005, -0.018], [0.005, 0.018], [-0.004, 0.018]], 0.024, 0.002, gun_, 0x55585c);
  for (const a of [2.3, -2.2, -1.0]) block(b, h([0.118 * Math.cos(a), 0.15 * Math.sin(a), 0.035], [Math.cos(a), Math.sin(a), 0]), [[-0.004, -0.045], [0.032, -0.042], [0.034, 0.024], [0.022, 0.032], [-0.004, 0.032]], 0.03, 0.004, plateCloth, tint(plateCloth, 1.5));
  for (const l of [left, right]) {
    const bent = add(onLimb(l.h, l.k, 1, l.toe, 0).x, onLimb(l.k, l.a, 0, l.toe, 0).x);
    plate(b, facing(add(l.k, bent, 0.037), bent), whole([[0, -0.075], [0.038, -0.062], [0.05, 0.0], [0.04, 0.05], [0, 0.062]]), { paint: web, edge: tint(web, 1.7), thick: 0.016, bevel: 0.004, drop: [0.032, 0.022] });
    for (const t of [0.93, 1.06]) band(b, t < 1 ? onLimb(l.h, l.k, t, l.toe, 0) : onLimb(l.k, l.a, 0.12, l.toe, -0.004), { size: [0.0615, 0.0615], low: -0.008, high: 0.008, thick: 0.004, paint: web, n: 20 });
    const foot = facing([l.a[0], l.a[1], 0], l.toe);
    block(b, { at: spotOn(foot, [0, 0, 0.012]), x: foot.x, y: foot.z, z: foot.y }, [[-0.078, -0.024], [-0.055, -0.039], [0.05, -0.036], [0.12, -0.047], [0.175, -0.032], [0.192, 0.003], [0.175, 0.036], [0.12, 0.049], [0.05, 0.037], [-0.055, 0.039], [-0.078, 0.024]], 0.012, 0.003, sole, 0x3a352d);
    for (let i = 0; i < 5; i++) {
      const at = [0.066 - 0.013 * i, 0.089 + 0.021 * i - (i > 2 ? 0 : 0.004)];
      strand(b, [spotOn(foot, [at[0] + 0.012, -0.024, at[1] - 0.006]), spotOn(foot, [at[0] + 0.024, 0, at[1] + 0.006]), spotOn(foot, [at[0] + 0.012, 0.024, at[1] - 0.006])], 0.0026, 0x3d3425, { n: 5 });
    }
  }
  // The helmet, with a blue band.
  const dome = Array.from({ length: 9 }, (_, i): P2 => {
    const a = (i / 8) * (Math.PI / 2);
    return [0.105 * Math.sin(a), Math.max(0.001, 0.126 * Math.cos(a))];
  });
  rod(b, spotOn(helmet, [0, 0, 0.012]), helmet.z, dome, plateCloth, { n: 28 });
  band(b, helmet, { size: [0.126, 0.126], low: -0.03, high: 0.014, flare: 0.0, thick: 0.004, paint: plateCloth, edge: tint(plateCloth, 1.5), n: 36 });
  band(b, helmet, { size: [0.127, 0.127], low: -0.004, high: 0.024, flare: -0.002, thick: 0.005, paint: un, edge: sky, n: 36 });
  band(b, helmet, { size: [0.13, 0.13], low: -0.03, high: -0.018, flare: -0.004, thick: 0.02, from: -0.9, to: 0.9, paint: plateCloth, edge: tint(plateCloth, 1.5), n: 16 });
  // The rifle hangs behind the right shoulder, muzzle up.
  const rifle = facing([-0.185, -0.205, 1.18], [0.1, -0.12, 1], [-1, 0.1, 0.1]);
  carbine(b, rifle);
  strand(b, curve([spotOn(rifle, [0.27, 0, 0.0]), [-0.1, -0.175, 1.475], [-0.02, -0.15, 1.51], [0.07, -0.142, 1.47], [0.135, -0.155, 1.38], [0.13, -0.18, 1.24], [0.03, -0.245, 1.08], [-0.1, -0.235, 0.98], spotOn(rifle, [-0.22, 0, 0.0])] as [number, number, number][], 6), 0.016, web, { n: 6, flat: 0.22, up: [1, 0, 0.3] });
}
// Muzzle forward along the frame, sights up.
function carbine(b: HullBuilder, f: Frame) {
  const light = 0x4a4d50;
  block(b, f, [[-0.09, -0.02], [0.11, -0.02], [0.13, 0.0], [0.13, 0.03], [-0.1, 0.035], [-0.11, 0.01]], 0.019, 0.004, gun_, light);
  block(b, f, [[-0.075, -0.015], [-0.04, -0.015], [-0.062, -0.1], [-0.095, -0.095]], 0.013, 0.004, gun_, light);
  block(b, f, [[-0.1, -0.012], [-0.1, 0.022], [-0.24, 0.024], [-0.285, 0.022], [-0.285, -0.075], [-0.26, -0.078], [-0.2, -0.03]], 0.015, 0.004, tan, 0x9a8a68);
  block(b, f, [[0.03, -0.015], [0.085, -0.015], [0.1, -0.13], [0.052, -0.135]], 0.012, 0.004, 0x2b2d30, light);
  block(b, f, [[0.12, -0.012], [0.12, 0.03], [0.34, 0.026], [0.35, -0.006]], 0.021, 0.006, tan, 0x9a8a68);
  rod(b, spotOn(f, [0.34, 0, 0.01]), f.x, [[0, 0.009], [0.11, 0.008], [0.11, 0.0125], [0.165, 0.0125], [0.168, 0.008]], gun_, { cap: 0x050505 });
  block(b, f, [[-0.04, 0.034], [0.07, 0.034], [0.062, 0.072], [-0.03, 0.072]], 0.014, 0.004, gun_, light);
}
