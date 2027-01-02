import { Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, moved, paint, patch, type Ctx, type Place } from '../kit';

// What the Farragut needs and the kit of the fleet does not have: a house whose edges
// catch the light and whose walls may have doors, and the small things that stand on it.

/** One level of a house: a rectangle with its corners cut off at 45 degrees, at the front by `cut` and at the back by `aft`. */
export type Tier = { z: number; s0: number; s1: number; w: number; cut: number; aft?: number };
/** A face of a house as a place: its middle is halfway along and halfway up. */
export type Wall = { place: Place; w: number; h: number; on(t: number, u: number, lift?: number): Vec3 };
export type Keep = (tier: number, face: number) => Wall;

const v = (p: Vec3) => new Vector3(...p);
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * A house with flat faces. Her upright edges are broken by a narrow bevel, so that each
 * draws a line of light. A paint of -1 leaves a face open, for a wall with doors in it.
 * Faces are counted as in `house` of the kit: from the front, round by port.
 */
export function keep(c: Ctx, tiers: Tier[], tone: number | ((tier: number, face: number) => number), roof: number = paint.shaded, bevel = 0.32): Keep {
  const color = typeof tone === 'number' ? () => tone : tone;
  const rings = tiers.map(({ z, s0, s1, w, cut, aft = cut }) => {
    const h = w / 2;
    return (
      [
        [s1, cut - h],
        [s1, h - cut],
        [s1 - cut, h],
        [s0 + aft, h],
        [s0, h - aft],
        [s0, aft - h],
        [s0 + aft, -h],
        [s1 - cut, -h],
      ] as const
    ).map(([s, y]): Vec3 => [at(s), y, z]);
  });
  // Two points for a corner, one along each of its edges.
  const split = (ring: Vec3[]) =>
    ring.map((p, i) => {
      const near = (q: Vec3) => mix(p, q, Math.min(0.3, bevel / (v(p).distanceTo(v(q)) || 1)));
      return [near(ring[(i + 7) % 8]), near(ring[(i + 1) % 8])] as const;
    });
  const fine = c.fine && bevel > 0,
    cut = rings.map(split);
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8,
        hex = color(j, i);
      if (fine) {
        const edge = hex < 0 ? paint.haze : hex;
        c.b.quad(cut[j][i][0], cut[j][i][1], cut[j + 1][i][1], cut[j + 1][i][0], edge);
      }
      if (hex < 0) continue;
      if (fine) c.b.quad(cut[j][i][1], cut[j][n][0], cut[j + 1][n][0], cut[j + 1][i][1], hex);
      else c.b.quad(rings[j][i], rings[j][n], rings[j + 1][n], rings[j + 1][i], hex);
    }
  kit.cap(c, fine ? cut.at(-1)!.flat() : rings.at(-1)!, roof);
  return (tier, face) => {
    const [a, b] = [rings[tier][face], rings[tier][(face + 1) % 8]],
      [d, e] = [rings[tier + 1][face], rings[tier + 1][(face + 1) % 8]];
    const spot = (t: number, u: number) => mix(mix(a, b, t), mix(d, e, t), u);
    const along = v(spot(1, 0.5)).sub(v(spot(0, 0.5))),
      w = along.length();
    along.normalize();
    const up = v(spot(0.5, 1)).sub(v(spot(0.5, 0)));
    up.addScaledVector(along, -up.dot(along));
    const h = up.length();
    up.normalize();
    const out = along.clone().cross(up),
      middle = v(spot(0.5, 0.5));
    return {
      w,
      h,
      place: (x, y, lift) => middle.clone().addScaledVector(along, x).addScaledVector(up, y).addScaledVector(out, lift).toArray() as Vec3,
      on: (t, u, lift = 0) => v(spot(t, u)).addScaledVector(out, lift).toArray() as Vec3,
    };
  };
}

/** The same place, so much further out. */
export const off =
  (place: Place, by: number): Place =>
  (a, u, lift) =>
    place(a, u, lift + by);

/** A box that stands on a place: so wide, so tall and so high, with its top drawn in by a bevel. */
export function block(c: Ctx, place: Place, w: number, h: number, high: number, hex: number, o: { bevel?: number; top?: number; foot?: number } = {}) {
  const ring = (k: number, lift: number): Vec3[] => [
    place(-w / 2 + k, -h / 2 + k, lift),
    place(w / 2 - k, -h / 2 + k, lift),
    place(w / 2 - k, h / 2 - k, lift),
    place(-w / 2 + k, h / 2 - k, lift),
  ];
  const bevel = o.bevel ?? 0,
    rings = [ring(0, o.foot ?? -0.1), ring(0, high - bevel * 0.8), ...(bevel ? [ring(bevel, high)] : [])];
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < 4; i++) c.b.quad(rings[j][i], rings[j][(i + 1) % 4], rings[j + 1][(i + 1) % 4], rings[j + 1][i], hex);
  const top = rings.at(-1)!;
  c.b.quad(top[0], top[1], top[2], top[3], o.top ?? hex);
}

/** A row of panes with posts between them, in a dark band across a face. Lit from inside. */
export function panes(c: Ctx, wall: Wall, n: number, [u0, u1]: [number, number], [t0, t1]: [number, number] = [0.04, 0.96], glow = 0.62) {
  const band = (a: number, b: number, lo: number, hi: number, lift: number, hex: number, light: number) =>
    c.b.quad(wall.on(a, lo, lift), wall.on(b, lo, lift), wall.on(b, hi, lift), wall.on(a, hi, lift), hex, light);
  if (!c.fine) return band(t0, t1, u0, u1, 0.12, paint.glass, glow);
  const edge = (u1 - u0) * 0.14;
  band(t0, t1, u0 - edge, u1 + edge, 0.08, paint.gap, coat(1));
  for (let i = 0; i < n; i++) {
    const a = t0 + ((t1 - t0) * (i + 0.13)) / n,
      b = t0 + ((t1 - t0) * (i + 0.87)) / n;
    band(a, b, u0, u1, 0.14, paint.glass, glow * (i % 4 === 1 ? 0.72 : 1));
  }
}

/** Slats over an opening: where air, gas or heat goes out. */
export function louvers(c: Ctx, place: Place, w: number, h: number, n: number) {
  patch(c, place, w, h, paint.gap, coat(1), 0.06);
  if (!c.fine) return;
  for (let i = 0; i < n; i++) {
    const u = -h / 2 + (h * (i + 0.5)) / n,
      half = (h / n) * 0.36;
    c.b.quad(place(-w * 0.46, u - half, 0.12), place(w * 0.46, u - half, 0.12), place(w * 0.46, u + half, 0.42), place(-w * 0.46, u + half, 0.42), paint.shaded);
  }
  for (const k of [-1, 1]) block(c, moved(place, k * w * 0.48, 0), w * 0.05 + 0.12, h * 1.04, 0.45, paint.haze);
}

/** A door for people, 2 m high, with its frame and a lamp over it. It says how large all the rest is. */
export function door(c: Ctx, place: Place) {
  if (!c.fine) return;
  block(c, place, 1, 1.7, 0.12, paint.pale);
  patch(c, place, 0.66, 1.3, paint.shaded, coat(1), 0.14);
  patch(c, moved(place, 0, 1.15), 0.5, 0.2, paint.warm, 1.5, 0.16);
}

/** A flat square hatch. */
export function hatch(c: Ctx, place: Place, w: number, h: number, hex: number = paint.shaded) {
  if (!c.fine) return;
  block(c, place, w, h, 0.22, hex, { bevel: 0.14 });
}

/** A whip antenna, thin and leaning. */
export function whip(c: Ctx, foot: Vec3, tip: Vec3, r = 0.14) {
  kit.tube(c, foot, tip, r, paint.shaded, { r2: r * 0.45, seg: c.fine ? 6 : 4 });
}

/** A white dome on a short neck, with an aerial of her satellites under it. */
export function dome(c: Ctx, s: number, y: number, z: number, r: number) {
  const arc = c.fine ? [-0.55, -0.25, 0.05, 0.35, 0.62, 0.84, 0.96, 1] : [-0.5, 0.2, 0.8, 1];
  kit.spin(c, s, y, z, [[r * 0.72, -0.2], [r * 0.66, r * 0.34], ...arc.map((t) => [r * Math.sqrt(1 - t * t), r * (0.86 + t)])], paint.white, { seg: c.fine ? 20 : 9 });
}
