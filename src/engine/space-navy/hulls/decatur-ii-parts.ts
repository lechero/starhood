import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder } from '../../aurora/mesh';
import * as kit from '../../classes/kit';
import { at, coat, lamp, moved, paint, patch, steady, turned, type Ctx, type Place } from '../kit';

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
  kit.tube(c, foot, tip, r, paint.shaded, { r2: r * 0.45, seg: c.fine ? 6 : 3, open: !c.fine });
}

/** A white dome on a short neck, with an aerial of her satellites under it. */
export function dome(c: Ctx, s: number, y: number, z: number, r: number) {
  const arc = c.fine ? [-0.55, -0.25, 0.05, 0.35, 0.62, 0.84, 0.96, 1] : [-0.4, 0.3, 0.8, 1];
  kit.spin(c, s, y, z, [[r * 0.72, -0.2], [r * 0.66, r * 0.34], ...arc.map((t) => [r * Math.sqrt(1 - t * t), r * (0.86 + t)])], paint.white, { seg: c.fine ? 20 : 9 });
}

/**
 * A lamp: eight faces about its middle. The harbor draws one that is `steady` or that blinks
 * larger from afar. Up close so much light would wash out its color, so there it has less.
 */
export function bulb(c: Ctx, [x, y, z]: Vec3, r: number, hex: number, glow = steady) {
  c.b.patch(lamp(x, y, z, r), hex, c.fine ? Math.min(glow, hex === paint.white ? 1.6 : 0.9) : glow);
}

type Shell = Parameters<HullBuilder['shell']>;
/** A builder that turns every sheet of points so that it looks the way `out` says. */
class Facing extends HullBuilder {
  private out: (p: Vec3) => Vec3;
  constructor(out: (p: Vec3) => Vec3) {
    super();
    this.out = out;
  }
  /** Whether most of a sheet looks the other way. */
  private wrong(rows: Vec3[][], cells: number) {
    let sum = 0;
    for (let j = 0; j + 1 < rows.length; j++)
      for (let i = 0; i < cells; i++) {
        const k = (i + 1) % rows[j].length,
          [p, q, r, s] = [rows[j][i], rows[j][k], rows[j + 1][k], rows[j + 1][i]].map(v);
        const middle = p.clone().add(q).add(r).add(s).divideScalar(4);
        sum += r.sub(p).cross(s.sub(q)).dot(v(this.out(middle.toArray() as Vec3)));
      }
    return sum < 0;
  }
  override patch(rows: Vec3[][], hex: number, glow = 0) {
    super.patch(this.wrong(rows, rows[0].length - 1) ? rows.map((row) => [...row].reverse()) : rows, hex, glow);
  }
  override shell(rings: Vec3[][], hex: Shell[1], o: Shell[2] = {}) {
    const n = rings[0].length;
    if (!this.wrong(rings, o.open ? n - 1 : n)) return super.shell(rings, hex, o);
    // Turned round, its cells count from the other end.
    const back = <T,>(tone: T | ((j: number, i: number) => number)) =>
      typeof tone === 'function' ? (j: number, i: number) => (tone as (j: number, i: number) => number)(j, (2 * n - 2 - i) % n) : tone;
    super.shell(rings.map((ring) => [...ring].reverse()), back(hex) as Shell[1], { ...o, glow: back(o.glow) as number | undefined });
  }
}
/**
 * What `build` makes, with the front of every face to where `out` points. A face that is
 * wound inside out is drawn all the same, but the finish gives it the wrong shadow.
 */
export function facing<T>(c: Ctx, out: (p: Vec3) => Vec3, build: (c: Ctx) => T): T {
  const b = new Facing(out),
    made = build({ ...c, b });
  c.b.graft(b, new Matrix4());
  return made;
}
/** Away from a line that runs from her stern to her bow at this height, and at its ends away from this station. */
export const away =
  (z: number, s = 120) =>
  (p: Vec3): Vec3 => [(p[0] - at(s)) * 0.01, p[1], p[2] - z];

/** A builder whose parts stand in the light of a room, where the sun does not come. */
class Indoors extends HullBuilder {
  override patch(rows: Vec3[][], hex: number, glow = 0) {
    super.patch(rows, hex, Math.max(glow, 0.24));
  }
  override shell(rings: Vec3[][], hex: Shell[1], o: Shell[2] = {}) {
    super.shell(rings, hex, { ...o, glow: o.glow ?? 0.24 });
  }
}
/** The same part, in the light of a bay. */
export const indoors =
  (build: (c: Ctx) => void) =>
  (c: Ctx): void => {
    const room = new Indoors();
    build({ ...c, b: room });
    c.b.graft(room, new Matrix4());
  };

/** Dark enough that the sun does not turn it white when it stands square to it. */
export const arrayFace = 0x4a555e;
/**
 * One of her eyes: a flat eight-sided radar. The one in the kit is as pale as the wall it
 * hangs on. This one has a dark face in a pale frame, with the seams of its tiles.
 */
export function array(c: Ctx, place: Place, w: number, h = w) {
  const ring = (k: number, lift: number): Vec3[] =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4,
        r = 0.5 / Math.cos(Math.PI / 8);
      return place(w * k * r * Math.cos(a), h * k * r * Math.sin(a), lift);
    });
  const face = (edge: Vec3[], lift: number, hex: number, glow = 0) => c.b.patch([edge, edge.map(() => place(0, 0, lift))], hex, glow);
  if (!c.fine) {
    // From afar a pale frame and a dark face.
    for (let i = 0; i < 8; i++) c.b.quad(ring(1.1, -0.05)[i], ring(1.1, -0.05)[i + 1], ring(0.93, 0.5)[i + 1], ring(0.93, 0.5)[i], paint.pale);
    return face(ring(0.93, 0.5), 0.5, arrayFace);
  }
  // Flat frames have hard corners, so each of their rings is a strip of its own.
  for (const [a, b, hex] of [
    [ring(1.1, -0.05), ring(1.08, 0.5), paint.haze],
    [ring(1.08, 0.5), ring(1.02, 0.6), paint.pale],
    [ring(1.02, 0.6), ring(0.93, 0.6), paint.pale],
    [ring(0.93, 0.6), ring(0.9, 0.28), paint.gap],
  ] as const)
    for (let i = 0; i < 8; i++) c.b.quad(a[i], a[i + 1], b[i + 1], b[i], hex);
  face(ring(0.9, 0.28), 0.28, arrayFace);
  for (const q of [0, 1])
    for (const k of [-0.27, 0, 0.27]) {
      const [across, long] = q ? [h, w] : [w, h];
      const t = turned(place, q);
      patch(c, moved(t, k * across, 0), k ? 0.1 : 0.2, long * (k ? 0.8 : 0.9), paint.gap, coat(1), 0.33);
    }
}

/** A dish on a post that guides a missile for the last part of its way. It looks along `turn` and `tilt`, in radians. */
export function director(c: Ctx, s: number, y: number, z: number, r: number, turn: number, tilt = 0.35) {
  const n = c.fine ? 22 : 9;
  kit.spin(c, s, y, z, [[r * 0.75, -0.2], [r * 0.75, r * 0.2], [r * 0.42, r * 0.45], [r * 0.4, r * 1.05], [0, r * 1.05]], paint.haze, { seg: c.fine ? 14 : 6 });
  const way = new Vector3(Math.cos(turn) * Math.cos(tilt), Math.sin(turn) * Math.cos(tilt), Math.sin(tilt)),
    right = new Vector3(0, 0, 1).cross(way).normalize(),
    up = way.clone().cross(right),
    hub = new Vector3(at(s), y, z + r * 1.35);
  const ring = (radius: number, out: number): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return hub.clone().addScaledVector(right, radius * Math.cos(a)).addScaledVector(up, radius * Math.sin(a)).addScaledVector(way, out).toArray() as Vec3;
    });
  c.b.patch([ring(r * 0.3, -r * 0.55), ring(r * 0.5, -r * 0.4), ring(r * 0.55, -r * 0.1), ring(r, r * 0.36)], paint.haze);
  c.b.patch([ring(r, r * 0.36), ring(r * 0.94, r * 0.36)], paint.white);
  c.b.patch([ring(r * 0.94, r * 0.36), ring(r * 0.5, r * 0.05), ring(0.001, -r * 0.06)], paint.pale);
  if (c.fine) kit.tube(c, hub.toArray() as Vec3, hub.clone().addScaledVector(way, r * 0.7).toArray() as Vec3, r * 0.07, paint.shaded, { r2: r * 0.12, seg: 6 });
}

/** A rail round the edge of a roof, along points at the height of its foot. */
export function rail(c: Ctx, points: Vec3[], high = 0.75) {
  if (!c.fine) return;
  const top = (p: Vec3, k = 1): Vec3 => [p[0], p[1], p[2] + high * k];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]],
      n = Math.max(1, Math.round(v(a).distanceTo(v(b)) / 2.2));
    for (const k of [0.55, 1]) kit.tube(c, top(a, k), top(b, k), 0.05, paint.pale, { seg: 3, open: true });
    for (let j = i ? 1 : 0; j <= n; j++) {
      const p = mix(a, b, j / n);
      kit.tube(c, p, top(p), 0.06, paint.pale, { seg: 3, open: true });
    }
  }
}
