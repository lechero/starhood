import { Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, turned, type Ctx, type Place } from '../kit';
import { black } from './barracuda-ii-paint';

// The body of the attack boat as one surface, and the ways to work on it. A point
// of her skin is a station and a turn: 0 along the keel, a quarter on the port
// shoulder, a half on her back and three quarters on the starboard shoulder.

/** Her lines: half beam, top, bottom, the height of her shoulder, and how round she is there, from a soft lozenge at 0 to a circle at 1. */
const lines = [
  [20, 6.6, 6.6, -6.6, 0, 1],
  [34, 8.4, 8, -8.2, 0, 1],
  [52, 12, 10.2, -10.8, 0, 0.8],
  [76, 16.2, 12.4, -13.2, -0.4, 0.35],
  [104, 18, 13.2, -14.2, -0.6, 0.12],
  [176, 18, 13.2, -14.2, -0.6, 0.12],
  [204, 17, 12.9, -13.8, -0.7, 0.3],
  [240, 15, 12, -12.8, -1, 1],
];
/** Where the bow begins to close, and how blunt it is. */
const SHOULDER = 184,
  NOSE = 239.6;
const closing = (s: number) => {
  const x = Math.max(0, Math.min(1, (s - SHOULDER) / (NOSE - SHOULDER)));
  return (1 - x ** 2.6) ** 0.52;
};

/** The soft lozenge, a quarter at a time, with its points evenly apart: [out, up] from the keel to her shoulder and on to her back. */
const quarter = 96;
const lozenge = (() => {
  const corners: [number, number][] = [
    [0, -1],
    [0.34, -1],
    [1, 0],
    [0.34, 1],
    [0, 1],
  ];
  const soft = [0, 0.62, 0.62, 0.62, 0];
  const line: [number, number][] = [];
  corners.forEach((p, i) => {
    if (!soft[i]) return void line.push(p);
    const reach = (q: [number, number]) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]),
        t = Math.min(soft[i], 0.5 * d) / d;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const a = reach(corners[i - 1]),
      b = reach(corners[i + 1]);
    for (let j = 0; j <= 48; j++) {
      const u = j / 48,
        v = 1 - u;
      line.push([v * v * a[0] + 2 * u * v * p[0] + u * u * b[0], v * v * a[1] + 2 * u * v * p[1] + u * u * b[1]]);
    }
  });
  const even = (part: [number, number][]) => {
    const long = [0];
    for (let i = 1; i < part.length; i++) long.push(long[i - 1] + Math.hypot(part[i][0] - part[i - 1][0], part[i][1] - part[i - 1][1]));
    return Array.from({ length: quarter + 1 }, (_, n) => {
      const d = (long.at(-1)! * n) / quarter;
      let i = 1;
      while (i < part.length - 1 && long[i] < d) i++;
      const t = (d - long[i - 1]) / (long[i] - long[i - 1] || 1);
      return [part[i - 1][0] + (part[i][0] - part[i - 1][0]) * t, part[i - 1][1] + (part[i][1] - part[i - 1][1]) * t] as const;
    });
  };
  const low = line.filter(([, z]) => z <= 1e-9),
    high = line.filter(([, z]) => z >= -1e-9);
  const wide = Math.max(...line.map(([y]) => y));
  return [even(low), even(high)].map((q) => q.map(([y, z]) => [y / wide, z] as const));
})();

/** A point of her skin, as far out of it as asked. */
export function spot(s: number, turn: number, lift = 0): Vec3 {
  const on = (s: number, turn: number): Vec3 => {
    const [, half, top, bottom, mid, round] = kit.ease(lines, Math.max(lines[0][0], Math.min(NOSE, s))),
      q = closing(s);
    let t = ((turn % 1) + 1) % 1;
    const side = t > 0.5 ? -1 : 1;
    if (t > 0.5) t = 1 - t;
    const n = t * 4 * quarter,
      [part, k] = n <= quarter ? [0, n] : [1, n - quarter];
    const i = Math.min(quarter - 1, Math.floor(k)),
      f = k - i;
    const a = lozenge[part][i],
      b = lozenge[part][i + 1];
    const y = (a[0] + (b[0] - a[0]) * f) * (1 - round) + Math.sin(t * 2 * Math.PI) * round,
      z = (a[1] + (b[1] - a[1]) * f) * (1 - round) - Math.cos(t * 2 * Math.PI) * round;
    return [at(s), side * y * half * q, mid + z * (z > 0 ? top - mid : mid - bottom) * q];
  };
  const p = on(s, turn);
  if (!lift) return p;
  const e = Math.min(0.4, (NOSE - s) / 3 + 1e-4);
  const along = new Vector3(...on(s + e, turn)).sub(new Vector3(...on(s - e, turn))),
    across = new Vector3(...on(s, turn + 0.004)).sub(new Vector3(...on(s, turn - 0.004)));
  const out = along.cross(across).normalize();
  if (out.y * p[1] + out.z * (p[2] + 0.6) < 0) out.negate();
  return [p[0] + out.x * lift, p[1] + out.y * lift, p[2] + out.z * lift];
}
/** How far it is round her at a station, for one whole turn. */
const girth = (s: number, turn: number) => {
  const a = spot(s, turn - 0.01),
    b = spot(s, turn + 0.01);
  return Math.hypot(a[1] - b[1], a[2] - b[2]) / 0.02;
};

/**
 * A place on her skin, for the parts of the kit. Up is up on a side, and towards the
 * bow on her back and under her keel.
 */
export function skin(s: number, turn: number): Place {
  const t = ((turn % 1) + 1) % 1,
    flat = Math.abs(t - 0.5) < 0.09 || t < 0.09 || t > 0.91;
  return (a, u, lift) => {
    if (flat) return spot(s + u, t + a / girth(s + u, t), lift);
    const side = t < 0.5 ? 1 : -1,
      v = s - side * a;
    return spot(v, t + (side * u) / girth(v, t), lift);
  };
}

/** A plate that stands off a surface and bends with it, with a slope round its edge. */
export function stood(c: Ctx, place: Place, w: number, h: number, lift: number, hex: number, o: { rim?: number; bevel?: number; step?: number } = {}) {
  const bevel = o.bevel ?? lift,
    nx = cut(c, w, o.step ?? 3),
    ny = cut(c, h, o.step ?? 3);
  const along = (n: number, long: number, k: number) => Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * (long - 2 * k));
  const xs = along(nx, w, bevel),
    ys = along(ny, h, bevel);
  c.b.patch(ys.map((u) => xs.map((a) => place(a, u, lift))), hex);
  const [x0, x1] = along(1, w, 0),
    [y0, y1] = along(1, h, 0);
  const grow = (v: number, long: number) => (v * long) / (long - 2 * bevel),
    middle = from(place(0, 0, -0.1));
  for (const [u, foot] of [
    [ys[0], y0],
    [ys[ny], y1],
  ])
    c.b.patch(facing([xs.map((a) => place(a, u, lift)), xs.map((a) => place(grow(a, w), foot, -0.05))], middle), o.rim ?? hex);
  for (const [a, foot] of [
    [xs[0], x0],
    [xs[nx], x1],
  ])
    c.b.patch(facing([ys.map((u) => place(a, u, lift)), ys.map((u) => place(foot, grow(u, h), -0.05))], middle), o.rim ?? hex);
}
/** A flat eight-sided array, as all her sisters have on their towers. Hers lies flush and is dark. */
export function array(c: Ctx, place: Place, r: number, face: number, rim: number) {
  const ring = (k: number, lift: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4,
        q = (k * r) / Math.cos(Math.PI / 8);
      return [q * Math.cos(a), q * Math.sin(a), lift] as const;
    });
  const sides = c.fine ? 3 : 1;
  const on = (points: (readonly [number, number, number])[]) =>
    points.slice(1).flatMap((p, i) => Array.from({ length: sides }, (_, j) => points[i].map((v, n) => v + ((p[n] - v) * j) / sides))).concat([[...points[8]]]).map(([a, u, l]) => place(a, u, l));
  c.b.patch([on(ring(1.12, -0.02)), on(ring(1.05, 0.28)), on(ring(0.94, 0.28))], rim);
  c.b.patch([on(ring(0.94, 0.28)), on(ring(0.94, 0.1))], black.pit);
  c.b.patch((c.fine ? [0.94, 0.62, 0.31, 0] : [0.94, 0]).map((k) => on(ring(k, 0.12))), face);
  if (c.fine) for (const q of [0, 1]) drawn(c, (a, u, l) => turned(place, q)(a, u, l + 0.1), [[-0.9 * r, 0], [0.9 * r, 0]], 0.14, rim, 1, 2);
}
/** A ring of paint. */
export function hoop(c: Ctx, place: Place, r: number, wide: number, hex: number, n = 1) {
  const m = c.fine ? 32 : 12;
  c.b.patch(
    [r + wide / 2, r - wide / 2].map((d) => Array.from({ length: m + 1 }, (_, i) => place(d * Math.cos((i * 2 * Math.PI) / m), d * Math.sin((i * 2 * Math.PI) / m), 0.05 * n))),
    hex,
    coat(n),
  );
}

/** Which way a face should look: one way, or the way from a spot inside. */
type Out = Vec3 | ((p: Vec3) => Vec3);
export const from =
  (c: Vec3): Out =>
  (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
/**
 * The same sheet, with its faces to the outside. A face that looks inwards is drawn
 * all the same, but the sun of the encyclopedia puts it in the shadow of what it lies on.
 */
export function facing(rows: Vec3[][], out: Out): Vec3[][] {
  let sum = 0;
  const [u, v] = [new Vector3(), new Vector3()];
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i + 1 < rows[j].length; i++) {
      const p = rows[j][i],
        q = rows[j + 1][i + 1];
      u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const [a, b] = [rows[j][i + 1], rows[j + 1][i]];
      v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const way = typeof out === 'function' ? out([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]) : out;
      sum += u.cross(v).dot(v.set(...way));
    }
  return sum < 0 ? rows.map((r) => [...r].reverse()) : rows;
}
/** Out of a place, at a spot on it. */
const over = (place: Place, a = 0, u = 0): Vec3 => {
  const [p, q] = [place(a, u, 0), place(a, u, 1)];
  return [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
};

/** How many cells a length is cut in, so that what is laid on a curve follows it. */
const cut = (c: Ctx, long: number, step: number) => Math.max(1, Math.ceil(long / (c.fine ? step : step * 3)));
/** Paint that bends with the surface under it. */
export function laid(c: Ctx, place: Place, w: number, h: number, hex: number, n = 1, o: { glow?: number; lift?: number; step?: number } = {}) {
  const nx = cut(c, w, o.step ?? 2),
    ny = cut(c, h, o.step ?? 2);
  const rows = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => place((i / nx - 0.5) * w, (j / ny - 0.5) * h, o.lift ?? 0.05 * n)));
  c.b.patch(rows, hex, o.glow ?? coat(n));
}
/** A line of paint through points of a place. */
export function drawn(c: Ctx, place: Place, points: [number, number][], wide: number, hex: number, n = 1, step = 3) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      u = (-(b[1] - a[1]) / long) * (wide / 2),
      v = ((b[0] - a[0]) / long) * (wide / 2);
    const m = cut(c, long, step);
    const rows = Array.from({ length: m + 1 }, (_, j) => {
        const x = a[0] + ((b[0] - a[0]) * j) / m,
          y = a[1] + ((b[1] - a[1]) * j) / m;
        return [place(x - u, y - v, 0.05 * n), place(x + u, y + v, 0.05 * n)];
      });
    c.b.patch(facing(rows, over(place, a[0], a[1])), hex, coat(n));
  }
}

/** The turn at which her skin is so far out from her middle line, on her back or under her keel. */
function turnAt(s: number, y: number, up: number) {
  let [lo, hi] = [0, 0.25];
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (spot(s, mid)[1] < Math.abs(y)) lo = mid;
    else hi = mid;
  }
  return up > 0 ? 0.5 - lo : lo;
}
/** How high her skin is there. */
const heightAt = (s: number, y: number, up: number) => spot(s, turnAt(s, y, up))[2];

/** A long flat deck that stands on her back, or under her keel: stations with its half width and how far it stands out. */
export type Ridge = { knots: number[][]; up: number };
const at2 = ({ knots, up }: Ridge, s: number) => {
  const [, w, rise] = kit.ease(knots, s);
  return { w, z: spot(s, up > 0 ? 0.5 : 0)[2] + up * rise };
};
export function ridge(c: Ctx, r: Ridge, tone: (s: number, y: number) => number) {
  const marks = kit.stops(r.knots, c.fine ? 2.4 : 14);
  // From the skin over a round rim on to the flat.
  const rim = c.fine
    ? [
        [2.9, -0.02],
        [2.1, 0.22],
        [1.4, 0.5],
        [0.75, 0.77],
        [0.2, 0.93],
        [-0.5, 1],
      ]
    : [
        [2.9, -0.02],
        [1, 0.66],
        [-0.5, 1],
      ];
  const rows = marks.map((s) => {
    const { w, z } = at2(r, s),
      half = rim.map(([out, k]) => {
        const y = Math.max(0.02, w + out * Math.min(1, w / 5));
        return [y, heightAt(s, y, r.up) * (1 - k) + z * k] as const;
      });
    const flat = (c.fine ? [0.55, 0] : [0]).map((k) => [k * half.at(-1)![0], z] as const);
    const port = [...half, ...flat];
    return [...port.map(([y, h]): Vec3 => [at(s), r.up * y, h]), ...port.slice(0, -1).reverse().map(([y, h]): Vec3 => [at(s), -r.up * y, h])];
  });
  c.b.shell(rows, (j, i) => tone((marks[j] + marks[j + 1]) / 2, (rows[j][i][1] + rows[j][i + 1][1]) / 2), { open: true });
}
/** A place on the flat of it, with its up to the bow. */
export const onRidge =
  (r: Ridge, s: number, y = 0): Place =>
  (a, u, lift) => [at(s + u), y - r.up * a, at2(r, s + u).z + r.up * lift];

/** A hole of four sides in her skin, and a place that lies on it: ahead, up, and out. The edges of the hole are where the place has them. */
export function lane(s0: number, turn: number) {
  const m = new Vector3(...spot(s0, turn)),
    up = new Vector3(...spot(s0, turn + 0.01)).sub(new Vector3(...spot(s0, turn - 0.01)));
  const side = turn < 0.5 ? 1 : -1;
  up.setX(0).normalize().multiplyScalar(side);
  const out = new Vector3(0, up.z, -up.y).multiplyScalar(side);
  const on = (ahead: number, u: number, lift: number): Vec3 => {
    let [lo, hi] = [turn - side * 0.12, turn + side * 0.12];
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2,
        p = new Vector3(...spot(s0 + ahead, mid)).sub(m);
      if (p.dot(up) < u) lo = mid;
      else hi = mid;
    }
    const p = spot(s0 + ahead, (lo + hi) / 2);
    return [p[0], p[1] + out.y * lift, p[2] + out.z * lift];
  };
  return {
    on,
    out: out.toArray() as Vec3,
    cut(c: Ctx, long: number, high: number, deep: number) {
      c.b.cutRoom([m.x + long / 2, m.y, m.z], [1, 0, 0], up.toArray() as Vec3, out.toArray() as Vec3, long, high, deep);
    },
  };
}

/** The whole skin. `tone` answers with the paint of a cell, or -1 for a hole. */
export function body(c: Ctx, marks: number[], around: number, tone: (s: number, turn: number) => number) {
  const rows = marks.map((s) => Array.from({ length: around + 1 }, (_, i) => spot(s, i / around)));
  const paint = (j: number, i: number) => tone((marks[j] + marks[j + 1]) / 2, (i + 0.5) / around);
  c.b.shell(rows.map((r) => r.slice(0, around)), paint);
}
/** Her stations: one for each row of tiles, and close together where her bow bends. */
export function stations(c: Ctx) {
  const step = c.fine ? 3 : 12,
    n = c.fine ? 14 : 6,
    from = 219;
  const run = Array.from({ length: (from - 24) / step + 1 }, (_, i) => 24 + i * step);
  const nose = Array.from({ length: n }, (_, i) => from + (NOSE - from) * Math.sin(((i + 1) / n) * (Math.PI / 2)));
  return [20, ...run, ...nose];
}
