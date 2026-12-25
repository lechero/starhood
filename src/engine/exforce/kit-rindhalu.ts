import { Color, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { clampFor, type Draw } from './clamps';
import { ball, collar, ease, finish, ring, spot, stops, turned, tube, U, at, type HullBuilder, type P2, type P3 } from './parts';

// Parts for the Rindhalu. Nothing on their ships is bolted on: a hull is one
// body and the limbs that grew from it. Every shape here is a skin round a
// curved line, painted cell by cell, so the colours meet without a seam.
export const violet = 0x6c59b8,
  orchid = 0x9d92d2,
  dusk = 0x40376f,
  umbra = 0x2a2446,
  silver = 0xd6dbea,
  pewter = 0x8f96b2,
  gland = 0x17122a,
  sap = 0x86ffb4,
  dew = 0xeafff2;
export const glow = 0x9dffc4,
  sheen = 0xa98cff;

// Knots of any width joined by one smooth curve, for paths whose width and
// depth change along the way.
export function flow(knots: number[][], steps = 6): number[][] {
  const out: number[][] = [];
  for (let i = 0; i + 1 < knots.length; i++) {
    const a = knots[Math.max(0, i - 1)],
      p = knots[i],
      q = knots[i + 1],
      d = knots[Math.min(knots.length - 1, i + 2)];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      out.push(
        p.map(
          (v, k) =>
            0.5 *
            (2 * v +
              (q[k] - a[k]) * t +
              (2 * a[k] - 5 * v + 4 * q[k] - d[k]) * t * t +
              (3 * v - a[k] - 3 * q[k] + d[k]) * t * t * t),
        ),
      );
    }
  }
  return [...out, knots.at(-1)!];
}

// The section of a limb, as [across, out]. A narrow crest looks away from the
// ship, the flanks fall back from it, and a groove runs along the inner side.
const section: P2[] = [
  [0.14, 1],
  [0.5, 0.74],
  [0.84, 0.32],
  [1, -0.12],
  [0.86, -0.56],
  [0.52, -0.86],
  [0.2, -0.94],
  [0.1, -0.62],
];
const outline = [...section, ...section.map(([x, y]): P2 => [-x, y]).reverse()];
const crest = outline.length - 1,
  groove = section.length - 1;

export type Limb = {
  // Which way the crest looks at the root.
  up?: Vec3;
  steps?: number;
  crest?: number;
  flank?: number;
  belly?: number;
  // How far from the root the groove is lit, as a share of the length.
  lit?: number;
};
// The frames along a limb: a middle, a way across and a way out, and the half
// width and half depth there, all in model units.
type Bone = { p: Vector3; side: Vector3; up: Vector3; w: number; h: number };
export function bones(knots: number[][], o: Pick<Limb, 'up' | 'steps'> = {}): Bone[] {
  const line = flow(knots, o.steps ?? 6);
  const points = line.map(([s, y, z]) => new Vector3(at(s), y * U, z * U));
  const along = points.map((_, i) =>
    points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize(),
  );
  const up = new Vector3(...(o.up ?? [0, 0, 1]));
  up.addScaledVector(along[0], -up.dot(along[0])).normalize();
  const bend = new Quaternion();
  return points.map((p, i) => {
    if (i) up.applyQuaternion(bend.setFromUnitVectors(along[i - 1], along[i]));
    const side = new Vector3().crossVectors(along[i], up);
    return { p, side, up: up.clone(), w: Math.max(line[i][3], 0.02) * U, h: Math.max(line[i][4], 0.02) * U };
  });
}

// A limb through knots of [s, y, z, half width, half depth].
export function limb(b: HullBuilder, knots: number[][], o: Limb = {}) {
  const line = bones(knots, o),
    lit = (o.lit ?? 0) * line.length;
  const rings = line.map(({ p, side, up, w, h }) =>
    outline.map(([x, y]): Vec3 => [
      p.x + side.x * x * w + up.x * y * h,
      p.y + side.y * x * w + up.y * y * h,
      p.z + side.z * x * w + up.z * y * h,
    ]),
  );
  b.shell(
    rings,
    (j, i) => {
      if (i === crest) return o.crest ?? silver;
      if (i === groove) return j < lit ? sap : umbra;
      return i <= 2 || i >= crest - 3 ? (o.flank ?? violet) : (o.belly ?? dusk);
    },
    { glow: (j, i) => (i === groove && j < lit ? 1.5 * (1 - j / lit) + 0.25 : 0) },
  );
  return line;
}

// ---- Small things at true size, which need to know the skin they stand on.

// A point on a skin, by two numbers of its own and a height above it. On a body
// they are the station and the angle, 0 to port and a quarter turn at the crown.
// On a limb they are the share of its length and the way round it: 0 is the
// crest and 1 or -1 the groove.
export type Surface = (u: number, v: number, lift?: number) => Vec3;
export const onBody =
  (knots: number[][], y = 0, z = 0): Surface =>
  (s, a, lift = 0) => {
    const [, half, top, bottom] = ease(knots, s),
      h = (top - bottom) / 2,
      c = Math.cos(a),
      d = Math.sin(a),
      l = lift / Math.hypot(c / half, d / h);
    return spot([s, y + c * half + (c / half) * l, z + (top + bottom) / 2 + d * h + (d / h) * l]);
  };
export const onLimb =
  (line: Bone[]): Surface =>
  (t, v, lift = 0) => {
    const k = Math.min(line.length - 1.001, Math.max(0, t * (line.length - 1))),
      i = Math.floor(k),
      [a, c] = [line[i], line[i + 1]];
    const q = Math.min(1, Math.abs(v)) * (section.length - 0.5) - 0.5,
      j = Math.min(section.length - 2, Math.max(0, Math.floor(q)));
    const from: P2 = q < 0 ? [0, 1] : section[j],
      to = q < 0 ? section[0] : section[j + 1],
      m = q < 0 ? q * 2 + 1 : q - j,
      w = a.w + (c.w - a.w) * (k - i),
      h = a.h + (c.h - a.h) * (k - i);
    const nx = (from[1] - to[1]) * h,
      ny = (to[0] - from[0]) * w,
      l = (lift * U) / (Math.hypot(nx, ny) || 1);
    const x = Math.sign(v) * ((from[0] + (to[0] - from[0]) * m) * w + nx * l),
      y = (from[1] + (to[1] - from[1]) * m) * h + ny * l;
    const p = a.p.clone().lerp(c.p, k - i).addScaledVector(a.side, x).addScaledVector(a.up, y);
    return [p.x, p.y, p.z];
  };

// The same point in thousandths, for the parts that are drawn that way.
export const onto = ([x, y, z]: Vec3): P3 => [(200 - x) / U, y / U, z / U];

// A flat frame that stands on a skin: along it towards the root or the stern,
// across it, and out of it, in thousandths.
export function stand(on: Surface, u: number, v: number, du = 0.5, dv = 0.01) {
  const p = new Vector3(...on(u, v)),
    x = new Vector3(...on(u + du, v)).sub(p).normalize(),
    y = new Vector3(...on(u, v + dv)).sub(p),
    n = new Vector3().crossVectors(x, y).normalize();
  if (n.dot(new Vector3(...on(u, v, 1)).sub(p)) < 0) n.negate();
  y.crossVectors(n, x);
  return (a: number, c: number, d: number): Vec3 => {
    const q = p.clone().addScaledVector(x, a * U).addScaledVector(y, c * U).addScaledVector(n, d * U);
    return [q.x, q.y, q.z];
  };
}

// A plate of shell. It is domed, its rim dips into the skin below it, and it
// ends in a soft point: aft on a body, or ahead with `tip` at -1. At 0 both
// ends are blunt.
export function scute(
  b: HullBuilder,
  on: Surface,
  [u0, u1]: P2,
  [v0, v1]: P2,
  lift: number,
  paint: number,
  o: { rim?: number; tip?: number; nu?: number; nv?: number } = {},
) {
  const { nu = 6, nv = 6, tip = 1, rim = silver } = o;
  const rows = Array.from({ length: nu + 1 }, (_, j) => {
    const t = j / nu,
      q = tip < 0 ? 1 - t : t;
    const wide = tip ? (1 - q ** 2.6) ** 0.75 * Math.min(1, 0.55 + q * 2) : 1 - 0.3 * Math.abs(2 * t - 1) ** 6;
    const up = (1 - Math.abs(2 * t - 1) ** 5) ** 0.6;
    return Array.from({ length: nv + 1 }, (_, i): Vec3 => {
      // The outer strips are narrow, for the bright rim.
      const x = Math.sin(((i / nv - 0.5) * Math.PI * 0.94)) / Math.sin(Math.PI * 0.47);
      return on(
        u0 + (u1 - u0) * t,
        (v0 + v1) / 2 + ((v1 - v0) / 2) * x * Math.max(wide, 0.02),
        lift * (1.2 * up * (1 - x ** 4) ** 0.6 - 0.2),
      );
    });
  });
  b.shell(rows, (_, i) => (i === 0 || i === nv - 1 ? rim : paint), { open: true });
}

// A row of lit pores: the windows of a people who do not care for windows. Two
// or three together are dark here and there, or it would look like a runway.
export function pores(
  b: HullBuilder,
  on: Surface,
  [u0, u1]: P2,
  v: number | ((t: number) => number),
  n: number,
  size: P2,
  o: { tint?: number; glow?: number; lift?: number; full?: boolean; du?: number; dv?: number } = {},
) {
  for (let i = 0; i < n; i++) {
    if (!o.full && (i * 7 + n) % 11 < 4) continue;
    const t = (i + 0.5) / n,
      p = stand(on, u0 + (u1 - u0) * t, typeof v === 'number' ? v : v(t), o.du, o.dv),
      [l, h] = size,
      z = o.lift ?? 0.12;
    b.quad(p(-l / 2, -h / 2, z), p(l / 2, -h / 2, z), p(l / 2, h / 2, z), p(-l / 2, h / 2, z), o.tint ?? dew, o.glow ?? 1.3);
  }
}

// A patch of pores in rows, one row to a deck, for a hull many decks high.
export function town(b: HullBuilder, on: Surface, [u0, u1]: P2, [v0, v1]: P2, rows: number, n: number, size: P2, o: { du?: number; dv?: number; lift?: number } = {}) {
  for (let j = 0; j < rows; j++) {
    const v = rows > 1 ? v0 + ((v1 - v0) * j) / (rows - 1) : v0,
      e = ((u1 - u0) * ((j * 5) % 7)) / 60;
    pores(b, on, [u0 + e, u1 - e * 0.6], v, n - ((j * 3) % 5), size, { ...o, tint: (j * 3) % 7 === 1 ? sap : dew });
  }
}

// A round door that shuts like the pupil of an eye: a missile tube or an airlock.
export function iris(b: HullBuilder, on: Surface, u: number, v: number, r: number, o: { lit?: boolean; du?: number; rim?: number } = {}) {
  const p = stand(on, u, v, o.du),
    n = 9;
  const loop = (q: number, z: number, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + turn) * 2 * Math.PI) / n;
      return p(r * q * Math.cos(a), r * q * Math.sin(a), r * z);
    });
  b.shell([loop(1.34, -0.1), loop(1.2, 0.3), loop(1, 0.32), loop(0.94, 0.12)], (j) => (j < 2 ? (o.rim ?? pewter) : umbra));
  b.shell(
    [loop(0.94, 0.12), loop(0.5, 0.2, 1), loop(0.12, 0.16, 2)],
    (_, i) => (i % 2 ? dusk : umbra),
  );
  const a = loop(0.13, 0.17, 2);
  b.quad(a[0], a[2], a[5], a[7], o.lit ? sap : gland, o.lit ? 1.6 : 0);
}

// A long door between two lips, like an eye that is nearly shut. Light shows
// through the slit. It is where boats go in and out.
export function lid(b: HullBuilder, on: Surface, [u0, u1]: P2, v: number, half: number, high: number, o: { lit?: number; tint?: number } = {}) {
  const n = 24;
  const loop = (q: number, w: number, z: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n,
        c = Math.cos(a);
      return on(
        (u0 + u1) / 2 + ((u1 - u0) / 2) * c * q,
        v + half * Math.sign(Math.sin(a)) * (1 - c * c) ** 0.9 * w,
        z,
      );
    });
  b.shell([loop(1.12, 1.6, -0.1 * high), loop(1.07, 1.34, high * 0.8), loop(1, 1, high), loop(0.97, 0.86, high * 0.3)], (j) => (j === 1 ? silver : j ? umbra : orchid));
  b.shell([loop(0.97, 0.86, high * 0.3), loop(0.9, 0.4, high * 0.22), loop(0.9, 0, high * 0.22)], (j) => (j ? (o.tint ?? sap) : gland), {
    glow: (j) => (j ? (o.lit ?? 1.2) : 0),
  });
}

// A stiff hair, bright at the root and drawn out to nothing.
export function hair(b: HullBuilder, a: Vec3, c: Vec3, r: number, paint = silver) {
  const [p, q] = [new Vector3(...a), new Vector3(...c)],
    d = q.clone().sub(p),
    x = new Vector3(d.y, -d.x, 0.01).normalize().multiplyScalar(r * U),
    y = d.normalize().cross(x);
  const foot = [0, 1, 2].map((i): Vec3 => {
    const t = (i * 2 * Math.PI) / 3;
    return p.clone().addScaledVector(x, Math.cos(t)).addScaledVector(y, Math.sin(t)).toArray() as Vec3;
  });
  b.shell([foot, foot.map(() => c)], paint);
}
// Hairs in rows, all leaning the same way. The Rindhalu taste the air with
// theirs, and their ships do much the same with the void.
export function bristles(b: HullBuilder, on: Surface, places: P2[], long: number, r: number, lean = 0.8, du?: number) {
  for (const [i, [u, v]] of places.entries()) {
    const p = stand(on, u, v, du),
      l = long * (0.7 + 0.3 * Math.sin(i * 2.4));
    hair(b, p(0, 0, -r), p(l * lean, 0, l * Math.sqrt(1 - lean * lean * 0.7)), r);
  }
}

// The finished skin. A film of colour lies over it, as on a beetle: violet
// turns to blue, rose and sea green with the way each point faces, and the
// limbs pale to silver where they grow thin. `pale` gives that share, 0 to 1.
const tints = [0x8f7be6, 0x6f9be8, 0x86d6cf, 0xb9a4ea, 0xd98fd0].map((hex) => new Color(hex));
export function grown(b: HullBuilder, muzzles: Vec3[], pale: (s: number, y: number, z: number) => number = () => 0) {
  const mesh = finish(b, muzzles),
    { position, normal, color, glow: light } = mesh.attributes;
  const c = new Color(),
    tint = new Color(),
    bright = new Color(silver);
  for (let i = 0; i < position.count; i++) {
    if (light.getX(i) > 0) continue;
    c.fromBufferAttribute(color, i);
    const x = position.getX(i),
      y = Math.abs(position.getY(i)),
      z = position.getZ(i);
    const turn = 1.9 * normal.getZ(i) + 1.2 * Math.abs(normal.getY(i)) + 0.9 * normal.getX(i) + x * 0.013 + y * 0.02;
    const at5 = (((turn * 0.8) % 5) + 5) % 5,
      k = Math.floor(at5);
    tint.copy(tints[k]).lerp(tints[(k + 1) % 5], at5 - k);
    // Keep the lightness of the paint and take the hue of the film.
    const sum = c.r + c.g + c.b,
      own = sum / (tint.r + tint.g + tint.b);
    c.lerp(tint.multiplyScalar(own), 0.42);
    c.lerp(bright, Math.min(1, Math.max(0, pale((200 - x) / U, y / U, z / U))) * 0.8);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  return mesh;
}

// The overlapping rings of an abdomen. Each knot envelope [s, half, top,
// bottom] is cut into scales that swell and tuck under the next one ahead.
export function scales(knots: number[][], from: number, to: number, n: number, tuck = 0.14): number[][] {
  const out: number[][] = knots.filter(([s]) => s < from);
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / n,
      l = (to - from) / n;
    for (const [t, k] of [
      [0, 1 - tuck],
      [0.05, 1 - tuck * 0.2],
      [0.3, 1.02],
      [0.7, 1],
      [0.97, 1 - tuck * 0.6],
    ]) {
      const [s, half, top, bottom] = ease(knots, a + l * t);
      out.push([s, half * k, top * k, bottom * k]);
    }
  }
  return [...out, ...knots.filter(([s]) => s > to)];
}

// A body through knots of [s, half width, top, bottom], closed at both ends
// and painted by the angle round it: 0 at the crown, 1 at the keel.
export type Coat = (s: number, down: number) => number;
export function body(
  b: HullBuilder,
  knots: number[][],
  coat: Coat,
  o: { n?: number; step?: number; power?: number; y?: number; z?: number; lit?: Coat; flute?: [count: number, deep: number] } = {},
) {
  const n = o.n ?? 40,
    marks = stops(knots, o.step ?? 8);
  const rings = marks.map((s) => {
    const [, half, top, bottom] = ease(knots, s),
      mid = (top + bottom) / 2,
      power = o.power ?? 2;
    return ring(
      s,
      Array.from({ length: n }, (_, i): P2 => {
        const a = Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n,
          c = Math.cos(a),
          d = Math.sin(a);
        // Long shallow flutes, as on a seed case.
        const cut = o.flute ? 1 - o.flute[1] * (0.5 + 0.5 * Math.cos(a * o.flute[0])) : 1;
        return [
          Math.sign(c) * Math.abs(c) ** (2 / power) * half * cut,
          mid + ((Math.sign(d) * Math.abs(d) ** (2 / power) * (top - bottom)) / 2) * cut,
        ];
      }),
      o.y,
      o.z,
    );
  });
  const down = (i: number) => 1 - Math.abs(1 - (((i + 1) % n) * 2) / n);
  b.shell(rings, (j, i) => coat(marks[j], down(i)), {
    glow: o.lit ? (j, i) => o.lit!(marks[j], down(i)) : 0,
  });
}

// The spur behind a joint. It grows from the crest of a limb and leans aft,
// out from the keel line.
export function spur(b: HullBuilder, s: number, y: number, z: number, r: number, long = 3.6) {
  const out = Math.hypot(y, z) || 1;
  tube(
    b,
    [0, 0.25, 0.5, 0.75, 1].map((t): P3 => {
      const lift = r * (0.2 + 1.9 * t - 0.7 * t * t);
      return [s + r * long * t * t + r * 0.2, y + (y / out) * lift, z + (z / out) * lift];
    }),
    [r * 0.8, r * 0.56, r * 0.3, r * 0.03],
    silver,
    { n: 8 },
  );
}

// A gun is a fang in a sheath of the hull's own skin. Three claws hold it where
// it leaves the sheath, and it thickens again before the mouth. Returns the bore.
export function needle(b: HullBuilder, s: number, y: number, z: number, r: number, reach: number): Vec3 {
  turned(b, y, z, [[s + r * 11, r * 0.08], [s + r * 8, r * 0.7], [s + r * 4.6, r * 1.44], [s + r * 1.4, r * 1.76], [s - r * 1.4, r * 1.6], [s - r * 2.6, r * 1.3]], violet, { n: 10 });
  turned(b, y, z, [[s - r * 2.2, r * 1.42], [s - r * 2.7, r * 1.5], [s - r * 3.2, r * 1.3], [s - r * 3.3, r * 0.9]], silver, { n: 10, cap: gland });
  const [a, c] = [s - r * 3, s - reach];
  const along = (t: number) => a + (c - a) * t;
  turned(
    b,
    y,
    z,
    [
      [along(0), r * 0.86],
      [along(0.3), r * 0.7],
      [along(0.62), r * 0.5],
      [along(0.8), r * 0.46],
      [along(0.86), r * 0.74],
      [along(0.95), r * 0.8],
      [c, r * 0.6],
    ],
    pewter,
    { n: 8, cap: gland },
  );
  // Rings down the barrel, closer together towards the mouth.
  for (const t of [0.34, 0.56, 0.72]) {
    const w = r * (0.8 - t * 0.28);
    b.shell(
      [[0.22, 0.8], [0.1, 1.24], [-0.1, 1.24], [-0.22, 0.8]].map(([d, q]) =>
        Array.from({ length: 8 }, (_, i) => spot([along(t) + d * r, y + q * w * Math.cos((i * Math.PI) / 4), z + q * w * Math.sin((i * Math.PI) / 4)])),
      ),
      silver,
    );
  }
  for (let i = 0; i < 3; i++) {
    const t = Math.PI / 2 + (i * 2 * Math.PI) / 3,
      out = (q: number, l: number): P3 => [s - r * l, y + q * r * Math.cos(t), z + q * r * Math.sin(t)];
    tube(b, [out(1.3, 1), out(1.66, 3), out(1.4, 5), out(0.8, 7)], [r * 0.42, r * 0.4, r * 0.26, r * 0.06], silver, { n: 4 });
  }
  turned(b, y, z, [[s - reach - 0.04, r * 0.4], [s - reach - 0.1, r * 0.34]], sap, { n: 8, glow: 1.8 });
  return [at(s - reach) + 0.12, y * U, z * U];
}

// Strands of silver silk strung between two points, hanging a little.
export function strand(b: HullBuilder, a: P3, c: P3, thick: number, sag: P3 = [0, 0, 0], paint = silver) {
  const path = Array.from({ length: 9 }, (_, i): P3 => {
    const t = i / 8,
      w = 4 * t * (1 - t);
    return [0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * t + sag[k] * w) as P3;
  });
  tube(b, path, thick, paint, { n: 3 });
}

// An orb web across a gap, strung on points that run round its edge, with one
// of the devices that flatten space hanging in the middle like a drop of dew.
export function web(b: HullBuilder, edge: P3[], heart: P3, size: number, o: { turns?: number; thick?: number } = {}) {
  const turns = o.turns ?? 3,
    thick = o.thick ?? 0.55;
  const between = (p: P3, t: number) => p.map((v, k) => heart[k] + (v - heart[k]) * t) as P3;
  for (const p of edge) tube(b, [heart, p], [thick * 1.3, thick], silver, { n: 3 });
  for (let j = 1; j <= turns; j++) {
    const t = 0.24 + (0.6 * j) / turns;
    // A web is a spiral, so each round ends a little further out than it began.
    for (let i = 0; i < edge.length; i++) {
      const n = (i + 1) % edge.length;
      tube(
        b,
        [between(edge[i], t + (0.12 * i) / edge.length), between(edge[n], t + (0.12 * (n || edge.length)) / edge.length)],
        thick * 0.7,
        pewter,
        { n: 3 },
      );
    }
  }
  ball(b, ...heart, size, pewter, { n: 12 });
  turned(b, heart[1], heart[2], [[heart[0] - size * 0.4, size * 1.02], [heart[0], size * 1.3], [heart[0] + size * 0.4, size * 1.02]], silver, {
    n: 16,
  });
  ball(b, heart[0] - size * 0.42, heart[1], heart[2], size * 0.72, sap, { n: 10, glow: 1.6 });
}

// One thread of silk with three sides and no ends, for webs of many hundreds.
export function thread(b: HullBuilder, path: P3[], thick: number, paint = silver, glow = 0) {
  const r = thick * U,
    p = path.map(spot);
  const rows = p.map((c, i) => {
    const a = p[Math.max(0, i - 1)],
      e = p[Math.min(p.length - 1, i + 1)];
    const d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]],
      l = Math.hypot(d[0], d[1], d[2]) || 1;
    // Any way across the thread will do, if it is not along it.
    const q = Math.abs(d[0]) < 0.9 * l ? [0, d[2], -d[1]] : [-d[2], 0, d[0]],
      k = Math.hypot(q[0], q[1], q[2]) || 1;
    const x = q.map((v) => v / k),
      y = [(d[1] * x[2] - d[2] * x[1]) / l, (d[2] * x[0] - d[0] * x[2]) / l, (d[0] * x[1] - d[1] * x[0]) / l];
    return [0, 1, 2, 0].map((j): Vec3 => {
      const f = r * Math.cos((j * 2 * Math.PI) / 3),
        g = r * Math.sin((j * 2 * Math.PI) / 3);
      return [c[0] + x[0] * f + y[0] * g, c[1] + x[1] * f + y[1] * g, c[2] + x[2] * f + y[2] * g];
    });
  });
  b.patch(rows, paint, glow);
}

// A drop of light on a web: eight small faces.
export function dewdrop(b: HullBuilder, [s, y, z]: P3, r: number, paint = sap, glow = 1.7) {
  const rim = [0, 1, 2, 3, 0].map((i) => spot([s, y + r * Math.cos((i * Math.PI) / 2), z + r * Math.sin((i * Math.PI) / 2)]));
  b.patch([rim.map(() => spot([s - r, y, z])), rim, rim.map(() => spot([s + r, y, z]))], paint, glow);
}

// A great web, or a part of one, strung between an inner and an outer line of
// points. A few of the rounds carry light, and drops hang where they cross the
// spokes.
export type Orb = { turns: number; thick: number; closed?: boolean; from?: number; lit?: (turn: number) => boolean; dew?: number; frame?: number; ray?: number };
export function orb(b: HullBuilder, inner: P3[], outer: P3[], o: Orb) {
  const { turns, thick, from = 0.08, lit = (j: number) => j % 4 === 2, dew: every = 0, frame = 1.9 } = o,
    n = inner.length;
  const point = (i: number, t: number) => [0, 1, 2].map((k) => inner[i][k] + (outer[i][k] - inner[i][k]) * t) as P3;
  for (let i = 0; i < n; i++) thread(b, [point(i, 0), point(i, 1)], thick * 1.2, o.ray ?? silver);
  for (let j = 0; j < turns; j++) {
    const t = from + (1 - from) * ((j + 1) / turns) ** 0.92,
      last = j === turns - 1,
      light = !last && lit(j);
    const round = Array.from({ length: n }, (_, i) => point(i, t));
    thread(b, o.closed ? [...round, round[0]] : round, thick * (last ? frame : light ? 1.15 : 0.8), light ? sap : last ? silver : pewter, light ? 0.9 : 0);
    if (every) for (let i = 0; i < n; i++) if ((i * 5 + j * 3) % every === 0) dewdrop(b, round[i], thick * 3.4);
  }
}

// A sickle antenna through knots like those of a limb. Fine teeth stand along
// its inner curve, longest in the middle, all leaning towards a point.
export function sickle(b: HullBuilder, knots: number[][], toward: P3, o: Limb & { teeth?: number; tooth?: number } = {}) {
  const line = limb(b, knots, { steps: 9, flank: orchid, belly: dusk, ...o });
  comb(b, knots, toward, o.teeth ?? 22, o.tooth ?? 16);
  const [s, y, z] = knots.at(-1)!;
  turned(b, y, z, [[s - 1.7, 0.3], [s - 1, 1.4], [s, 1.7], [s + 1, 1.4], [s + 1.7, 0.3]], sap, { n: 8, glow: 1.8 });
  return line;
}
// The teeth alone, from a quarter of the way along to the tip.
export function comb(b: HullBuilder, knots: number[][], toward: P3, n: number, long: number, from = 0.24) {
  const line = flow(knots, 24);
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 1),
      [s, y, z] = line[Math.round((from + (0.94 - from) * t) * (line.length - 1))];
    const d = [toward[0] - s, toward[1] - y, toward[2] - z],
      l = Math.hypot(...d),
      reach = long * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) ** 0.8;
    tube(
      b,
      [
        [s, y, z],
        [s + (d[0] / l) * reach, y + (d[1] / l) * reach, z + (d[2] / l) * reach],
      ],
      [0.75, 0.12],
      silver,
      { n: 3 },
    );
  }
}

// Dark eyes in a cluster: the sensors at the head of a hull. Each is a clear
// dome that stands in a lid of skin.
export function eyes(b: HullBuilder, list: [s: number, y: number, z: number, r: number][]) {
  const arc = (from: number, to: number, n: number, s: number, r: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return [s - r * Math.cos(a), r * Math.sin(a)];
    });
  for (const [s, y, z, r] of list)
    for (const side of [-1, 1]) {
      turned(b, side * y, z, arc(1, 2.9, 4, s + r * 0.5, r * 1.1), pewter, { n: 12 });
      turned(b, side * (y + r * 0.2), z + r * 0.14, arc(0.05, 2, 6, s - r * 0.1, r), gland, { n: 14, glow: 0.01 });
      // A glint deep inside, so that the eye looks back.
      ballOfLight(b, s - r * 0.86, side * (y + r * 0.44), z + r * 0.52, r * 0.13);
    }
}
const ballOfLight = (b: HullBuilder, s: number, y: number, z: number, r: number) =>
  turned(b, y, z, [[s - r, r * 0.2], [s, r], [s + r, r * 0.2]], dew, { n: 6, glow: 1.4 });

// A band round a limb, where it leaves a hull or passes a joint. The line is
// what `limb` gave back, and t the share of its length.
export function cuff(b: HullBuilder, line: Bone[], t: number, o: { wide?: number; long?: number; paint?: number } = {}) {
  const { wide = 1.24, long = 0.02, paint = silver } = o;
  const on = (u: number) => {
    const k = Math.min(line.length - 1.001, Math.max(0, u * (line.length - 1))),
      i = Math.floor(k),
      [a, c] = [line[i], line[i + 1]],
      f = k - i;
    return { p: a.p.clone().lerp(c.p, f), side: a.side, up: a.up, w: a.w + (c.w - a.w) * f, h: a.h + (c.h - a.h) * f };
  };
  b.shell(
    [[-1, 0.92], [-0.6, wide], [1, 0.94]].map(([d, q]) => {
      const { p, side, up, w, h } = on(t + d * long);
      return outline.map(([x, y]): Vec3 => {
        const at3 = p.clone().addScaledVector(side, x * w * q).addScaledVector(up, y * h * q);
        return [at3.x, at3.y, at3.z];
      });
    }),
    paint,
  );
}

// A ringed gangway between two parts of a ship, thin enough to bend when a guest
// pulls at it. Light shows in the folds.
export function gangway(b: HullBuilder, from: P3, to: P3, r: number, folds: number) {
  const on = (t: number) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t) as P3,
    girth = (i: number) => r * ([0.76, 0.96, 1.06, 0.96][i % 4] + 2 * (i / (folds * 4) - 0.5) ** 2);
  const steps = Array.from({ length: folds * 4 + 1 }, (_, i) => i);
  tube(b, steps.map((i) => on(i / (folds * 4))), steps.map(girth), orchid, { n: 16 });
  for (let i = 4; i < folds * 4; i += 4)
    tube(b, [-0.18, 0.18].map((d) => on((i + d) / (folds * 4))), girth(i) + r * 0.1, sap, { n: 16, glow: 1.3 });
}

// An open band round a line at y and z, through pairs of station and radius.
export function band(b: HullBuilder, y: number, z: number, profile: number[][], paint: number, n = 18, glow = 0) {
  b.shell(
    profile.map(([s, r]) => Array.from({ length: n }, (_, i) => spot([s, y + r * Math.cos((i * 2 * Math.PI) / n), z + r * Math.sin((i * 2 * Math.PI) / n)]))),
    paint,
    { glow },
  );
}

// The docking collar in its flower: a dark sole, eight petals that lie back from
// it, a hook in every second gap for the claws of a clamp to feel for, and lamps
// round the rim. Nothing stands higher than the collar.
// The height is that of the sole, and `up` is -1 under the belly.
export function dock(b: HullBuilder, s: number, z: number, size: number, up = -1, { wide = 2.5, petals: n = 8 } = {}) {
  const p = (x: number, y: number, h: number): Vec3 => spot([s + x * size, y * size, z + up * h * size]);
  const loop = (r: number, h: number, long = 1) =>
    Array.from({ length: 32 }, (_, i) => p(r * long * Math.cos((i * Math.PI) / 16), r * Math.sin((i * Math.PI) / 16), h));
  b.shell([loop(wide, -0.5, 1.12), loop(wide - 0.08, -0.06, 1.1), loop(wide - 0.2, 0, 1.08), loop(1.42, -0.1), loop(1.36, -0.24), loop(0.9, -0.24)], (j) => [pewter, silver, umbra, pewter, gland][j]);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / n,
      [c, d] = [Math.cos(a), Math.sin(a)];
    const on: Surface = (r, w, lift = 0) => p(r * c - w * d, r * d + w * c, lift);
    scute(b, on, [1.34, wide - 0.24], [-0.44, 0.44], 0.12, i % 2 ? violet : orchid, { nu: 5, nv: 5 });
    if (i % 2) continue;
    const t = a + Math.PI / n,
      [e, f] = [Math.cos(t), Math.sin(t)];
    b.shell(
      [[1.3, 0.14, -0.1], [1.42, 0.13, 0.1], [1.56, 0.1, 0.16], [Math.min(1.86, wide - 0.2), 0.02, 0.02]].map(([r, w, h]) => [p(r * e - w * f, r * f + w * e, h - 0.12), p(r * e, r * f, h), p(r * e + w * f, r * f - w * e, h - 0.12)]),
      silver,
    );
  }
  const lamp = (x: number, y: number, r: number, tint: number, h = 0.02) =>
    b.quad(p(x - r, y, h), p(x, y - r, h), p(x + r, y, h), p(x, y + r, h), tint, 1.8);
  for (let i = 0; i < 16; i++)
    lamp(1.09 * (wide - 0.14) * Math.cos((i * Math.PI) / 8), (wide - 0.14) * Math.sin((i * Math.PI) / 8), 0.055, i % 4 ? sap : dew);
  collar(b, s, 0, z, size, [0, up], silver, sap);
}

// The clamp of a Rindhalu carrier closes like a spider's foot. Each jaw is one
// hooked claw: a thick knuckle, a bend, and a bright point that rests on the rim
// of the collar. Middle of the claw as [out, up], half width, half thickness.
const hook = [
  [11, -8.8, 2.1, 2],
  [14.2, -7.2, 2.5, 2.3],
  [16.4, -4.1, 2.2, 1.9],
  [16, -1.1, 1.7, 1.3],
  [13.6, 0.8, 1.2, 0.8],
  [10.8, 1.3, 0.8, 0.5],
  [8.1, 0.7, 0.1, 0.1],
];
const claw: Draw = (b, m) => {
  const line = flow(hook, 4);
  const loop = (i: number, n = 8) => {
    const [x, z, w, h] = line[i],
      [a, c] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
      l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
      [ox, oz] = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
    return Array.from({ length: n }, (_, k) => {
      const t = (k * 2 * Math.PI) / n;
      return m(x + ox * h * Math.sin(t), w * Math.cos(t), z + oz * h * Math.sin(t));
    });
  };
  b.shell(line.map((_, i) => loop(i)), (j, i) => (j > 14 ? silver : i > 3 ? orchid : dusk));
  // The pin it turns on, and a vein of light down the inside of the bend.
  for (const side of [-1, 1]) {
    const disc = (r: number, y: number) =>
      Array.from({ length: 10 }, (_, i) => m(12.16 + r * Math.cos((i * Math.PI) / 5), side * y, -5 + r * Math.sin((i * Math.PI) / 5)));
    b.shell([disc(2, 1.8), disc(1.8, 3.1), disc(1.1, 3.4), disc(0.01, 3.4)], (j) => (j ? pewter : umbra));
  }
  b.patch(line.slice(9, 20).map(([x, z, w, h]) => [m(x - h * 1.05, -w * 0.22, z - 0.1), m(x - h * 1.05, w * 0.22, z - 0.1)]), sap, 1.3);
};
export const spiderClamp = (metres: number, reach: number) =>
  clampFor(metres, { reach, stages: 4, mast: [13, 8.8], jaws: 8, open: 0.85, paint: orchid, metal: silver, dark: umbra, lit: sap, lamp: dew, jaw: claw });
