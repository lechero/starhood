import type { Vec3 } from '../../lib/astro/kepler';
import type { HullBuilder } from '../aurora/mesh';

// Shapes the part models are built from, in metres. A part stands on its
// base ring at the origin: +X is the way it looks, +Z is out of the hull.
export const shell = 0x7d8894,
  plate = 0x929da8,
  dark = 0x4b545f,
  joint = 0x2b323b,
  bore = 0x0c1118,
  brass = 0xb58a4a,
  steel = 0xa9b4bf,
  warning = 0xd8863a,
  charge = 0x6fc8ff,
  plasma = 0xc48bff,
  pulse = 0xffcf6a,
  ember = 0xff7a3a,
  hot = 0xe0452a,
  eye = 0x5cf0d0,
  glass = 0x24565e,
  flame = 0x9fd0ff,
  lamp = 0xffd9a0;

/** Near: a part seen up close. Far: a hint of one, for the largest hulls. */
export type Detail = 'near' | 'far';
export type Pen = {
  b: HullBuilder;
  detail: Detail;
  near: boolean;
  steps: number;
  /** Barrels that turn go here instead, once and round their own axis, with the places they stand. */
  rotor?: { b: HullBuilder; at: Vec3[] };
};
export type Span = [from: number, to: number];

/** So many places, evenly from the first to the last. */
export const spread = (n: number, from: number, to: number) =>
  Array.from({ length: n }, (_, i) => (n > 1 ? from + ((to - from) * i) / (n - 1) : (from + to) / 2));

/** A flat face of any convex outline. */
function face(b: HullBuilder, ring: Vec3[], paint: number, glow = 0) {
  for (let i = 1; i < ring.length - 1; i += 2)
    b.quad(ring[0], ring[i], ring[i + 1], ring[Math.min(i + 2, ring.length - 1)], paint, glow);
}

type Turned = {
  y?: number;
  /** Paint and glow of the flat ends. */
  cap?: number;
  shine?: number;
  glow?: number | number[];
  /** Sides. */
  n?: number;
  ends?: 'both' | 'last' | 'none';
  /** An open bore of this radius in the last end, how deep it goes, and its radius down there. */
  hole?: number;
  deep?: number;
  floor?: number;
};
const pick = (of: number | number[], j: number) => (typeof of === 'number' ? of : of[j % of.length]);

// A round shape through stations of [distance along, radius]. Paint and glow
// may be lists, one for each stretch, and a short list repeats. Stretches
// that meet at an angle keep a hard edge between them.
function turned(
  { b, steps }: Pen,
  stations: number[][],
  paint: number | number[],
  o: Turned,
  place: (along: number, c: number, s: number) => Vec3,
) {
  const n = o.n ?? steps,
    solid = stations.length - 1,
    [end, lip] = stations[solid];
  const rows = o.hole ? [...stations, [end, o.hole], [end - (o.deep ?? 2.5 * o.hole), o.floor ?? o.hole]] : stations;
  const rings = rows.map(([along, r]) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) * Math.PI * 2) / n;
      return place(along, r * Math.cos(a), r * Math.sin(a));
    }),
  );
  const tone = (j: number) => (j < solid ? pick(paint, j) : j === solid ? pick(paint, solid - 1) : bore),
    shine = (j: number) => (j < solid ? pick(o.glow ?? 0, j) : 0);
  const slope = (j: number) => Math.atan2(rows[j + 1][1] - rows[j][1], rows[j + 1][0] - rows[j][0]);
  for (let from = 0, j = 1; j < rows.length; j++) {
    if (j < rows.length - 1 && Math.abs(slope(j) - slope(j - 1)) < 0.55) continue;
    const first = from;
    b.shell(rings.slice(first, j + 1), (k) => tone(first + k), { glow: (k) => shine(first + k) });
    from = j;
  }
  if (o.ends === 'none') return;
  if ((o.ends ?? 'both') === 'both' && stations[0][1] > 1e-6) face(b, rings[0], o.cap ?? pick(paint, 0), o.shine);
  if (o.hole || lip > 1e-6) face(b, rings.at(-1)!, o.cap ?? (o.hole ? bore : pick(paint, solid - 1)), o.shine);
}

/** A round shape along +X through stations of [x, radius]. */
export function tube(pen: Pen, stations: number[][], paint: number | number[], o: Turned & { z?: number } = {}) {
  const { y = 0, z = 0 } = o;
  turned(pen, stations, paint, o, (x, c, s) => [x, y + c, z + s]);
}
/** A round shape across the part, through stations of [y, radius]. */
export function axle(
  pen: Pen,
  stations: number[][],
  paint: number | number[],
  o: Omit<Turned, 'y'> & { x?: number; z?: number } = {},
) {
  const { x = 0, z = 0 } = o;
  turned(pen, stations, paint, o, (y, c, s) => [x + c, y, z + s]);
}
/** A round shape standing on the hull, through stations of [height, radius]. */
export function drum(pen: Pen, stations: number[][], paint: number | number[], o: Turned & { x?: number } = {}) {
  const { x = 0, y = 0 } = o;
  turned(pen, stations, paint, o, (z, c, s) => [x + c, y + s, z]);
}

/** A straight pipe or strut between any two points. */
export function rod(
  { b, steps }: Pen,
  from: Vec3,
  to: Vec3,
  r: number,
  paint: number,
  o: { n?: number; glow?: number; open?: true } = {},
) {
  const n = o.n ?? Math.min(8, steps);
  const way = to.map((v, k) => v - from[k]),
    long = Math.hypot(...way) || 1;
  const [x, y, z] = way.map((v) => v / long);
  // Any two directions square to the rod and to each other.
  const u: Vec3 = Math.abs(z) < 0.9 ? [-y, x, 0] : [0, -z, y];
  const size = Math.hypot(...u);
  u.forEach((v, k) => (u[k] = v / size));
  const v: Vec3 = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
  const rings = [from, to].map((p) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI * 2) / n,
        c = r * Math.cos(a),
        s = r * Math.sin(a);
      return [p[0] + c * u[0] + s * v[0], p[1] + c * u[1] + s * v[1], p[2] + c * u[2] + s * v[2]];
    }),
  );
  b.shell(rings, paint, { glow: o.glow });
  if (!o.open) for (const ring of rings) face(b, ring, paint, o.glow);
}
/** Pipes from point to point, with a round joint at every bend. */
export function pipe(pen: Pen, points: Vec3[], r: number, paint: number, o: { n?: number; glow?: number } = {}) {
  points.slice(1).forEach((to, i) => {
    rod(pen, points[i], to, r, paint, { ...o, open: true });
    if (i < points.length - 2) ball(pen, ...to, r * 1.15, paint, o.glow, 6);
  });
}

// Moves every edge of a convex outline inwards by the same distance.
function inset(outline: number[][], by: number) {
  const area = outline.reduce((sum, [u, v], i) => {
    const [p, q] = outline[(i + 1) % outline.length];
    return sum + u * q - p * v;
  }, 0);
  const inward = (i: number) => {
    const [u, v] = outline[(i + outline.length) % outline.length],
      [p, q] = outline[(i + 1) % outline.length],
      long = Math.sign(area) * (Math.hypot(p - u, q - v) || 1);
    return [-(q - v) / long, (p - u) / long];
  };
  return outline.map(([u, v], i) => {
    const [a, c] = inward(i - 1),
      [d, e] = inward(i),
      k = by / Math.max(0.2, 1 + a * d + c * e);
    return [u + k * (a + d), v + k * (c + e)];
  });
}

/**
 * A convex outline drawn out along an axis, with hard edges and its rims cut
 * off. The outline is [y, z] along x, [x, z] along y and [x, y] along z.
 */
export function extrude(
  { b, near }: Pen,
  axis: 'x' | 'y' | 'z',
  outline: number[][],
  [from, to]: Span,
  paint: number,
  o: { cut?: number; cap?: number; glow?: number; /** Leave the first rim whole. */ foot?: true } = {},
) {
  const cut = near ? Math.min(o.cut ?? 0, (to - from) / 2.1) : 0;
  const ring = (at: number, by: number) =>
    (by ? inset(outline, by) : outline).map(([u, v]): Vec3 =>
      axis === 'x' ? [at, u, v] : axis === 'y' ? [u, at, v] : [u, v, at],
    );
  const rings = [ring(to, cut)];
  if (cut) rings.unshift(ring(to - cut, 0));
  rings.unshift(ring(from + (o.foot ? 0 : cut), 0));
  if (cut && !o.foot) rings.unshift(ring(from, cut));
  for (let j = 1; j < rings.length; j++)
    outline.forEach((_, i) => {
      const k = (i + 1) % outline.length;
      b.quad(rings[j - 1][i], rings[j - 1][k], rings[j][k], rings[j][i], paint, o.glow);
    });
  face(b, rings[0], paint, o.glow);
  face(b, rings.at(-1)!, o.cap ?? paint, o.glow);
}

/** A block with its upright edges and its top edge cut off. */
export function block(
  pen: Pen,
  [x0, x1]: Span,
  [y0, y1]: Span,
  z: Span,
  paint: number,
  o: { cut?: number; cap?: number; glow?: number } = {},
) {
  const across = Math.min(x1 - x0, y1 - y0);
  const cut = Math.min(o.cut ?? 0.2 * Math.min(across, z[1] - z[0]), across / 2.4);
  const plan = [
    [x0 + cut, y0],
    [x1 - cut, y0],
    [x1, y0 + cut],
    [x1, y1 - cut],
    [x1 - cut, y1],
    [x0 + cut, y1],
    [x0, y1 - cut],
    [x0, y0 + cut],
  ];
  const square = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  extrude(pen, 'z', cut && pen.near ? plan : square, z, paint, { ...o, cut: cut * 0.6, foot: true });
}

/** A raised rim round an opening: it slopes up from the hull, and drops to the floor inside. */
export function coaming(
  { b, near }: Pen,
  [x, y]: [number, number],
  {
    foot,
    top,
    floor,
    lean,
    wide,
    cut = 0,
  }: { foot: number; top: number; floor: number; lean: number; wide: number; cut?: number },
  paint: number,
  inside: number,
) {
  const c = near ? cut : 0;
  const plan = c
    ? [
        [x - c, -y],
        [x, c - y],
        [x, y - c],
        [x - c, y],
        [c - x, y],
        [-x, y - c],
        [-x, c - y],
        [c - x, -y],
      ]
    : [
        [x, -y],
        [x, y],
        [-x, y],
        [-x, -y],
      ];
  const ring = (by: number, z: number) => inset(plan, by).map(([u, v]): Vec3 => [u, v, z]);
  const rings = [ring(0, foot), ring(lean, top), ring(lean + wide, top), ring(lean + wide, floor)];
  const paints = [paint, plate, inside];
  for (let j = 1; j < rings.length; j++)
    plan.forEach((_, i) => {
      const k = (i + 1) % plan.length;
      b.quad(rings[j - 1][i], rings[j - 1][k], rings[j][k], rings[j][i], paints[j - 1]);
    });
  face(b, rings[3], joint);
}

/** A ball, for joints, domes and turrets with one eye. */
export function ball(pen: Pen, x: number, y: number, z: number, r: number, paint: number, glow = 0, n = pen.steps) {
  const rows = Math.max(3, Math.round(n / 2));
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const a = (i / rows - 0.5) * Math.PI;
    return Array.from({ length: n }, (_, j): Vec3 => {
      const t = ((j + 0.5) * Math.PI * 2) / n;
      return [x + r * Math.cos(a) * Math.cos(t), y + r * Math.cos(a) * Math.sin(t), z + r * Math.sin(a)];
    });
  });
  pen.b.shell(rings, paint, { glow });
}

/** A hoop: a square bar bent round an axis, with paint and glow for its rim alone. */
export function hoop(
  { b, steps }: Pen,
  axis: 'x' | 'y' | 'z',
  [x, y, z]: Vec3,
  r: number,
  thick: number,
  wide: number,
  paint: number,
  o: { rim?: number; glow?: number; n?: number } = {},
) {
  const n = o.n ?? steps;
  const ring = (radius: number, at: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI * 2) / n,
        c = radius * Math.cos(a),
        s = radius * Math.sin(a);
      return axis === 'x' ? [x + at, y + c, z + s] : axis === 'y' ? [x + c, y + at, z + s] : [x + c, y + s, z + at];
    });
  const [inner, outer, h] = [r - thick / 2, r + thick / 2, wide / 2];
  b.shell([ring(outer, -h), ring(outer, h)], o.rim ?? paint, { glow: o.glow });
  b.shell([ring(outer, h), ring(inner, h)], paint);
  b.shell([ring(inner, h), ring(inner, -h)], paint);
  b.shell([ring(inner, -h), ring(outer, -h)], paint);
}

// Things of one size on every part. They show how large the rest is.

/** A door for people, 2.2 m high, with a lamp over it. `out` is the way it faces along x or y. */
export function door({ b, near }: Pen, [x, y, z]: Vec3, axis: 'x' | 'y', out: number) {
  if (!near) return;
  const slab = (w: number, h: number, deep: number, up: number, paint: number, glow = 0) =>
    axis === 'x'
      ? b.box(x + out * deep, y, z + up, 0.1, w, h, paint, glow)
      : b.box(x, y + out * deep, z + up, w, 0.1, h, paint, glow);
  slab(1.5, 2.5, 0.02, 1.25, joint);
  slab(1.1, 2.1, 0.06, 1.1, steel);
  slab(1.1, 0.18, 0.12, 2.65, lamp, 1.2);
}

/** A handrail 1.1 m high along a path, with a post at least every few metres. */
export function railing(pen: Pen, path: Vec3[], posts = 8) {
  if (!pen.near) return;
  const up = ([x, y, z]: Vec3, h: number): Vec3 => [x, y, z + h];
  path.slice(1).forEach((to, i) => {
    const from = path[i];
    rod(pen, up(from, 1.1), up(to, 1.1), 0.07, plate, { n: 4, open: true });
    const n = Math.min(posts, Math.max(1, Math.ceil(Math.hypot(...to.map((v, k) => v - from[k])) / 3)));
    for (let p = 0; p < n; p++) {
      const at = from.map((v, k) => v + ((to[k] - v) * p) / n) as Vec3;
      rod(pen, at, up(at, 1.1), 0.05, steel, { n: 3, open: true });
    }
  });
}

/** Lit windows 1.2 m wide in a row along x, on a wall that faces along y. */
export function windows({ b, near }: Pen, most: number, [from, to]: Span, y: number, z: number) {
  const n = Math.min(most, Math.floor((to - from) / 2.6) + 1);
  if (near) for (const x of spread(n, from, to)) b.box(x, y, z, 1.2, 0.14, 0.7, lamp, 0.9);
}

/** The ring every turret of one size stands on, so any gun fits any turret mount. */
export const ringRadius = { XS: 0.5, S: 2.1, M: 6, L: 17, XL: 38 } as const;
export function base(pen: Pen, size: keyof typeof ringRadius) {
  const r = ringRadius[size];
  drum(
    pen,
    [
      [-0.12 * r, r],
      [0.1 * r, r],
      [0.16 * r, 0.94 * r],
    ],
    dark,
    { cap: joint, ends: 'last', n: pen.near ? pen.steps + 4 : 8 },
  );
  if (!pen.near) return;
  if (r > 10)
    // Clamps that hold a large ring down.
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * Math.PI) / 6,
        at = (d: number): Vec3 => [d * r * Math.cos(a), d * r * Math.sin(a), 0.13 * r];
      rod(pen, at(0.84), at(0.985), 0.07 * r, shell, { n: 4 });
    }
  const bolt = Math.min(0.07 * r, 0.3);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    pen.b.box(0.88 * r * Math.cos(a), 0.88 * r * Math.sin(a), 0.16 * r + bolt * 0.3, bolt, bolt, bolt * 0.6, steel);
  }
}
