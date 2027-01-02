import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder } from '../../aurora/mesh';
import * as kit from '../../classes/kit';
import { at, paint, sides, type Ctx, type Face, type Frame, type Hull, type Place } from '../kit';

// What the lander and the assault ship are built with, and the kit does not have.
// Everything here has its faces wound to look outwards, so that nothing falls into
// the shade of its own hull in the finish of the encyclopedia.

const v = (p: Vec3) => new Vector3(...p);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const middleOf = (points: Vec3[]) => points.reduce((sum, p) => sum.add(v(p)), new Vector3()).divideScalar(points.length);

/** The same builder, with every face turned over: for parts that are wound inside out, or rooms seen from within. */
export function inside(c: Ctx): Ctx {
  const { b } = c;
  const turned = Object.create(b) as HullBuilder;
  turned.patch = (rows, hex, glow) =>
    b.patch(
      rows.map((r) => [...r].reverse()),
      hex,
      glow,
    );
  turned.quad = (p, q, r, s, hex, glow) => b.quad(q, p, s, r, hex, glow);
  turned.shell = (rings, hex, o = {}) => {
    const n = rings[0].length,
      back = (i: number) => (o.open ? n - 2 - i : (2 * n - 2 - i) % n),
      { glow } = o;
    b.shell(
      rings.map((r) => [...r].reverse()),
      typeof hex === 'number' ? hex : (j, i) => hex(j, back(i)),
      { ...o, glow: typeof glow === 'function' ? (j, i) => glow(j, back(i)) : glow },
    );
  };
  return { ...c, b: turned };
}

/** A flat face with four corners that looks away from a point. */
export function facing(c: Ctx, from: Vec3, corners: [Vec3, Vec3, Vec3, Vec3], hex: number, glow = 0) {
  const [p, q, r, s] = corners;
  const out = v(r).sub(v(p)).cross(v(s).sub(v(q)));
  if (out.dot(middleOf(corners).sub(v(from))) >= 0) c.b.quad(p, q, r, s, hex, glow);
  else c.b.quad(q, p, s, r, hex, glow);
}
/** A flat face with any number of corners, round its middle. */
function lid(c: Ctx, from: Vector3, ring: Vec3[], hex: number, glow = 0) {
  const mid = middleOf(ring),
    out = v(ring[1]).sub(v(ring[0])).cross(mid.clone().sub(v(ring[1])));
  const way = out.dot(mid.clone().sub(from)) >= 0 ? ring : [...ring].reverse();
  const round = [...way, way[0]];
  c.b.patch([round, round.map(() => mid.toArray() as Vec3)], hex, glow);
}
/** Rings of as many corners each, one after the other, with flat faces and hard edges. Both ends are closed, unless told not to be. */
export function solid(
  c: Ctx,
  rings: Vec3[][],
  hex: number | ((j: number, i: number) => number),
  o: { ends?: [boolean, boolean]; cap?: number; glow?: number | ((j: number, i: number) => number) } = {},
) {
  const tone = typeof hex === 'number' ? () => hex : hex,
    light = typeof o.glow === 'function' ? o.glow : () => (o.glow as number | undefined) ?? 0;
  for (let j = 0; j + 1 < rings.length; j++) {
    const from = middleOf([...rings[j], ...rings[j + 1]]).toArray() as Vec3,
      n = rings[j].length;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        paint_ = tone(j, i);
      if (paint_ >= 0) facing(c, from, [rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]], paint_, light(j, i));
    }
  }
  const [first, last] = o.ends ?? [true, true],
    end = rings.length - 1;
  const cap = o.cap ?? tone(0, 0);
  if (first) lid(c, middleOf(rings[1]), rings[0], cap);
  if (last) lid(c, middleOf(rings[end - 1]), rings[end], o.cap ?? tone(end - 1, 0));
}

/** A square with its corners cut off, as eight points round a spot. */
export const octagon = (w: number, h: number, cut: number): [number, number][] => {
  const [a, b] = [w / 2, h / 2];
  return [
    [a - cut, -b],
    [a, cut - b],
    [a, b - cut],
    [a - cut, b],
    [cut - a, b],
    [-a, b - cut],
    [-a, cut - b],
    [cut - a, -b],
  ];
};
/** One of a machine's bones: a bar from one point to another, so wide and so high at each end, with its edges cut off. */
export function member(
  c: Ctx,
  a: Vec3,
  b: Vec3,
  [wa, ha]: [number, number],
  [wb, hb]: [number, number],
  hex: number,
  o: { up?: Vec3; cut?: number; cap?: number } = {},
) {
  const along = v(b).sub(v(a)).normalize(),
    across = v(o.up ?? [0, 0, 1])
      .cross(along)
      .normalize(),
    up = along.clone().cross(across);
  const ring = (p: Vec3, w: number, h: number): Vec3[] => {
    const cut = Math.min(w, h) * (o.cut ?? 0.22);
    const corners: [number, number][] = c.fine
      ? octagon(w, h, cut)
      : [
          [w / 2, -h / 2],
          [w / 2, h / 2],
          [-w / 2, h / 2],
          [-w / 2, -h / 2],
        ];
    return corners.map(([s, t]) => v(p).addScaledVector(across, s).addScaledVector(up, t).toArray() as Vec3);
  };
  solid(c, [ring(a, wa, ha), ring(b, wb, hb)], hex, { cap: o.cap ?? hex });
}
/** A plate cut out of a sheet: a flat outline that bulges nowhere inwards, and how thick it is. The edge of its face is bevelled. */
export function plate(c: Ctx, outline: Vec3[], out: Vec3, thick: number, hex: number, o: { bevel?: number; rim?: number; glow?: number } = {}) {
  const way = v(out).normalize(),
    mid = middleOf(outline),
    bevel = c.fine ? (o.bevel ?? thick * 0.3) : 0;
  const n = outline.length;
  // The same outline, drawn in by the bevel along every edge.
  const inner = outline.map((p, i): Vec3 => {
    const [a, b] = [outline[(i + n - 1) % n], outline[(i + 1) % n]].map((q) => v(q).sub(v(p)).normalize());
    const turn = a.clone().add(b),
      half = Math.max(0.2, Math.sqrt((1 - a.dot(b)) / 2));
    if (turn.length() < 1e-6) turn.copy(mid).sub(v(p));
    return v(p).addScaledVector(turn.normalize(), bevel / half).toArray() as Vec3;
  });
  const lift = (ring: Vec3[], by: number) => ring.map((p) => v(p).addScaledVector(way, by).toArray() as Vec3);
  const rings = bevel ? [outline, lift(outline, thick - bevel), lift(inner, thick)] : [outline, lift(outline, thick)];
  solid(c, rings, (j) => (j ? hex : (o.rim ?? hex)), { cap: hex });
  if (o.glow) lid(c, mid.clone().addScaledVector(way, -1), lift(inner, thick + 0.06), hex, o.glow);
}
/** A drum between two points, with a groove near each end and its rims rounded off: a joint, a wheel or a bearing. */
export function joint(c: Ctx, a: Vec3, b: Vec3, r: number, hex: number, face: number = hex) {
  const n = c.fine ? 20 : 8,
    long = v(b).sub(v(a)).length(),
    e = Math.min(r * 0.18, long * 0.2);
  const along = v(b).sub(v(a)).normalize(),
    ref = Math.abs(along.z) < 0.9 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0),
    u = ref.clone().cross(along).normalize(),
    w = along.clone().cross(u);
  const ring = (radius: number, d: number) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i * 2 * Math.PI) / n;
      return v(a).addScaledVector(along, d).addScaledVector(u, radius * Math.cos(t)).addScaledVector(w, radius * Math.sin(t)).toArray() as Vec3;
    });
  const rings = c.fine ? [ring(r - e, 0), ring(r, e), ring(r, long - e), ring(r - e, long)] : [ring(r, 0), ring(r, long)];
  c.b.shell(rings, hex);
  const end = rings.length - 1;
  lid(c, middleOf(rings[end]), rings[0], face);
  lid(c, middleOf(rings[0]), rings[end], face);
  if (!c.fine) return;
  // A cap on a bolt in the middle of both faces.
  for (const [d, out] of [
    [0, -1],
    [long, 1],
  ]) {
    const cup = [ring(r * 0.42, d), ring(r * 0.36, d + out * r * 0.12)];
    solid(c, cup, paint.shaded, { ends: [false, true] });
  }
}
/** A pipe along some points. */
export function pipe(c: Ctx, points: Vec3[], r: number, hex: number, seg = c.fine ? 8 : 5) {
  for (let i = 0; i + 1 < points.length; i++) kit.tube(c, points[i], points[i + 1], r, hex, { seg });
}

/** The flat edge between two rings that lie in one plane, such as the lip of a hole. It looks the way it is told to. */
export function rim(c: Ctx, outer: Vec3[], inner: Vec3[], out: Vec3, hex: number) {
  const back = v(outer[0]).sub(v(out)).toArray() as Vec3;
  outer.forEach((p, i) => {
    const k = (i + 1) % outer.length;
    facing(c, back, [p, outer[k], inner[k], inner[i]], hex);
  });
}

/**
 * A drive bell along the keel, from a root to the station where the game draws the
 * flames. `kit.bell` has one side of it wound inside out, and here a bell is also
 * something that people look into: hoops outside, a dark throat and a lit bed.
 */
export function bell(c: Ctx, y: number, z: number, r: number, o: { mouth?: number; root?: number; hex?: number } = {}) {
  const mouth = o.mouth ?? kit.outlet,
    root = o.root ?? mouth + r * 2.1,
    hex = o.hex ?? paint.belt,
    n = c.fine ? 32 : 10;
  const ring = ([t, k]: number[]): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return [at(mix(mouth, root, t)), y + r * k * Math.cos(a), z + r * k * Math.sin(a)];
    });
  const outer = c.fine
    ? [[0, 1.01], [0.07, 1.02], [0.24, 0.94], [0.44, 0.83], [0.64, 0.69], [0.82, 0.55], [1, 0.46]]
    : [[0, 1.02], [0.44, 0.83], [1, 0.46]];
  const dark = kit.shade(hex, -0.3);
  c.b.shell(outer.map(ring), (j, i) => (c.fine && j === 0 ? paint.gap : (i >> 1) % 2 ? hex : dark));
  const deep = c.fine ? [[0.62, 0.42], [0.46, 0.56], [0.26, 0.76], [0.1, 0.89], [0, 0.94]] : [[0.62, 0.42], [0.26, 0.76], [0, 0.94]];
  c.b.shell(deep.map(ring), paint.tar);
  c.b.shell([ring([0, 0.94]), ring([0, 1.01])], paint.shaded);
  c.b.shell([ring([0.58, 0]), ring([0.58, 0.2]), ring([0.62, 0.42])], (j) => (j ? paint.hot : paint.white), { glow: (j) => (j ? 1.7 : 2.6) });
  if (!c.fine) return;
  for (const [t, k] of [[0.3, 0.905], [0.56, 0.75]]) c.b.shell([[t - 0.03, k], [t - 0.016, k + 0.05], [t + 0.016, k + 0.045], [t + 0.03, k - 0.02]].map(ring), paint.shaded);
  // The collar that it turns in, and the pipes that feed it.
  c.b.shell([[0.9, 0.5], [0.9, 0.66], [1.02, 0.7], [1.12, 0.7]].map(ring), paint.shaded);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      spot = (t: number, k: number): Vec3 => [at(mix(mouth, root, t)), y + r * k * Math.cos(a), z + r * k * Math.sin(a)];
    kit.tube(c, spot(0.96, 0.64), spot(0.58, 0.77), r * 0.045, i % 2 ? paint.pale : paint.shaded, { seg: 6 });
  }
}

/** Something built about station 120 with its front to the bow, set down with its middle on a point and its nose raised by an angle. */
export function swung(c: Ctx, pivot: Vec3, angle: number, build: (c: Ctx) => void) {
  const b = new HullBuilder();
  build({ ...c, b });
  c.b.graft(b, new Matrix4().makeRotationY(-angle).setPosition(...pivot));
}

/**
 * A hull of flat plates: straight between its frames, with every knuckle cut off by a
 * narrow bevel that catches the light. `slabHull` draws one smooth curve, which is
 * right for a ship and too soft for a box. The tone answers -1 for a hole.
 */
export function plateHull(
  c: Ctx,
  frames: Frame[],
  tone: (face: Face, s: number, side: number) => number,
  o: { bevel?: number; marks?: number[]; ends?: [aft: number, fore: number] } = {},
): Hull {
  const knots = frames.map(([s]) => s),
    first = knots[0],
    last = knots[knots.length - 1],
    n = frames[0].length - 1;
  const frame = (s: number): [number, number][] => {
    const w = Math.max(first, Math.min(last, s));
    let i = 1;
    while (i < frames.length - 1 && knots[i] < w) i++;
    const [s0, ...a] = frames[i - 1],
      [s1, ...b] = frames[i],
      t = (w - s0) / (s1 - s0);
    return a.map(([y, z], k) => [mix(y, b[k][0], t), mix(z, b[k][1], t)]);
  };
  const bevel = c.fine ? (o.bevel ?? 1.2) : 0;
  // Each corner is two points, a bevel apart. Face k then lies between 2k + 1 and 2k + 2.
  const ring = (s: number): [number, number][] => {
    const f = frame(s);
    return f.flatMap((p, i) => {
      const near = (q: [number, number]): [number, number] => {
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
          t = Math.min(bevel, d * 0.3) / d;
        return [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      };
      return [near(i ? f[i - 1] : [0, p[1]]), near(i < n - 1 ? f[i + 1] : [0, p[1]])];
    });
  };
  // Runs of plates between knuckles, and the bevels across her.
  const runs: number[][] = [],
    marks = (o.marks ?? []).filter((s) => s > first && s < last);
  for (let i = 0; i + 1 < knots.length; i++) {
    const s0 = knots[i] + (i ? bevel : 0),
      s1 = knots[i + 1] - (i + 2 < knots.length ? bevel : 0);
    runs.push([s0, ...marks.filter((s) => s > s0 && s < s1).sort((a, b) => a - b), s1]);
    if (bevel && i + 2 < knots.length) runs.push([s1, knots[i + 1] + bevel]);
  }
  for (const run of runs) {
    const rows = run.map((s) => ({ s, ring: ring(s) }));
    for (let j = 0; j + 1 < rows.length; j++) {
      const [a, b] = [rows[j], rows[j + 1]],
        s = (a.s + b.s) / 2;
      const span = (side: number, i: number, k: number, hex: number) => {
        if (hex < 0) return;
        const p = (r: typeof a, q: number): Vec3 => [at(r.s), side * r.ring[q][0], r.ring[q][1]];
        if (side > 0) c.b.quad(p(a, i), p(a, k), p(b, k), p(b, i), hex);
        else c.b.quad(p(a, k), p(a, i), p(b, i), p(b, k), hex);
      };
      for (const side of sides)
        for (let k = 0; k < n; k++) {
          const below = tone(k ? k - 1 : 'keel', s, side),
            here = tone(k < n - 1 ? k : 'deck', s, side);
          if (bevel) span(side, 2 * k, 2 * k + 1, Math.max(below, here));
          if (k < n - 1) span(side, 2 * k + 1, 2 * k + 2, here);
        }
      // The flats below and above, from one side to the other.
      const across = (q: number, hex: number, up: boolean) => {
        if (hex < 0 || a.ring[q][0] + b.ring[q][0] < 0.02) return;
        const p = (r: typeof a, side: number): Vec3 => [at(r.s), side * r.ring[q][0], r.ring[q][1]];
        const [l, m] = up ? [1, -1] : [-1, 1];
        c.b.quad(p(a, l), p(a, m), p(b, m), p(b, l), hex);
      };
      across(0, tone('keel', s, 0), false);
      across(2 * n - 1, tone('deck', s, 0), true);
    }
  }
  const [aft, fore] = o.ends ?? [paint.shaded, paint.haze];
  const whole = (s: number): Vec3[] => {
    const r = ring(s);
    return [...r.map(([y, z]): Vec3 => [at(s), y, z]), ...[...r].reverse().map(([y, z]): Vec3 => [at(s), -y, z])];
  };
  if (aft >= 0) lid(c, new Vector3(at(first) + 1, 0, 0), whole(first), aft);
  if (fore >= 0) lid(c, new Vector3(at(last) - 1, 0, 0), whole(last), fore);

  const edge = (s: number, i: number, side: number) => {
    const [y, z] = frame(s)[i];
    return new Vector3(at(s), side * y, z);
  };
  return {
    frame,
    on:
      (face, side, s0, t0 = 0.5) =>
      (a, u, lift) => {
        const s = s0 - side * a,
          rise = edge(s, face + 1, side).sub(edge(s, face, side)),
          t = t0 + u / (rise.length() || 1);
        const spot = (w: number) => edge(w, face, side).lerp(edge(w, face + 1, side), t);
        // The bow lies ahead, and up is up: between them is the way out.
        const out = rise.clone().cross(spot(s + 0.5).sub(spot(s - 0.5))).multiplyScalar(side).normalize();
        return spot(s).addScaledVector(out, lift).toArray() as Vec3;
      },
    deck:
      (s, y = 0) =>
      (a, u, lift) => [at(s + u), y - a, frame(s + u)[n - 1][1] + lift],
    keel:
      (s, y = 0) =>
      (a, u, lift) => [at(s + u), y + a, frame(s + u)[0][1] - lift],
  };
}

/** Black and yellow in slanting bars: keep clear, or mind your head. */
export function hazard(c: Ctx, place: Place, w: number, h: number, n = Math.round(w / h), lift = 0.1) {
  const coat = 1 / 1000;
  c.b.quad(place(-w / 2, -h / 2, lift), place(w / 2, -h / 2, lift), place(w / 2, h / 2, lift), place(-w / 2, h / 2, lift), paint.yellow, coat);
  const bars = c.fine ? n : Math.ceil(n / 2),
    pitch = w / bars,
    lean = Math.min(h, pitch) * 0.5;
  for (let i = 0; i < bars; i++) {
    const x = -w / 2 + i * pitch;
    c.b.quad(
      place(x, -h / 2, lift + 0.06),
      place(x + pitch * 0.5, -h / 2, lift + 0.06),
      place(x + Math.min(pitch, pitch * 0.5 + lean), h / 2, lift + 0.06),
      place(x + lean, h / 2, lift + 0.06),
      paint.tar,
      2 * coat,
    );
  }
}
