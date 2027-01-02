import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { navy, type NavyId } from '../../lib/world/navy';
import { HullBuilder } from '../aurora/mesh';
import * as kit from '../classes/kit';

// The Earth Navy's new ships, in the manner of the old navies of the sea: haze
// grey over a black waterline and a red bottom, flat slab sides that lean in, flat
// eight-sided radars, missile cells in the deck and a big white number with a black
// shadow. All our own designs. Each is 240 units long in the frame of the class
// hulls: stations run from 0 at the stern to 240 at the bow, +Y is port, +Z is up.

export const haze = 0x929ca3,
  pale = 0xa9b2b7,
  shaded = 0x717b83,
  deck = 0x474d54,
  tar = 0x15181c,
  oxide = 0x85291f,
  white = 0xf2f5f6,
  yellow = 0xf0b72f,
  alarm = 0xd8352a,
  gap = 0x1c2126,
  glass = 0x9fdcf0,
  warm = 0xffc46b,
  hot = 0x8fd8ff;
const { at, sides } = kit;
type Ctx = kit.Ctx;
type Flat = [s: number, y: number];

// ---- Lamps -------------------------------------------------------------

/** How bright a lamp is that flashes: when it does, from 0 to 1 of the round that they all keep. */
export const blink = (when: number) => 3 + 0.9 * (when - Math.floor(when));
/** One that burns all the time, and can be seen from as far. */
export const steady = 2.85;
/** And that of somebody who welds, each at their own work. */
export const weld = (n: number) => 4 + 0.09 * (n % 10);
/** The flames behind a fighter and the light in them, which grow and shrink with what her engines give. They start so
 * far from her middle. */
export const flames = { glow: 1.51, light: 2.7, from: -15.5 };
/** A lamp as eight faces about its middle. From far off the shader draws it larger, so that it can be seen. */
export function lamp(x: number, y: number, z: number, r: number): [low: Vec3[], ring: Vec3[], high: Vec3[]] {
  const ring = [0, 1, 2, 3, 4].map((i): Vec3 => [
    x + r * Math.cos((i * Math.PI) / 2),
    y + r * Math.sin((i * Math.PI) / 2),
    z,
  ]);
  return [ring.map((): Vec3 => [x, y, z - r]), ring, ring.map((): Vec3 => [x, y, z + r])];
}

// ---- Paint -------------------------------------------------------------

/** Paint lies flat on a surface, and is marked by a glow too faint to see, a thousandth for each coat. It takes no
 * plating, and the shader of the Ring lifts it clear of what is under it, the further off the more. */
export const coat = (n: number) => n / 1000;

/** A stripe of paint on a deck. */
export function stripe(c: Ctx, a: Flat, b: Flat, wide: number, z: number, paint: number, glow = coat(1)) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    u = (-(b[1] - a[1]) / l) * (wide / 2),
    v = ((b[0] - a[0]) / l) * (wide / 2);
  const p = ([s, y]: Flat, k: number): Vec3 => [at(s + u * k), y + v * k, z];
  c.b.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1), paint, glow);
}
/** The same in dashes. */
export function dashes(c: Ctx, a: Flat, b: Flat, wide: number, z: number, paint: number, n: number) {
  const on = (t: number): Flat => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < n; i++) stripe(c, on((i + 0.2) / n), on((i + 0.8) / n), wide, z, paint);
}
/** The border of a patch of deck. */
export function border(c: Ctx, s0: number, s1: number, y0: number, y1: number, z: number, wide: number, paint: number) {
  stripe(c, [s0, y0], [s1, y0], wide, z, paint);
  stripe(c, [s0, y1], [s1, y1], wide, z, paint);
  stripe(c, [s0, y0], [s0, y1], wide, z, paint);
  stripe(c, [s1, y0], [s1, y1], wide, z, paint);
}
/** A ring of paint round a landing spot. */
export function spot(c: Ctx, s: number, y: number, r: number, z: number, paint: number, wide = 0.5) {
  const n = c.fine ? 28 : 14;
  const round = (radius: number) =>
    Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / n;
      return [at(s + radius * Math.cos(a)), y + radius * Math.sin(a), z];
    });
  c.b.patch([round(r), round(r - wide)], paint, coat(1));
}

// Square numerals, three cells wide and five tall, as a navy paints them.
const numerals: Record<string, string> = {
  0: '111101101101111',
  1: '010110010010111',
  2: '111001111100111',
  3: '111001111001111',
  4: '101101111001001',
  5: '111100111001111',
  6: '111100111101111',
  7: '111001001001001',
  8: '111101111101111',
  9: '111101111001111',
};
/** Numbers on any surface: `place` says where a point of the lettering lies. Each row of cells is one piece. */
export function figures(
  c: Ctx,
  text: string,
  size: number,
  place: (across: number, up: number, lift: number) => Vec3,
  shadow = true,
) {
  const cell = size / 5;
  const lay = (dx: number, dy: number, lift: number, paint: number, n: number) =>
    [...text].forEach((letter, i) => {
      const x0 = (i - (text.length - 1) / 2) * 4 - 1.5;
      const bits = numerals[letter];
      for (let row = 0; row < 5; row++)
        for (let j = 0; j < 3; j++) {
          if (bits[row * 3 + j] !== '1') continue;
          let end = j;
          while (end < 2 && bits[row * 3 + end + 1] === '1') end++;
          const a = (x0 + j + dx) * cell,
            b = (x0 + end + 1 + dx) * cell,
            lo = (1.5 - row + dy) * cell,
            hi = (2.5 - row + dy) * cell;
          c.b.quad(place(a, lo, lift), place(b, lo, lift), place(b, hi, lift), place(a, hi, lift), paint, coat(n));
          j = end;
        }
    });
  if (shadow) lay(0.36, -0.36, 0.1, tar, 2);
  lay(0, 0, 0.2, white, 3);
}
/** On a deck, read from astern. */
export const onDeck =
  (s: number, y: number, z: number) =>
  (a: number, u: number, lift: number): Vec3 => [at(s + u), y - a, z + lift];
/** On the side of a hull or a house whose half beam is known. */
const onSide =
  (s: number, z: number, side: number, half: (s: number, z: number) => number) =>
  (a: number, u: number, lift: number): Vec3 => [at(s - side * a), side * (half(s - side * a, z + u) + lift), z + u];

/** The Navy's badge: a white star in a dark disc. */
export function star(c: Ctx, r: number, place: (across: number, up: number, lift: number) => Vec3) {
  const n = c.fine ? 24 : 12;
  const ring = (radius: number, count: number, lift: number, inner = radius) =>
    Array.from({ length: count }, (_, i): Vec3 => {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / count,
        q = i % 2 ? inner : radius;
      return place(q * Math.cos(a), q * Math.sin(a), lift);
    });
  const fill = (points: Vec3[], lift: number, paint: number, n: number) =>
    c.b.patch([[...points, points[0]], [...points, points[0]].map(() => place(0, 0, lift))], paint, coat(n));
  fill(ring(r, n, 0.08), 0.08, 0x1d3557, 2);
  fill(ring(r * 0.92, 10, 0.16, r * 0.37), 0.16, white, 3);
}

// ---- Shapes ------------------------------------------------------------

/** A hull as a shipwright draws it: half beam at the deck and at the water, the deck, and the keel. */
type Line = [s: number, deck: number, water: number, top: number, keel: number];
function hullForm(c: Ctx, lines: Line[], o: { top?: number; bottom?: number; side?: number; water?: number } = {}) {
  const water = o.water ?? -1.6,
    band = 1.5;
  const levels = ([, , , top, keel]: number[]) => {
    const low = Math.max(water - band, keel + 0.06 * (top - keel)),
      high = Math.max(low + 0.03, Math.min(water, top - 0.1));
    return [low, high];
  };
  const shape = (k: number[]) => {
    const [, hd, hw, top, keel] = k,
      [low, high] = levels(k);
    return kit.outline(
      kit.mirror([
        [hw * 0.42, keel],
        [hw * 0.98, keel + (low - keel) * 0.55],
        [hw, low, 0],
        [hw, high, 0],
        [hw + (hd - hw) * 0.45, high + (top - high) * 0.62, 0],
        [hd, top, 0],
      ]),
      hullRound(c),
      c.fine ? 4 : 2,
    );
  };
  const marks = (s: number) => levels(kit.ease(lines, s));
  kit.sweep(c, lines, shape, (s, _y, z) => {
    const [low, high] = marks(s),
      k = kit.ease(lines, s);
    if (z > k[3] - 0.05) return o.top ?? deck;
    return z > high ? (o.side ?? haze) : z > low ? tar : (o.bottom ?? oxide);
  });
  const first = kit.ring(lines[0][0], shape(lines[0]));
  kit.cap(c, first, shaded);
  const last = lines.at(-1)!;
  kit.cap(c, kit.ring(last[0], shape(last)), o.side ?? haze);
  /** Her half beam over the water, at a station and a height. */
  return (s: number, z: number) => {
    const k = kit.ease(lines, s),
      high = levels(k)[1],
      knee = high + (k[3] - high) * 0.62,
      mid = k[2] + (k[1] - k[2]) * 0.45;
    if (z <= high) return k[2];
    return z < knee
      ? k[2] + ((mid - k[2]) * (z - high)) / (knee - high)
      : mid + ((k[1] - mid) * (z - knee)) / (k[3] - knee || 1);
  };
}
const hullRound = (c: Ctx) => (c.fine ? 3 : 2.4);

/** One level of a deck house: a rectangle with its corners cut off at 45 degrees. */
export type Storey = { z: number; s0: number; s1: number; w: number; cut?: number; y?: number };
/** The faces of a house, counted from the front, round by port. */
export const [FRONT, FORE_PORT, PORT, AFT_PORT, AFT, AFT_STARBOARD, STARBOARD, FORE_STARBOARD] = [0, 1, 2, 3, 4, 5, 6, 7];
export type House = {
  /** A point of a face: 0 to 1 along it and 0 to 1 up it, and how far out. */
  on: (storey: number, face: number, t: number, u: number, lift?: number) => Vec3;
};
/** A house with flat faces and hard edges. */
export function house(
  c: Ctx,
  storeys: Storey[],
  paint: number | ((storey: number, face: number) => number),
  roof = shaded,
): House {
  const rings = storeys.map(({ z, s0, s1, w, cut = 0, y = 0 }) => {
    const h = w / 2,
      k = Math.max(0.01, Math.min(cut, h - 0.01, (s1 - s0) / 2 - 0.01));
    return (
      [
        [s1, y - h + k],
        [s1, y + h - k],
        [s1 - k, y + h],
        [s0 + k, y + h],
        [s0, y + h - k],
        [s0, y - h + k],
        [s0 + k, y - h],
        [s1 - k, y - h],
      ] as Flat[]
    ).map(([s, v]): Vec3 => [at(s), v, z]);
  });
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8;
      c.b.quad(
        rings[j][i],
        rings[j][n],
        rings[j + 1][n],
        rings[j + 1][i],
        typeof paint === 'number' ? paint : paint(j, i),
      );
    }
  kit.cap(c, rings.at(-1)!, roof);
  return {
    on(storey, face, t, u, lift = 0.12) {
      const a = rings[storey][face],
        b = rings[storey][(face + 1) % 8],
        d = rings[storey + 1][face],
        e = rings[storey + 1][(face + 1) % 8];
      const p = a.map((v, k) => (v + (b[k] - v) * t) * (1 - u) + (d[k] + (e[k] - d[k]) * t) * u);
      const along = b.map((v, k) => v - a[k]),
        up = d.map((v, k) => v - a[k]);
      const n = [
        along[1] * up[2] - along[2] * up[1],
        along[2] * up[0] - along[0] * up[2],
        along[0] * up[1] - along[1] * up[0],
      ];
      const l = Math.hypot(...n) || 1;
      return p.map((v, k) => v + (n[k] / l) * lift) as Vec3;
    },
  };
}
/** A flat eight-sided radar let into a face. */
export function radar(c: Ctx, h: House, storey: number, face: number, size: [number, number] = [0.72, 0.72], middle = 0.5) {
  const ring = (k: number, lift: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4,
        r = 1 / Math.cos(Math.PI / 8);
      return h.on(
        storey,
        face,
        0.5 + 0.5 * size[0] * k * r * Math.cos(a),
        middle + 0.5 * size[1] * k * r * Math.sin(a),
        lift,
      );
    });
  const fill = (k: number, lift: number, paint: number) => {
    const edge = ring(k, lift);
    c.b.patch([edge, edge.map(() => h.on(storey, face, 0.5, middle, lift))], paint, coat(k < 1 ? 2 : 1));
  };
  fill(1, 0.1, shaded);
  fill(0.86, 0.2, pale);
}
/** A strip on a face: glazing, a door or a number board. */
export function strip(
  c: Ctx,
  h: House,
  storey: number,
  face: number,
  [t0, t1, u0, u1]: number[],
  paint: number,
  glow = coat(1),
) {
  c.b.quad(
    h.on(storey, face, t0, u0),
    h.on(storey, face, t1, u0),
    h.on(storey, face, t1, u1),
    h.on(storey, face, t0, u1),
    paint,
    glow,
  );
}
/** The windows of a bridge, round her front. */
export function bridge(c: Ctx, h: House, storey: number, u0 = 0.3, u1 = 0.72) {
  for (const face of [FRONT, FORE_PORT, FORE_STARBOARD])
    strip(c, h, storey, face, [0.04, 0.96, u0, u1], glass, face === FRONT ? 0.85 : 0.6);
  for (const face of [PORT, STARBOARD]) {
    const [t0, t1] = face === PORT ? [0.03, 0.4] : [0.6, 0.97];
    strip(c, h, storey, face, [t0, t1, u0, u1], glass, 0.5);
  }
}
/** Rows of lit ports along a hull. */
function ports(c: Ctx, half: (s: number, z: number) => number, s0: number, s1: number, z: number, n: number) {
  const count = c.fine ? n : Math.ceil(n / 2);
  for (const side of sides)
    for (let i = 0; i < count; i++) {
      if (i % 5 === 3) continue;
      const s = s0 + ((s1 - s0) * (i + 0.5)) / count,
        w = ((s1 - s0) / count) * 0.26;
      const p = (ds: number, dz: number): Vec3 => [at(s + ds), side * (half(s + ds, z + dz) + 0.12), z + dz];
      c.b.quad(p(-w, -0.3), p(w, -0.3), p(w, 0.3), p(-w, 0.3), i % 4 === 1 ? white : warm, 1.3);
    }
}
/** Missile cells, flush with the deck. */
function cells(c: Ctx, s0: number, s1: number, y0: number, y1: number, z: number, nx: number, ny: number) {
  c.b.box(at((s0 + s1) / 2), (y0 + y1) / 2, z, s1 - s0 + 0.8, y1 - y0 + 0.8, 0.5, shaded);
  const w = (s1 - s0) / nx,
    d = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const s = s0 + i * w,
        y = y0 + j * d;
      c.b.quad(
        [at(s + w * 0.12), y + d * 0.12, z + 0.3],
        [at(s + w * 0.88), y + d * 0.12, z + 0.3],
        [at(s + w * 0.88), y + d * 0.88, z + 0.3],
        [at(s + w * 0.12), y + d * 0.88, z + 0.3],
        (i + j) % 7 === 3 ? pale : gap,
        coat(1),
      );
    }
}
/** A close-in gun: a white dome over a short barrel. */
export function closeIn(c: Ctx, s: number, y: number, z: number, size = 1, aim = 1) {
  kit.spin(
    c,
    s,
    y,
    z,
    [
      [1.1 * size, 0],
      [1.1 * size, 0.9 * size],
      [0.85 * size, 1.1 * size],
      [0.85 * size, 2.6 * size],
      [0.6 * size, 3.2 * size],
      [0, 3.5 * size],
    ],
    white,
    { seg: c.fine ? 14 : 8 },
  );
  kit.tube(c, [at(s), y, z + 1.3 * size], [at(s) + aim * 2.5 * size, y, z + 1.6 * size], 0.28 * size, gap, { seg: 6 });
}
/** A mast with yards and a lamp. */
export function mast(c: Ctx, s: number, y: number, z: number, tall: number, rake = 0) {
  const top: Vec3 = [at(s - rake), y, z + tall];
  kit.tube(c, [at(s), y, z], top, 0.55, shaded, { r2: 0.28, seg: 6 });
  for (const [t, w] of [
    [0.5, 4.2],
    [0.74, 2.8],
  ]) {
    const x = at(s - rake * t),
      h = z + tall * t;
    kit.tube(c, [x, y - w, h], [x, y + w, h], 0.2, shaded, { seg: 5 });
    for (const side of sides) c.b.box(x, y + side * w, h + 0.4, 0.5, 0.5, 0.9, pale);
  }
  c.b.box(top[0], y, top[2] + 0.3, 0.7, 0.7, 0.7, alarm, 2.4);
}
const lamps = (c: Ctx, s: number, y: number, z: number, size = 0.9) => {
  kit.beacon(c, s, y, z, 0xff3b30, size);
  kit.beacon(c, s, -y, z, 0x35e08a, size);
};

// ---- Aircraft on a deck --------------------------------------------------

/** A fighter with her wings folded, or spread, a few dozen faces in all. */
export function parked(c: Ctx, s: number, y: number, z: number, heading: number, long: number, spread = false) {
  const b = new HullBuilder(),
    wing = spread ? 0.42 : 0.22,
    lift = spread ? 0.1 : 0.3;
  const nose: Vec3 = [0.5, 0, 0.1];
  const flank = (k: number): Vec3[] => [
    [0.12, k * 0.08, 0.06],
    [-0.44, k * 0.1, 0.07],
  ];
  const spine: Vec3[] = [
    [0.14, 0, 0.2],
    [-0.44, 0, 0.15],
  ];
  for (const k of sides) {
    const [f, a] = flank(k);
    b.quad(nose, f, spine[0], spine[0], pale);
    b.quad(f, a, spine[1], spine[0], k > 0 ? pale : haze);
    b.quad(nose, f, [f[0], 0, 0.04], [f[0], 0, 0.04], shaded);
    // Wing and fin.
    b.quad([0.08, k * 0.08, 0.1], [-0.16, k * wing, lift], [-0.32, k * wing, lift], [-0.34, k * 0.1, 0.1], haze);
    b.quad([-0.26, k * 0.08, 0.14], [-0.42, k * 0.16, 0.34], [-0.5, k * 0.16, 0.34], [-0.46, k * 0.08, 0.14], shaded);
  }
  b.quad([0.3, -0.03, 0.155], [0.3, 0.03, 0.155], [0.14, 0.04, 0.215], [0.14, -0.04, 0.215], 0xd9a441, 0.25);
  const place = new Matrix4()
    .makeRotationZ(heading)
    .scale(new Vector3(long, long, long))
    .setPosition(at(s), y, z);
  c.b.graft(b, place);
}

// ---- The ships -----------------------------------------------------------

/** The fleet carrier: an angled deck, catapults, lifts at the edge, and an island to starboard. */
function yorktown(c: Ctx, number: string) {
  const { metres } = navy.yorktown;
  const form = hullForm(c, [
    [13, 14, 12.5, 9.5, -8],
    [40, 15.5, 15, 9.5, -11.5],
    [120, 16, 15.8, 9.5, -12.5],
    [180, 14.5, 12, 9.5, -12],
    [214, 11.5, 5.5, 10, -10.5],
    [230, 9.5, 2.2, 11, -7],
    [237, 8.5, 1, 12, -1],
  ]);
  // Her deck is one plate with the landing lane at an angle, over a skirt that leans in.
  const plan: Flat[] = [
    [238.5, -11],
    [238.5, 11],
    [232, 14],
    [176, 17],
    [150, 33],
    [140, 35],
    [72, 35],
    [46, 27],
    [12, 25],
    [6, 21],
    [6, -18],
    [12, -21],
    [52, -22],
    [64, -28],
    [156, -28],
    [170, -20],
    [204, -15],
  ];
  const level = (k: number, z: number, draw = 0) =>
    plan.map(([s, y]): Vec3 => [at(s < 20 ? s + draw : s > 220 ? s - draw : s), y * k, z]);
  const TOP = 15;
  c.b.loft([level(0.62, 7.5, 9), level(0.97, 12.4, 1), level(1, 12.8), level(1, TOP)], haze, deck);
  const Z = TOP + 0.12;
  // The landing lane, from the round-down to the corner of the angle.
  const a: Flat = [9, -5],
    b: Flat = [146, 21.5];
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const beside = ([s, y]: Flat, d: number): Flat => [s - Math.sin(turn) * d, y + Math.cos(turn) * d];
  for (const d of [-9, 9]) stripe(c, beside(a, d), beside(b, d), 0.9, Z, white);
  dashes(c, a, b, 0.8, Z, yellow, c.fine ? 16 : 9);
  dashes(c, beside([20, -3], -12.5), beside(b, -12.5), 0.7, Z, alarm, c.fine ? 20 : 10);
  for (let i = 0; i < 6; i++)
    stripe(c, beside([14 - Math.sin(turn), -4], -7.5 + i * 3), beside([24, -2.1], -7.5 + i * 3), 1.3, Z, white);
  for (let i = 0; i < 4; i++) {
    const on: Flat = [42 + i * 7, -5 + (36 + i * 7 - 3) * Math.tan(turn)];
    stripe(c, beside(on, -9), beside(on, 9), 0.35, Z + 0.05, tar, coat(2));
  }
  // Catapults: two over the bow and two in the waist, with their blast screens. Two of these lie flat: one where
  // the fighters roll to the start, and one in the landing lane.
  for (const [n, [from, to]] of (
    [
      [
        [158, -8],
        [235, -6.5],
      ],
      [
        [158, 7],
        [235, 6.5],
      ],
      [
        [88, 15],
        [147, 29],
      ],
      [
        [96, 23],
        [142, 33],
      ],
    ] as Flat[][]
  ).entries()) {
    stripe(c, from, to, 1.5, Z, shaded);
    stripe(c, from, to, 0.5, Z + 0.06, tar, coat(2));
    const way = Math.atan2(to[1] - from[1], to[0] - from[0]);
    for (const d of [-1.9, 0, 1.9])
      c.b.box(
        at(from[0] - 5) - Math.sin(way) * d,
        from[1] - 5 * Math.tan(way) + Math.cos(way) * d,
        n % 2 ? TOP + 1 : Z,
        n % 2 ? 0.5 : 2,
        1.7,
        n % 2 ? 2 : 0.1,
        shaded,
      );
  }
  // Lifts, each a step under the deck with a white edge and the lit hangar below it.
  for (const [s0, s1, side] of [
    [70, 86, -1],
    [122, 138, -1],
    [140, 156, -1],
    [50, 66, 1],
  ]) {
    const y0 = side * (side > 0 ? 19 : 19.5),
      y1 = side * (side > 0 ? 29.5 : 29.5);
    c.b.box(at((s0 + s1) / 2), (y0 + y1) / 2, TOP - 0.9, s1 - s0, Math.abs(y1 - y0), 2.1, shaded);
    border(c, s0 + 0.5, s1 - 0.5, Math.min(y0, y1) + 0.5, Math.max(y0, y1) - 0.5, Z + 0.1, 0.5, white);
    // The door in her side.
    const w = (s1 - s0) * 0.46,
      m = (s0 + s1) / 2;
    c.b.box(at(m), side * 15.4, 5, 2 * w, 2.2, 5.6, gap);
    c.b.box(at(m), side * 16.4, 6.9, 2 * w - 1, 0.4, 0.7, warm, 1.5);
    c.b.box(at(m), side * 16.3, 3.4, 2 * w - 1, 0.3, 1.2, 0xb5783a, 0.5);
  }
  // The island: leaning sides, radars on its corners, a bridge, a funnel of masts.
  const isle = house(
    c,
    [
      { z: TOP, s0: 92, s1: 117, w: 8.6, cut: 2.6, y: -21.5 },
      { z: TOP + 8, s0: 93, s1: 116, w: 8, cut: 2.8, y: -21.5 },
      { z: TOP + 8.2, s0: 92, s1: 117.5, w: 9.6, cut: 3, y: -21.5 },
      { z: TOP + 11.4, s0: 92.4, s1: 117, w: 9.2, cut: 3, y: -21.5 },
      { z: TOP + 19, s0: 97, s1: 113, w: 7.4, cut: 3, y: -21.5 },
    ],
    (j, face) => (j === 3 && face % 2 ? pale : haze),
  );
  bridge(c, isle, 2, 0.25, 0.78);
  for (const face of [FORE_PORT, AFT_PORT, AFT_STARBOARD, FORE_STARBOARD]) radar(c, isle, 3, face, [0.8, 0.66]);
  for (const face of [PORT, STARBOARD]) {
    const place = (x: number, u: number, lift: number): Vec3 => isle.on(0, face, 0.5 - x / 20, 0.52 + u / 8, lift);
    figures(c, number, 5, (x, u, lift) => place(-x, u, lift));
    strip(c, isle, 3, face, [0.2, 0.8, 0.12, 0.24], warm, 0.9);
  }
  mast(c, 105, -21.5, TOP + 19, 15, 2);
  kit.spin(
    c,
    99.6,
    -21.5,
    TOP + 18.6,
    [
      [1.5, 0],
      [1.9, 1.2],
      [1.6, 2.6],
      [0.8, 3.5],
      [0, 3.8],
    ],
    white,
    { seg: c.fine ? 16 : 10 },
  );
  c.b.box(at(111), -21.5, TOP + 20.6, 0.5, 6.6, 2.6, shaded);
  // Her number on the bow, guns at the four corners, and the lamps of the lane.
  figures(c, number, 17, onDeck(203, 0, Z - 0.05));
  star(c, 7.5, onDeck(168.5, 9.5, Z - 0.05));
  for (const [s, y] of [
    [226, 15.2],
    [214, -15.8],
    [20, 24.5],
    [28, -20.6],
  ]) {
    c.b.box(at(s), y, 10.6, 7, 5, 1, shaded);
    closeIn(c, s, y, 11.1, 1.15, s > 100 ? 1 : -1);
  }
  for (const [s, y] of plan.filter((_, i) => i % 2 === 0)) kit.beacon(c, s, y * 0.985, TOP + 0.3, 0x6fd8ff, 0.7);
  ports(c, form, 24, 208, 2.6, 46);
  ports(c, form, 34, 196, -0.2, 40);
  figures(c, number, 7, onSide(222, 5, 1, form));
  figures(c, number, 7, onSide(222, 5, -1, form));
  // Fighters on deck, rows with folded wings and one on a catapult.
  const long = (navy.yellowjacket.metres / metres) * 240;
  for (let i = 0; i < 5; i++) parked(c, 166 + i * 5.2, -16.6 + i * 0.35, TOP, 2.45, long);
  for (let i = 0; i < 5; i++) parked(c, 24 + i * 6.2, -16.4, TOP, 0.9, long);
  for (let i = 0; i < 4; i++) parked(c, 122 + i * 6, -14.4, TOP, 2.2, long);
  for (let i = 0; i < 4; i++) parked(c, 20 + i * 6.4, 20.6, TOP, -0.7, long);
  // The lane stays clear, and so do the port catapult of the bow and two of the lifts: those are at work.
  parked(c, 166, 7, TOP, 0, long * 1.05, true);
  for (const y of [-8.2, 8.2]) for (const z of [-5, 3.4]) kit.bell(c, y, 3.9, { z, frame: shaded, hot });
  kit.beacon(c, 110, 35.4, 13.4, 0xff3b30, 1.2);
  kit.beacon(c, 110, -28.4, 13.4, 0x35e08a, 1.2);
}

/** The destroyer: a clipper bow, a house with radars on its corners, cells fore and aft. */
function decatur(c: Ctx, number: string) {
  const form = hullForm(
    c,
    [
      [13, 12.2, 11, 6.2, -6],
      [44, 14.6, 13.6, 6.4, -8.4],
      [110, 15.4, 14.6, 7.2, -9.4],
      [166, 13.8, 11, 9, -9.4],
      [205, 9.4, 4.8, 12, -8.6],
      [228, 4.8, 1.3, 14.6, -5.4],
      [239.6, 0.5, 0.2, 16.4, 9],
    ],
    { water: -1.2 },
  );
  // Bulwark and the chine along her side.
  const fore = house(
    c,
    [
      { z: 7, s0: 122, s1: 168, w: 27, cut: 9 },
      { z: 19, s0: 125.5, s1: 163, w: 22, cut: 8.4 },
      { z: 19.2, s0: 124.5, s1: 164.5, w: 23.4, cut: 8.8 },
      { z: 22.4, s0: 125, s1: 163.6, w: 22.6, cut: 8.6 },
      { z: 27.6, s0: 130, s1: 156, w: 15, cut: 5 },
    ],
    (j, face) => (j === 0 && face % 2 ? pale : haze),
  );
  for (const face of [FORE_PORT, AFT_PORT, AFT_STARBOARD, FORE_STARBOARD]) radar(c, fore, 0, face, [0.74, 0.7], 0.56);
  bridge(c, fore, 2, 0.22, 0.8);
  strip(c, fore, 0, FRONT, [0.1, 0.9, 0.3, 0.38], shaded);
  mast(c, 140, 0, 27.4, 19, 7);
  house(
    c,
    [
      { z: 27.4, s0: 136, s1: 145, w: 7, cut: 2 },
      { z: 36, s0: 134.6, s1: 140.6, w: 3.4, cut: 1 },
    ],
    haze,
  );
  kit.spin(
    c,
    151,
    0,
    27.4,
    [
      [1.3, 0],
      [1.7, 1],
      [1.4, 2.3],
      [0.6, 3],
      [0, 3.2],
    ],
    white,
    { seg: c.fine ? 16 : 10 },
  );
  // Two heat stacks, with black caps.
  for (const [s, w] of [
    [112, 15],
    [84, 14],
  ]) {
    const stack = house(
      c,
      [
        { z: 7, s0: s - 9, s1: s + 9, w, cut: 2.6 },
        { z: 20, s0: s - 8.4, s1: s + 5.6, w: w * 0.66, cut: 2.2 },
        { z: 21.6, s0: s - 8.6, s1: s + 5.4, w: w * 0.68, cut: 2.2 },
      ],
      (j) => (j ? tar : haze),
      tar,
    );
    for (const face of [PORT, STARBOARD])
      for (let i = 0; i < 3; i++) strip(c, stack, 0, face, [0.16 + i * 0.25, 0.34 + i * 0.25, 0.5, 0.82], gap);
    for (const y of sides) stripe(c, [s - 6.4, y * w * 0.15], [s + 3.2, y * w * 0.15], w * 0.16, 21.75, 0xff7a30, 0.8);
  }
  // The house aft, with the hangar doors over the landing deck.
  const aft = house(
    c,
    [
      { z: 6.6, s0: 44, s1: 74, w: 24, cut: 3.4 },
      { z: 16.6, s0: 45.4, s1: 72, w: 19.6, cut: 3.2 },
    ],
    haze,
  );
  for (const t of [0.08, 0.54]) {
    strip(c, aft, 0, AFT, [t, t + 0.38, 0.06, 0.74], gap);
    strip(c, aft, 0, AFT, [t + 0.03, t + 0.35, 0.66, 0.74], warm, 1.1);
  }
  cells(c, 52, 68, -5.4, 5.4, 16.8, c.fine ? 8 : 6, 4);
  cells(c, 172, 190, -5.6, 5.6, 10.4, c.fine ? 8 : 6, 4);
  kit.turret(c, 203, 0, 11.7, 6, { paint: haze, trim: shaded, barrels: 1, reach: 2.3, bore: 0.12 });
  closeIn(c, 167, 0, 22.2 - 11.4, 1.3);
  closeIn(c, 48.6, 0, 16.6, 1.3, -1);
  // The landing deck.
  spot(c, 29, 0, 8.6, 6.55, white, 0.7);
  stripe(c, [29 - 5, -2.6], [29 + 5, -2.6], 1, 6.6, white);
  stripe(c, [29 - 5, 2.6], [29 + 5, 2.6], 1, 6.6, white);
  stripe(c, [29, -2.6], [29, 2.6], 1, 6.6, white);
  for (const y of [-10.4, 10.4]) stripe(c, [15, y], [43, y], 0.5, 6.55, white);
  // Boats, side missiles, rails and her number.
  for (const side of sides) {
    kit.slab(c, 92, 104, side * 11.2, 3, 8, 10.4, 0xd06a2c, { round: 1.1 });
    for (let i = 0; i < 2; i++)
      kit.tube(c, [at(98 + i * 3.4) - 19, side * 2, 9], [at(98 + i * 3.4) - 19, side * 9, 12.6], 1, pale, { seg: 8 });
    figures(c, number, 7.4, onSide(206, 5, side, form));
    c.b.box(at(17), side * 10.6, 7.3, 0.4, 1, 2, shaded);
  }
  ports(c, form, 40, 190, 3.6, 40);
  ports(c, form, 52, 176, 1, 30);
  c.b.box(at(118), 0, -9.6, 76, 3.4, 1.4, tar);
  kit.turn(
    c,
    0,
    -7.4,
    [
      [206, 0],
      [210, 2.4],
      [220, 3.5],
      [228, 3],
      [233, 0],
    ],
    oxide,
    { seg: c.fine ? 18 : 10 },
  );
  for (const y of [-6.4, 6.4]) kit.bell(c, y, 4.3, { z: -0.4, frame: shaded, hot });
  lamps(c, 146, 13.2, 20.6);
  kit.beacon(c, 237, 0, 17.4, white, 0.8);
}

/** The assault ship: a straight deck for landers, a long island, and a dock in her stern. */
function tarawa(c: Ctx, number: string) {
  const { metres } = navy.tarawa;
  const form = hullForm(c, [
    [20, 19.5, 18.6, 12, -7.6],
    [60, 20, 19.4, 12, -10.4],
    [150, 20, 19, 12, -11],
    [200, 17.6, 11, 12.4, -10.4],
    [226, 13.5, 3.8, 13.4, -7.4],
    [236, 11.6, 1.2, 14.4, 0],
  ]);
  const plan: Flat[] = [
    [238, -13],
    [238, 13],
    [226, 18],
    [200, 21.4],
    [20, 21.4],
    [14, 19],
    [14, -19],
    [20, -21.4],
    [200, -21.4],
    [226, -18],
  ];
  const TOP = 16,
    Z = TOP + 0.12;
  const level = (k: number, z: number, draw = 0) => plan.map(([s, y]): Vec3 => [at(s > 220 ? s - draw : s), y * k, z]);
  c.b.loft([level(0.86, 11, 6), level(1, 14.2), level(1, TOP)], haze, deck);
  // Landing spots, each with a lander or its ring, a centre line and the edge of the lane.
  const long = (54 / metres) * 240;
  for (let i = 0; i < 8; i++) {
    const s = 32 + i * 25;
    spot(c, s, 8, 7.4, Z, white, 0.6);
    stripe(c, [s - 9.5, 8], [s + 9.5, 8], 0.4, Z, yellow);
    if (i % 3 !== 1) lander(c, s, 8, TOP, long, i % 2 === 0);
  }
  dashes(c, [18, 8], [234, 8], 0.5, Z, white, 26);
  stripe(c, [18, -2.4], [226, -2.4], 0.5, Z, alarm);
  stripe(c, [18, 18.6], [200, 18.6], 0.6, Z, white);
  const isle = house(
    c,
    [
      { z: TOP, s0: 78, s1: 148, w: 11, cut: 3, y: -13.6 },
      { z: TOP + 9, s0: 80, s1: 145, w: 9.6, cut: 3, y: -13.6 },
      { z: TOP + 9.2, s0: 79, s1: 146.4, w: 10.8, cut: 3.4, y: -13.6 },
      { z: TOP + 12.4, s0: 79.4, s1: 146, w: 10.4, cut: 3.4, y: -13.6 },
    ],
    haze,
  );
  bridge(c, isle, 2, 0.24, 0.78);
  for (const s of [132, 94]) {
    const h = house(
      c,
      [
        { z: TOP + 12.2, s0: s - 8, s1: s + 8, w: 9, cut: 3, y: -13.6 },
        { z: TOP + 20, s0: s - 5.4, s1: s + 5, w: 6.4, cut: 2.4, y: -13.6 },
      ],
      (_j, face) => (face % 2 ? pale : haze),
    );
    for (const face of [FORE_PORT, AFT_PORT, AFT_STARBOARD, FORE_STARBOARD]) radar(c, h, 0, face, [0.76, 0.62]);
    mast(c, s, -13.6, TOP + 20, s > 100 ? 14 : 10, 2);
  }
  house(
    c,
    [
      { z: TOP + 12.2, s0: 106, s1: 121, w: 7, cut: 2, y: -13.6 },
      { z: TOP + 18, s0: 106.6, s1: 118, w: 5.4, cut: 1.6, y: -13.6 },
      { z: TOP + 19.4, s0: 106.4, s1: 118, w: 5.5, cut: 1.6, y: -13.6 },
    ],
    (j) => (j ? tar : haze),
    tar,
  );
  for (const face of [PORT, STARBOARD])
    figures(c, number, 6, (x, u, lift) => isle.on(0, face, 0.24 + x / 62, 0.52 + u / 9, lift));
  figures(c, number, 15, onDeck(221, -2, Z - 0.05));
  star(c, 6, onDeck(160, -12, Z - 0.05));
  // The dock in the stern: a lit cave with its gate let down, and a landing craft on the way out.
  c.b.box(at(20.4), 0, 1.2, 1.2, 23, 12.4, gap);
  for (const y of [-11.8, 11.8]) c.b.box(at(19.4), y, 1.2, 2, 1.4, 13.6, pale);
  c.b.box(at(19.4), 0, 8.2, 2, 25, 1.6, pale);
  for (const y of [-7, 0, 7]) c.b.box(at(19.6), y, 6.6, 0.5, 5, 0.9, warm, 1.9);
  c.b.box(at(19.7), 0, -1.4, 0.4, 21, 5.4, 0x9a6a34, 0.5);
  c.b.quad([at(20), -11, -5], [at(20), 11, -5], [at(5), 10, -8.6], [at(5), -10, -8.6], shaded);
  for (const y of [-9, 9]) stripe(c, [18.5, y], [6.5, y], 0.8, -5.2, yellow);
  kit.slab(c, 6.5, 21, 0, 12, -3.6, -0.6, shaded, { round: 1.4 });
  kit.slab(c, 7.6, 19.4, 3.8, 2.6, -0.8, 1.6, haze, { round: 0.5 });
  c.b.box(at(19.5), 3.8, 1, 0.5, 2, 0.8, glass, 1);
  for (const y of sides) for (const z of [-4.4, 4.6]) kit.bell(c, y * 16, 3.1, { z, frame: shaded, hot, root: 12 });
  for (const y of sides) c.b.box(at(16), y * 16, 0, 8, 6.6, 15, haze);
  // A lift to port, missiles and guns at her corners, ports along her side.
  c.b.box(at(112), 25, TOP - 0.9, 17, 8, 1.7, shaded);
  border(c, 104.4, 119.6, 21.8, 28.4, Z + 0.02, 0.5, white);
  c.b.box(at(112), 20, 7, 15, 1, 6.6, gap);
  c.b.box(at(112), 20.4, 9.4, 14, 0.5, 0.8, warm, 1.5);
  for (const [s, y, aim] of [
    [230, -10.4, 1],
    [17, 15.6, -1],
  ])
    closeIn(c, s, y, TOP, 1.3, aim);
  for (const s of [150.5, 74]) cells(c, s - 1.6, s + 3.6, -17, -9, TOP + 0.5, 3, 4);
  ports(c, form, 30, 196, 7.4, 42);
  ports(c, form, 40, 186, 3.8, 34);
  for (const side of sides) figures(c, number, 7.5, onSide(219, 6.4, side, form));
  lamps(c, 120, 21.8, 15, 1);
}
/** A lander with a turning engine on each wing tip. */
function lander(c: Ctx, s: number, y: number, z: number, long: number, folded: boolean) {
  const k = long / 20;
  kit.slab(c, s - 7.6 * k, s + 8 * k, y, 3.6 * k, z + 0.6 * k, z + 4 * k, haze, { round: 1.1 * k });
  c.b.box(at(s + 7.2 * k), y, z + 3 * k, 1.8 * k, 2.6 * k, 1 * k, glass, 0.6);
  const half = (folded ? 4.4 : 7.4) * k;
  c.b.box(at(s), y, z + 4.2 * k, 3 * k, 2 * half, 0.5 * k, pale);
  for (const side of sides) {
    kit.tube(c, [at(s), y + side * half, z + 2.4 * k], [at(s), y + side * half, z + 6.2 * k], 1.3 * k, shaded, {
      seg: 7,
    });
    c.b.box(at(s - 7.8 * k), y + side * 2.2 * k, z + 5 * k, 2 * k, 0.4 * k, 3.4 * k, haze);
  }
}

/** The attack boat: black, round and quiet, with a sail. */
function barracuda(c: Ctx, number: string) {
  const skin = 0x23292f,
    tile = 0x2b3238,
    belly = 0x4a1c19,
    n = c.fine ? 44 : 20,
    R = 14;
  const lines = [
    [18, 4.2],
    [30, 7.4],
    [48, 11],
    [70, 13.4],
    [92, R],
    [190, R],
    [208, 13.2],
    [222, 10.9],
    [232, 7.4],
    [238, 3.6],
    [240, 0],
  ];
  const marks = kit.stops(lines, c.fine ? 5 : 10);
  kit.turn(
    c,
    0,
    0,
    marks.map((s) => [s, kit.ease(lines, s)[1]]),
    skin,
    {
      seg: n,
      coat: (s, i) => {
        const a = (i + 0.5) / n;
        if (a > 0.62 && a < 0.88) return belly;
        return (Math.floor(s / 10) + Math.floor((i * 22) / n)) % 3 ? skin : tile;
      },
    },
  );
  // The sail, its planes and its masts.
  kit.pillar(
    c,
    [
      { z: 11.5, s0: 146, s1: 181, w: 8.4 },
      { z: 14.4, s0: 150, s1: 178, w: 6.4 },
      { z: 26, s0: 152, s1: 177, w: 5.6 },
      { z: 27.4, s0: 153, s1: 175.6, w: 4.4 },
    ],
    skin,
    { round: 2.7, roof: tile },
  );
  for (const side of sides) {
    kit.blade(
      c,
      [
        { lead: [at(174), side * 2.3, 23.6], trail: [at(165), side * 2.3, 23.6], thick: 1.3 },
        { lead: [at(171.5), side * 12, 23.6], trail: [at(166), side * 12, 23.6], thick: 0.7 },
      ],
      [0, 0, 1],
      skin,
    );
    figures(
      c,
      number,
      5.4,
      onSide(162, 18.4, side, () => 3.12),
    );
    c.b.box(at(175.5), side * 1.5, 25.4, 1.2, 0.9, 1, glass, 1);
  }
  for (const [s, tall, r] of [
    [171, 8, 0.5],
    [167.6, 11, 0.36],
    [163.6, 6.6, 0.6],
    [159.6, 9, 0.3],
  ])
    kit.tube(c, [at(s), 0, 27], [at(s), 0, 27 + tall], r, shaded, { seg: 6 });
  c.b.box(at(171), 0, 35.4, 1, 1, 1, alarm, 2.2);
  // Her stern: four planes, and a ring round the drive.
  for (const [y, z] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    kit.blade(
      c,
      [
        { lead: [at(44), y * 7, z * 7], trail: [at(23), y * 5, z * 5], thick: 1.8 },
        { lead: [at(33), y * 19, z * 19], trail: [at(22), y * 19, z * 19], thick: 0.9 },
      ],
      [0, z, y],
      skin,
    );
  kit.turn(
    c,
    0,
    0,
    [
      [4, 8.4],
      [6, 9.6],
      [16, 9.9],
      [21, 8.8],
      [20, 8],
      [6, 8],
      [4, 8.4],
    ],
    tile,
    { seg: c.fine ? 36 : 18 },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    kit.tube(
      c,
      [at(15), 4 * Math.cos(a), 4 * Math.sin(a)],
      [at(13), 8.4 * Math.cos(a), 8.4 * Math.sin(a)],
      0.6,
      shaded,
      { seg: 5 },
    );
  }
  kit.bell(c, 0, 4.6, { frame: tile, hot });
  // Hatches in two rows, a safety line and the marks at her bow.
  for (let i = 0; i < 6; i++)
    for (const side of sides) {
      const s = 88 + i * 9;
      kit.spin(
        c,
        s,
        side * 4,
        13.1,
        [
          [2.7, 0],
          [2.7, 0.7],
          [2.2, 0.95],
          [0, 1],
        ],
        tile,
        { seg: c.fine ? 20 : 10 },
      );
    }
  for (const side of sides) {
    stripe(c, [82, side * 8.2], [144, side * 8.2], 0.5, 11.6, white);
    for (let i = 0; i < 5; i++) c.b.box(at(226 - i * 0.6), side * (9.6 + i * 0.25), -3 + i * 1.6, 1.6, 0.9, 0.4, white);
    for (const z of [-3, 3])
      kit.turn(
        c,
        side * 8.8,
        z,
        [
          [213, 1.5],
          [224.4, 1.5],
          [224.4, 0],
        ],
        gap,
        { seg: 10 },
      );
  }
  kit.beacon(c, 84, 0, 14.6, warm, 1);
  kit.beacon(c, 30, 0, 8, white, 0.9);
  lamps(c, 169, 12.4, 23.6);
}

/** The strike fighter: two engines, two canted fins and a sharp grey wing. */
function yellowjacket(c: Ctx, number: string) {
  const body = [
    [14, 15, 9, -7, 3.4],
    [50, 19, 11, -8, 3.4],
    [100, 20, 13, -9, 3.2],
    [132, 17, 14, -9, 3],
    [165, 11, 13, -7.5, 2.5],
    [200, 7.4, 8.6, -6, 2.2],
    [226, 3.6, 4, -3.6, 2],
    [239, 0.6, 0.8, -0.8, 2],
  ];
  const shape = (k: number[]) => kit.oval(k[1], k[2], k[3], k[4], c.fine ? 32 : 18);
  const rings = kit.sweep(c, body, shape, (s, _y, z) => (s > 214 ? shaded : z > 1 ? haze : pale));
  kit.cap(c, rings[0], tar);
  // The hump and the glazed seat for two.
  const cover = [
    [96, 3, 12, 6, 2],
    [124, 6, 20, 6, 2],
    [146, 7, 23.4, 6, 2],
    [170, 5.6, 20, 5, 2],
    [190, 2.4, 11, 5, 2],
    [196, 0.4, 8.6, 6, 2],
  ];
  kit.sweep(c, cover, shape, (s) => (s < 132 ? haze : 0x8b6a24), {
    step: c.fine ? 3 : 8,
    glow: (s) => (s < 132 ? 0 : 0.16),
  });
  for (const s of [134, 158]) c.b.box(at(s), 0, kit.ease(cover, s)[2] - 2.2, 1.6, 9.6, 5.4, shaded);
  for (const side of sides) {
    // Air is no use to her: these take in heat. Square mouths under the edge of the wing.
    kit.slab(c, 62, 140, side * 20, 12, -9, 5, haze, { round: 2.4, ends: gap });
    kit.blade(
      c,
      [
        { lead: [at(176), side * 9, 4.4], trail: [at(150), side * 9, 4.4], thick: 1.6 },
        { lead: [at(128), side * 24, 4], trail: [at(40), side * 24, 4], thick: 5 },
        { lead: [at(84), side * 72, 1.6], trail: [at(44), side * 72, 1.6], thick: 2 },
      ],
      [0, 0, 1],
      haze,
      shaded,
    );
    // Canted fin and the plane behind it.
    kit.blade(
      c,
      [
        { lead: [at(74), side * 14, 9], trail: [at(28), side * 14, 9], thick: 2.6 },
        { lead: [at(38), side * 29, 44], trail: [at(14), side * 29, 44], thick: 1.2 },
      ],
      [0, 0.92, -side * 0.38],
      side > 0 ? haze : haze,
      shaded,
    );
    kit.blade(
      c,
      [
        { lead: [at(42), side * 17, -1], trail: [at(10), side * 17, -1], thick: 2.4 },
        { lead: [at(18), side * 46, -2], trail: [at(2.5), side * 46, -2], thick: 1 },
      ],
      [0, 0, 1],
      haze,
    );
    // Missiles at the tips and under the wing.
    for (const [s, y, z] of [
      [62, 74, 1.6],
      [70, 52, -5.4],
      [78, 36, -6.4],
    ]) {
      kit.turn(
        c,
        side * y,
        z,
        [
          [s - 26, 0],
          [s - 26, 2],
          [s + 22, 2],
          [s + 30, 1.2],
          [s + 33, 0],
        ],
        white,
        { seg: c.fine ? 14 : 8 },
      );
      for (const [v, w] of [
        [1, 0],
        [0, 1],
      ])
        c.b.box(at(s - 21), side * y, z, 7, 0.4 + v * 10, 0.4 + w * 10, shaded);
      if (z < 0) c.b.box(at(s), side * y, z + 3.4, 18, 1.2, 4.6, shaded);
    }
    star(c, 9, onDeck(66, side * 46, 4.6));
    figures(
      c,
      number,
      9,
      onSide(196, 1.6, side, (s, z) => {
        const k = kit.ease(body, s);
        return k[1] * Math.max(0.2, 1 - Math.abs((z - (k[2] + k[3]) / 2) / ((k[2] - k[3]) / 2)) ** k[4]) ** (1 / k[4]);
      }),
    );
    kit.bell(c, side * 9.4, 7.4, { z: 1, frame: shaded, hot });
  }
  // The Navy's stripe across the spine, a cannon in the nose and the lamps on her tips.
  kit.plate(c, body, shape, 84, 92, c.fine ? [9, 23] : [5, 13], yellow, { lift: 0.35, step: 4 });
  kit.tube(c, [at(206), 0, 7.6], [at(226), 0, 5.8], 1.1, gap, { seg: 8 });
  kit.beacon(c, 86, 75, 2, 0xff3b30, 2.2);
  kit.beacon(c, 86, -75, 2, 0x35e08a, 2.2);
}

const builders: Record<NavyId, (c: Ctx, number: string) => void> = {
  yorktown,
  tarawa,
  decatur,
  barracuda,
  yellowjacket,
};

/** A ship of the Navy, in metres about her own middle: +X to her bow, +Y to port, +Z up. `display` is for looking at her up close. */
export function navyGeometry(
  id: NavyId,
  detail: 'display' | 'flight' = 'display',
  number = navy[id].number,
): BufferGeometry {
  const b = new HullBuilder();
  builders[id]({ ...kit.quality(detail), b, paint: haze, racks: 0 }, number);
  const scale = navy[id].metres / 240;
  return b.geometry().scale(scale, scale, scale);
}
/** A fighter in the air as she is seen from a kilometer or more, in metres. */
export function navyWing(): BufferGeometry {
  const b = new HullBuilder();
  const c: Ctx = { ...kit.quality('flight'), b, paint: haze, racks: 0 };
  parked(c, 120, 0, 0, 0, navy.yellowjacket.metres, true);
  // Her engines are what is seen of her first: a hot end and a flame behind each.
  for (const side of sides) {
    b.box(-15, side * 1.6, 3.2, 1.6, 1.9, 1.9, white, 2.6);
    for (const [v, w] of [
      [1, 0],
      [0, 1],
    ])
      b.quad(
        [-15.5, side * 1.6 - v, 3.2 - w],
        [-15.5, side * 1.6 + v, 3.2 + w],
        [-29, side * 1.6 + 0.1 * v, 3.2 + 0.1 * w],
        [-29, side * 1.6 - 0.1 * v, 3.2 - 0.1 * w],
        hot,
        flames.glow,
      );
  }
  b.patch(lamp(-17.5, 0, 3.2, 0.8), 0xd6ecff, flames.light);
  b.patch(lamp(-2, 0, 7.2, 0.5), alarm, blink(0));
  return b.geometry();
}
/** A lander in the air, in metres about the spot that she stands on. */
export function navyLander(): BufferGeometry {
  const b = new HullBuilder();
  const c: Ctx = { ...kit.quality('flight'), b, paint: haze, racks: 0 };
  lander(c, 120, 0, 0, 54, false);
  b.patch(lamp(-2, 0, 11.8, 0.7), alarm, blink(0.5));
  b.patch(lamp(2, 20, 17.4, 0.6), alarm, 2);
  b.patch(lamp(2, -20, 17.4, 0.6), 0x35e08a, 2);
  b.patch(lamp(21, 0, 1.4, 0.7), white, 2.4);
  return b.geometry();
}
/** The turn of a hull that heads this way with her deck that way. */
export function heading(bow: Vector3, up: Vector3) {
  const x = bow.clone().normalize(),
    y = up.clone().cross(x).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}
