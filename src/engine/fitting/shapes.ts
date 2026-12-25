import type { Vec3 } from '../../lib/astro/kepler';
import type { HullBuilder } from '../aurora/mesh';

// Shapes the part models are built from, in metres. A part stands on its
// base ring at the origin: +X is the way it looks, +Z is out of the hull.
export const shell = 0x7d8894,
  dark = 0x4b545f,
  joint = 0x2b323b,
  bore = 0x0c1118,
  brass = 0xb58a4a,
  steel = 0xa9b4bf,
  warning = 0xd8863a,
  charge = 0x6fc8ff,
  ember = 0xff7a3a,
  eye = 0x5cf0d0,
  lamp = 0xffd9a0;

/** Near: a part seen up close. Far: a hint of one, for the largest hulls. */
export type Detail = 'near' | 'far';
export type Pen = { b: HullBuilder; detail: Detail; near: boolean; steps: number };

const circle = (n: number, f: (c: number, s: number) => Vec3) =>
  Array.from({ length: n }, (_, i): Vec3 => {
    const a = ((i + 0.5) * Math.PI * 2) / n;
    return f(Math.cos(a), Math.sin(a));
  });

/** A tube along +X through stations of [x, radius], closed at both ends. */
export function tube(
  { b, steps }: Pen,
  stations: number[][],
  paint: number,
  o: { y?: number; z?: number; cap?: number; glow?: number; n?: number } = {},
) {
  const { y = 0, z = 0 } = o;
  b.skin(
    stations.map(([x, r]) => circle(o.n ?? steps, (c, s) => [x, y + r * c, z + r * s])),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

/** A drum standing on the hull, through stations of [height, radius]. */
export function drum(
  { b, steps }: Pen,
  stations: number[][],
  paint: number,
  o: { x?: number; y?: number; cap?: number; glow?: number; n?: number } = {},
) {
  const { x = 0, y = 0 } = o;
  b.skin(
    stations.map(([z, r]) => circle(o.n ?? steps, (c, s) => [x + r * c, y + r * s, z])),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

/** A block with its upright edges and its top edge cut off, from z0 to z1. */
export function block(
  { b }: Pen,
  [x0, x1]: [number, number],
  [y0, y1]: [number, number],
  [z0, z1]: [number, number],
  paint: number,
  o: { cut?: number; cap?: number; glow?: number } = {},
) {
  const cut = Math.min(o.cut ?? (Math.min(x1 - x0, y1 - y0, z1 - z0) || 1) * 0.2, (x1 - x0) / 2.2, (y1 - y0) / 2.2);
  const plan = (inset: number, z: number): Vec3[] => {
    const [a, c, d, e] = [x0 + inset, x1 - inset, y0 + inset, y1 - inset];
    return [
      [a + cut, d, z],
      [c - cut, d, z],
      [c, d + cut, z],
      [c, e - cut, z],
      [c - cut, e, z],
      [a + cut, e, z],
      [a, e - cut, z],
      [a, d + cut, z],
    ];
  };
  const rise = z1 - z0;
  b.skin(
    cut > 0 ? [plan(0, z0), plan(0, z1 - Math.min(cut, rise / 2)), plan(cut * 0.7, z1)] : [plan(0, z0), plan(0, z1)],
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

/** A ball, for turrets with one eye. */
export function ball(pen: Pen, x: number, y: number, z: number, r: number, paint: number, glow = 0) {
  const rows = pen.near ? 8 : 4;
  drum(
    pen,
    Array.from({ length: rows + 1 }, (_, i) => {
      const a = (i / rows - 0.5) * Math.PI;
      return [z + r * Math.sin(a), Math.max(0.02 * r, r * Math.cos(a))];
    }),
    paint,
    { x, y, glow },
  );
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
    { cap: joint },
  );
  if (!pen.near) return;
  // Bolts round the ring. Their size never changes, only how many there are.
  const bolts = Math.min(24, Math.round(r * 5));
  for (let i = 0; i < bolts; i++) {
    const a = (i * Math.PI * 2) / bolts;
    pen.b.box(0.965 * r * Math.cos(a), 0.965 * r * Math.sin(a), 0.13 * r, 0.05 * r, 0.05 * r, 0.05 * r, steel);
  }
}
