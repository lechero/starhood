import type { Vec3 } from '../../lib/astro/kepler';
import * as kit from '../classes/kit';

// What the ships of the balance points have in common. Each is 240 units long in
// the frame of the class hulls: stations run from 0 at the stern to 240 at the
// bow, +Y is port and +Z is up. All of them are our own designs.

export const cream = 0xf1ede0,
  bone = 0xd6d2c4,
  ash = 0x8d939a,
  gun = 0x59626c,
  slate = 0x363e48,
  tar = 0x171b21,
  signal = 0xf0661a,
  gold = 0xe8b24a,
  brass = 0xb98a3c,
  alarm = 0xe23b2c,
  rust = 0x8a4a31,
  lit = 0xffdda0,
  glass = 0x9fdcf0,
  lamp = 0x5c97ff,
  hot = 0x9fdcff;
export const { at, sides } = kit;

/** What a shipwright works with: the mesh and its fineness, and a list of her engines for whoever draws the flames. */
export type Yard = kit.Ctx & { bells: [y: number, z: number, r: number][] };
/** A section of a hull: station, half beam, crown, keel and how square it is. 2 is an ellipse. */
export type Knot = [s: number, half: number, top: number, bottom: number, power: number];
export interface Form {
  knots: number[][];
  n: number;
  shape: (k: number[]) => kit.P2[];
  /** Half her beam at a station and a height. */
  half: (s: number, z: number) => number;
  crown: (s: number) => number;
  keel: (s: number) => number;
}

/** A height at which her paint changes, which may rise and fall along her. */
export type Level = number | ((s: number) => number);
/** An ellipse, squared, whose rows of plates run along the given heights, so that a painted line has no steps in it. */
function strakes(k: number[], levels: Level[], n: number): kit.P2[] {
  const [s, half, top, bottom, power] = k,
    middle = (top + bottom) / 2,
    tall = (top - bottom) / 2,
    marks = levels.map((level) => {
      const t = Math.max(-1, Math.min(1, ((typeof level === 'number' ? level : level(s)) - middle) / (tall || 1)));
      return Math.asin(Math.sign(t) * Math.abs(t) ** (power / 2));
    }),
    ends = [-Math.PI / 2, ...marks, Math.PI / 2];
  // Each band keeps its share of the plates from end to end, or the rows would cross.
  const each = Math.max(2, Math.round(n / 2 / (levels.length + 1)));
  const angles = [-Math.PI / 2];
  for (let i = 0; i + 1 < ends.length; i++)
    for (let j = 1; j <= each; j++) angles.push(ends[i] + ((Math.max(ends[i], ends[i + 1]) - ends[i]) * j) / each);
  const on = (a: number, side: number): kit.P2 => {
    const cos = Math.cos(a),
      sin = Math.sin(a);
    return [
      side * half * Math.max(0, cos) ** (2 / power),
      middle + tall * Math.sign(sin) * Math.abs(sin) ** (2 / power),
    ];
  };
  // Counterclockwise as seen from ahead, like every outline of the kit.
  return [
    ...angles.map((a) => on(a, 1)),
    ...angles
      .slice(1, -1)
      .reverse()
      .map((a) => on(a, -1)),
  ];
}

/** A hull through its sections, smooth from end to end. */
export function form(
  c: Yard,
  knots: Knot[],
  paint: number | kit.Coat,
  o: {
    y?: number;
    z?: number;
    step?: number;
    stern?: number;
    bow?: number;
    n?: number;
    glow?: number | kit.Coat;
    levels?: Level[];
  } = {},
): Form {
  const wanted = o.n ?? (c.fine ? 36 : c.mid ? 20 : 10);
  const shape = (k: number[]) => (o.levels ? strakes(k, o.levels, wanted) : kit.oval(k[1], k[2], k[3], k[4], wanted));
  const n = shape(knots[1]).length;
  const rings = kit.sweep(c, knots, shape, paint, { step: o.step, y: o.y, z: o.z, glow: o.glow });
  if (o.stern !== undefined) kit.cap(c, rings[0], o.stern);
  if (o.bow !== undefined) kit.cap(c, rings.at(-1)!, o.bow);
  const section = (s: number) => kit.ease(knots, s);
  return {
    knots,
    n,
    shape,
    half(s, z) {
      const [, half, top, bottom, power] = section(s),
        up = Math.abs((z - (top + bottom) / 2) / ((top - bottom) / 2 || 1));
      return half * Math.max(0.02, 1 - Math.min(1, up) ** power) ** (1 / power);
    },
    crown: (s) => section(s)[2],
    keel: (s) => section(s)[3],
  };
}

/** A sash round a hull: a band that leans aft by so much for each unit it climbs. It lies just clear of the plating. */
export function sash(
  c: Yard,
  hull: Form,
  s0: number,
  s1: number,
  lean: number,
  paint: number,
  o: { above?: number; below?: number; lift?: number; y?: number; z?: number } = {},
) {
  const { above = -Infinity, below = Infinity, lift = 0.35 } = o,
    rows = c.fine ? 4 : 2;
  const point = (s: number, i: number): Vec3 => {
    const guess = hull.shape(kit.ease(hull.knots, s))[i % hull.n],
      station = s - lean * guess[1],
      [y, z] = hull.shape(kit.ease(hull.knots, station))[i % hull.n],
      middle = (hull.crown(station) + hull.keel(station)) / 2,
      long = Math.hypot(y, z - middle) || 1;
    return [at(station), (o.y ?? 0) + y + (y / long) * lift, (o.z ?? 0) + z + ((z - middle) / long) * lift];
  };
  // Only the cells between the two heights, in runs that hang together.
  let run: number[] = [];
  const lay = () => {
    if (run.length > 1)
      c.b.patch(
        Array.from({ length: rows + 1 }, (_, j) => run.map((i) => point(s0 + ((s1 - s0) * j) / rows, i))),
        paint,
      );
    run = [];
  };
  for (let i = 0; i <= hull.n; i++) {
    const z = point((s0 + s1) / 2, i)[2] - (o.z ?? 0);
    if (z >= above && z <= below) run.push(i);
    else lay();
  }
  lay();
}

/** How high her skin lies above a line that runs along her, `y` to port of her middle. */
function roof(hull: Form, s: number, y: number) {
  const points = hull.shape(kit.ease(hull.knots, s));
  let best = -Infinity;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    if ((a[0] - y) * (b[0] - y) > 0 || a[0] === b[0]) return;
    best = Math.max(best, a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]));
  });
  return best;
}
/** A bar that follows her skin from one station to another, as between the panes of a windscreen. */
export function bar(c: Yard, hull: Form, s0: number, s1: number, y: number, r: number, paint: number) {
  const n = c.fine ? 7 : 3,
    spots = Array.from({ length: n + 1 }, (_, i): Vec3 | undefined => {
      const s = s0 + ((s1 - s0) * i) / n,
        z = roof(hull, s, y);
      return Number.isFinite(z) ? [at(s), y, z + r * 0.3] : undefined;
    });
  for (let i = 0; i < n; i++) {
    const [a, b] = [spots[i], spots[i + 1]];
    if (a && b) kit.tube(c, a, b, r, paint, { seg: 6 });
  }
}
/** A stripe along her skin, between two places round her: 0 is the keel, 0.5 the crown, and port comes first. */
export function stripe(
  c: Yard,
  hull: Form,
  s0: number,
  s1: number,
  from: number,
  to: number,
  paint: number,
  lift = 0.35,
) {
  const a = Math.round(from * hull.n),
    b = Math.round(to * hull.n),
    rows = c.fine ? 8 : 3;
  const points = (s: number) => {
    const middle = (hull.crown(s) + hull.keel(s)) / 2,
      ring = hull.shape(kit.ease(hull.knots, s));
    return Array.from({ length: b - a + 1 }, (_, i): Vec3 => {
      const [y, z] = ring[(a + i) % hull.n],
        long = Math.hypot(y, z - middle) || 1;
      return [at(s), y * (1 + lift / long), z + ((z - middle) * lift) / long];
    });
  };
  c.b.patch(
    Array.from({ length: rows + 1 }, (_, j) => points(s0 + ((s1 - s0) * j) / rows)),
    paint,
  );
}

// Square letters and numbers, three cells wide and five tall.
const letters: Record<string, string> = {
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
  A: '010101111101101',
  C: '111100100100111',
  E: '111100110100111',
  H: '101101111101101',
  I: '111010010010111',
  L: '100100100100111',
  M: '101111101101101',
  O: '111101101101111',
  P: '111101111100100',
  R: '111101110101101',
  S: '111100111001111',
  T: '111010010010010',
  U: '101101101101111',
  W: '101101101111101',
};
/** Lettering on any surface: `place` says where a point of it lies. Each row of cells is one piece. */
export function mark(
  c: Yard,
  text: string,
  size: number,
  place: (across: number, up: number) => Vec3,
  tone = tar,
  glow = 0,
) {
  const cell = size / 5;
  [...text].forEach((letter, i) => {
    const bits = letters[letter],
      x0 = (i - (text.length - 1) / 2) * 4 - 1.5;
    if (!bits) return;
    for (let row = 0; row < 5; row++)
      for (let j = 0; j < 3; j++) {
        if (bits[row * 3 + j] !== '1') continue;
        let end = j;
        while (end < 2 && bits[row * 3 + end + 1] === '1') end++;
        const a = (x0 + j) * cell,
          b = (x0 + end + 1) * cell,
          low = (1.5 - row) * cell,
          high = (2.5 - row) * cell;
        c.b.quad(place(a, low), place(b, low), place(b, high), place(a, high), tone, glow);
        j = end;
      }
  });
}
/** On a deck, read from astern. */
export const onDeck =
  (s: number, y: number, z: number) =>
  (a: number, u: number): Vec3 => [at(s + u), y - a, z];
/** On her side, read from outside. */
export const onSide =
  (s: number, z: number, side: number, half: (s: number, z: number) => number, lift = 0.35) =>
  (a: number, u: number): Vec3 => [at(s - side * a), side * (half(s - side * a, z + u) + lift), z + u];

/** A drive bell, and a note of it for the flame. */
export function bell(c: Yard, y: number, z: number, r: number, o: { root?: number; frame?: number } = {}) {
  kit.bell(c, y, r, { z, frame: gun, hot, ...o });
  c.bells.push([y, z, r]);
}
/** A patch of flat paint, a little clear of what it lies on. */
export function patch(c: Yard, points: Vec3[], paint: number, glow = 0) {
  const middle = points
    .reduce((sum, p): Vec3 => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0])
    .map((v) => v / points.length) as Vec3;
  c.b.patch([[...points, points[0]], [...points, points[0]].map(() => middle)], paint, glow);
}
/** Red to port, green to starboard, and a white one behind. */
export function running(c: Yard, s: number, y: number, z: number, size = 1.3, stern?: [s: number, z: number]) {
  kit.beacon(c, s, y, z, 0xff3b30, size);
  kit.beacon(c, s, -y, z, 0x35e08a, size);
  if (stern) kit.beacon(c, stern[0], 0, stern[1], 0xffffff, size);
}
/** A searchlight on a yoke, looking ahead. */
export function searchlight(c: Yard, s: number, y: number, z: number, r: number) {
  kit.tube(c, [at(s), y, z - r * 1.8], [at(s), y, z - r * 0.6], r * 0.35, gun, { seg: 6 });
  kit.turn(
    c,
    y,
    z,
    [
      [s - r * 1.1, 0],
      [s - r, r * 0.7],
      [s + r * 0.5, r],
      [s + r * 0.8, r],
    ],
    slate,
  );
  kit.turn(
    c,
    y,
    z,
    [
      [s + r * 0.7, r * 0.9],
      [s + r * 0.72, 0],
    ],
    0xfff3d2,
    { glow: 2.2 },
  );
}
/** A mast with a yard, and the blue lamp that the Watch hangs over every door. */
export function mast(
  c: Yard,
  s: number,
  y: number,
  z: number,
  tall: number,
  o: { rake?: number; lamp?: boolean } = {},
) {
  const top: Vec3 = [at(s - (o.rake ?? 0)), y, z + tall];
  kit.tube(c, [at(s), y, z], top, 0.9, ash, { r2: 0.4, seg: 6 });
  const on = (t: number): Vec3 => [at(s - (o.rake ?? 0) * t), y, z + tall * t];
  for (const [t, w] of [
    [0.48, 5.4],
    [0.74, 3.4],
  ]) {
    const [x, , h] = on(t);
    kit.tube(c, [x, y - w, h], [x, y + w, h], 0.34, ash, { seg: 5 });
    for (const side of sides) c.b.box(x, y + side * w, h + 0.8, 0.8, 0.8, 1.6, cream);
  }
  c.b.box(top[0], top[1], top[2] + 0.6, 1.5, 1.5, 1.5, o.lamp ? lamp : alarm, o.lamp ? 3 : 2.4);
}
/** A round radome. */
export const dome = (c: Yard, s: number, y: number, z: number, r: number, paint = cream) =>
  kit.spin(
    c,
    s,
    y,
    z,
    [
      [r * 0.72, -r * 0.35],
      [r * 0.94, r * 0.3],
      [r, r * 0.8],
      [r * 0.86, r * 1.35],
      [r * 0.5, r * 1.72],
      [0, r * 1.85],
    ],
    paint,
  );
