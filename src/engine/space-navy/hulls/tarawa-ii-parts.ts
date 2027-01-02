import type { Vec3 } from '../../../lib/astro/kepler';
import * as classes from '../../classes/kit';
import * as kit from '../kit';
import { at, closeIn, coat, moved, paint, patch, raised, turned, type Ctx, type Place } from '../kit';
import { facing, inside, member, octagon, rim, solid } from './mudskipper-parts';

// Parts of the assault ship that she has many of. Seen from a flight over the harbor
// each is a few plates, because forty of anything is forty times its triangles.

/** An eight-sided plate on a place, so wide and so tall, from one lift to another. */
function disc(c: Ctx, place: Place, w: number, h: number, lift: number, hex: number, rimmed: number, glow = 0) {
  const ring = (k: number, l: number): Vec3[] => octagon(w * k, h * k, Math.min(w, h) * 0.29 * k).map(([a, u]) => place(a, u, l));
  const [foot, top] = [ring(1, 0), ring(0.9, lift)],
    under = place(0, 0, -5);
  foot.forEach((p, i) => facing(c, under, [p, foot[(i + 1) % 8], top[(i + 1) % 8], top[i]], rimmed));
  for (const [i, j, k, l] of [
    [0, 1, 6, 7],
    [1, 2, 5, 6],
    [2, 3, 4, 5],
  ])
    facing(c, under, [top[i], top[j], top[k], top[l]], hex, glow);
}

export const eye = (c: Ctx, place: Place, w: number, h = w) => (c.fine ? kit.radar(c, place, w, h) : disc(c, place, w, h, 0.4, paint.pale, paint.gap));
export const door = (c: Ctx, place: Place, r: number) => (c.fine ? kit.collar(c, place, r) : disc(c, place, 2.3 * r, 2.3 * r, 0.35 * r, paint.belt, paint.pale));

/** Four small bells on a plinth. */
export function jets(c: Ctx, place: Place, size: number) {
  raised(c, place, size * 1.5, size * 1.5, size * 0.5, paint.pale, { bevel: size * 0.3, rim: paint.shaded });
  const ring = (q: number, r: number, out: number): Vec3[] =>
    Array.from({ length: 12 }, (_, i) => turned(place, q)(size * r * Math.cos((i * Math.PI) / 6), size * out, size * (0.42 + r * Math.sin((i * Math.PI) / 6))));
  for (let q = 0; q < 4; q++)
    if (c.fine) {
      solid(c, [ring(q, 0.16, 0.5), ring(q, 0.24, 0.8), ring(q, 0.31, 1.04)], paint.belt, { ends: [false, false] });
      const way = turned(place, q),
        out = way(0, 1, 0).map((v, i) => v - way(0, 0, 0)[i]) as Vec3;
      rim(c, ring(q, 0.31, 1.04), ring(q, 0.26, 1.03), out, paint.shaded);
      solid(inside(c), [ring(q, 0.26, 1.03), ring(q, 0.06, 0.7)], paint.tar, { ends: [false, false] });
    } else patch(c, moved(turned(place, q), 0, size * 0.82), size * 0.5, size * 0.44, paint.tar, coat(1), size * 0.3);
}

/** A close-in gun in its white dome. */
export function gun(c: Ctx, s: number, y: number, z: number, size: number, aim: number) {
  if (c.fine) return closeIn(c, s, y, z, size, aim);
  const ring = (r: number, h: number): Vec3[] => Array.from({ length: 6 }, (_, i) => [at(s) + r * size * Math.cos((i * Math.PI) / 3), y + r * size * Math.sin((i * Math.PI) / 3), z + h * size]);
  solid(c, [ring(1, 0), ring(0.85, 2.6), ring(0.3, 3.5)], paint.white, { ends: [false, true] });
  c.b.box(at(s) + aim * 1.6 * size, y, z + 1.5 * size, 1.9 * size, 0.5 * size, 0.5 * size, paint.gap);
}

/** A radiator that lies folded against her: a dark panel, the pipes along it, and the hot edge at the top where the heat comes in. */
export function cooler(c: Ctx, place: Place, w: number, h: number) {
  raised(c, place, w, h, 0.5, paint.panel, { bevel: 0.2, rim: paint.shaded });
  patch(c, moved(place, 0, h / 2 - 0.9), w - 1, 0.7, paint.ember, 0.9, 0.6);
  const n = c.fine ? 11 : 4;
  for (let i = 0; i < n; i++) {
    const pipe = moved(place, ((i + 0.5) / n - 0.5) * (w - 0.8), -0.5);
    if (c.fine) raised(c, (a, u, l) => pipe(a, u, 0.45 + l), 0.5, h - 2.2, 0.4, paint.shaded, { bevel: 0.16 });
    else patch(c, pipe, 0.8, h - 2.2, paint.shaded, coat(1), 0.6);
  }
}

/** A white dome that listens: a radius, and where it stands. */
export function dome(c: Ctx, s: number, y: number, z: number, r: number) {
  const line = c.fine
    ? [[0.8, 0], [0.97, 0.3], [1, 0.62], [0.95, 0.98], [0.82, 1.3], [0.6, 1.57], [0.33, 1.74], [0, 1.8]]
    : [[0.8, 0], [1, 0.6], [0.72, 1.4], [0, 1.8]];
  classes.spin(c, s, y, z, line.map(([a, b]): [number, number] => [a * r, b * r]), paint.white, { seg: c.fine ? 24 : 7 });
}
/** A lander asleep in her alcove, as she is seen from a flight over the harbor: a box with two eyes and four drums. */
export function sleeper(c: Ctx, s: number, y: number, z: number, long: number) {
  const k = long / 240,
    up = z + 32 * k;
  const ring = (d: number, w: number, lo: number, hi: number): Vec3[] =>
    (
      [
        [-w, lo],
        [-w, hi],
        [w, hi],
        [w, lo],
      ] as const
    ).map(([a, b]): Vec3 => [at(s) + d * k, y + a * k, up + b * k]);
  solid(c, [ring(-114, 30, -18, 28), ring(70, 36, -26, 32), ring(116, 24, -22, 8)], (j, i) => (i === 3 ? paint.belt : j ? paint.pale : paint.haze), { ends: [true, true], cap: paint.yellow });
  for (const side of [-1, 1]) {
    patch(c, (a, u, l) => [at(s) + (84 + l) * k - u * 0.5, y + side * 20 * k - a, up + 30 * k + u], 24 * k, 26 * k, paint.glass, 0.5, 4);
    for (const d of [-62, 62]) c.b.box(at(s) + d * k, y + side * 52 * k, up + 12 * k, 44 * k, 27 * k, 27 * k, paint.shaded);
  }
}

/** An anchor, for rocks: nobody has found mud yet. It is so tall, and hangs on a plate of its own. */
export function anchor(c: Ctx, place: Place, size: number) {
  raised(c, place, 0.9 * size, 1.16 * size, 0.35, paint.shaded, { bevel: 0.25 });
  if (!c.fine) return patch(c, place, 0.2 * size, size, paint.pale, coat(1), 0.5);
  const spot = (a: number, u: number): Vec3 => place(a * size, u * size, 0.9);
  const [foot, out] = [place(0, 0, 0), place(0, 0, 1)],
    up = out.map((v, i) => v - foot[i]) as Vec3;
  const bar = (a: Vec3, b: Vec3, w0: number, w1: number) => member(c, a, b, [w0 * size, 1], [w1 * size, 0.8], paint.pale, { up });
  bar(spot(0, 0.5), spot(0, -0.44), 0.1, 0.13);
  for (const e of [-1, 1]) {
    bar(spot(0, -0.42), spot(e * 0.34, -0.26), 0.15, 0.12);
    bar(spot(e * 0.33, -0.3), spot(e * 0.35, 0.1), 0.2, 0.03);
  }
}
