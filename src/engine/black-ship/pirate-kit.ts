import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { ball, rod, spread, type Span } from '../fitting/shapes';
import { sides } from '../hull-kit';
import type { Yard } from '../new-species/craft-kit';
import { bell, round } from './civil-kit';

// What the pirates weld together. A hull is a crude box with cut edges, dark
// inside. Plates that do not match are laid over it from a fixed seed, and one
// in ten is missing. Then come pipes, tanks, cages, masts, lamps on cables and
// words by hand. Another seed makes another ship of the same gang.
// Lengths are in metres, and a station is counted from the bow.

export const paint = {
  rust: 0x6b3f28,
  ember: 0x85502f,
  oil: 0x22201d,
  tar: 0x34302b,
  olive: 0x4b4f38,
  moss: 0x5d6146,
  ash: 0x55534e,
  sand: 0x7b6a50,
  chalk: 0xd8d2c4,
  warning: 0xd9a21b,
  steel: 0x4a4946,
  bare: 0x8b867c,
  // The bright line a welder leaves.
  weld: 0x9c8d78,
  // Behind the plates.
  hollow: 0x14120f,
  soot: 0x191613,
  engine: 0x57c3ff,
  lamp: 0xff9a3d,
  window: 0xffc46b,
  alarm: 0xe0402c,
  core: 0xfff4e2,
};
type Roll = () => number;

// ── Surfaces ────────────────────────────────────────────────────────────

/** A flat stretch of the hull. `u` runs along it and `v` up it, both from 0 to 1. */
type Face = {
  at: (u: number, v: number, lift?: number) => Vec3;
  long: number;
  high: number;
};
/** A place on a face with its own axes in metres: along, up the face, and out of it. */
type Spot = (a: number, b: number, c: number) => Vec3;

const mix = (a: Vec3, b: Vec3, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Vec3;
const gap = (a: Vec3, b: Vec3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const unit = (a: Vec3, b: Vec3) => a.map((v, i) => (b[i] - v) / (gap(a, b) || 1)) as Vec3;
const cross = (a: Vec3, b: Vec3): Vec3 => {
  const c: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    long = Math.hypot(...c) || 1;
  return c.map((v) => v / long) as Vec3;
};
/** A face from its foot and its head, each from the bow end to the stern end.
 * `inside` is any point behind it, so that the face knows which way is out. */
export function face([a, b]: [Vec3, Vec3], [d, c]: [Vec3, Vec3], inside: Vec3): Face {
  const middle = mix(mix(a, b, 0.5), mix(d, c, 0.5), 0.5);
  let out = cross(unit(mix(a, d, 0.5), mix(b, c, 0.5)), unit(mix(a, b, 0.5), mix(d, c, 0.5)));
  if (out.reduce((sum, v, i) => sum + v * (middle[i] - inside[i]), 0) < 0) out = out.map((v) => -v) as Vec3;
  return {
    at: (u, v, lift = 0) => mix(mix(a, b, u), mix(d, c, u), v).map((p, i) => p + out[i] * lift) as Vec3,
    long: gap(mix(a, d, 0.5), mix(b, c, 0.5)),
    high: gap(mix(a, b, 0.5), mix(d, c, 0.5)),
  };
}
export function spot(f: Face, u: number, v: number): Spot {
  const o = f.at(u, v),
    out = unit(o, f.at(u, v, 1)),
    along = unit(o, f.at(u + 0.01, v)),
    up = cross(out, along),
    turn = up.reduce((sum, w, i) => sum + w * (f.at(u, v + 0.01)[i] - o[i]), 0) < 0 ? -1 : 1;
  return (a, b, c) => o.map((p, i) => p + along[i] * a + up[i] * turn * b + out[i] * c) as Vec3;
}

/** The same spot, so much higher over the skin. */
export const raised =
  (p: Spot, by: number): Spot =>
  (a, b, c) =>
    p(a, b, c + by);
/** A spot that looks straight up or straight down and lies along the keel, whatever the skin under it does. */
export const level = ({ x }: Yard, s: number, v: number, z: number, out = 1): Spot => (a, b, c) => [x(s) - a, v + b, z + out * c]; // prettier-ignore

/** One section of a hull: station, middle, half beam, crown, keel, and how far
 * the edges are cut off across and in height. The lower edges lose `chine` as much. */
export type Row = [s: number, y: number, half: number, crown: number, keel: number, across: number, high: number];
/** The names of the eight sides, in the order of the faces. */
export const PORT = 0,
  CROWN = 2,
  STARBOARD = 4,
  KEEL = 6;
type Box = {
  rows: Row[];
  /** The faces between two sections, eight for each stretch. */
  faces: Face[][];
  ends: [bow: Face, stern: Face];
  /** A place by its station, the side and how far up that side it is. On the crown and the keel, half is the middle. */
  on(s: number, side: number, v?: number): Spot;
};
export function box({ x }: Yard, rows: Row[], chine = 0.7): Box {
  const rings = rows.map(([s, y, half, crown, keel, a, h]): Vec3[] => {
    const at = (v: number, z: number): Vec3 => [x(s), y + v, z];
    return [
      at(half, keel + h * chine),
      at(half, crown - h),
      at(half - a, crown),
      at(a - half, crown),
      at(-half, crown - h),
      at(-half, keel + h * chine),
      at(a * chine - half, keel),
      at(half - a * chine, keel),
    ];
  });
  const heart = (j: number): Vec3 => [x(rows[j][0]), rows[j][1], (rows[j][3] + rows[j][4]) / 2];
  const faces = rings.slice(1).map((ring, j) =>
    ring.map((_, i) => {
      // The ring goes down on the starboard side, but every side is counted from its foot up.
      const next = (i + 1) % 8,
        [foot, head] = i === STARBOARD ? [next, i] : [i, next];
      return face([rings[j][foot], ring[foot]], [rings[j][head], ring[head]], mix(heart(j), heart(j + 1), 0.5));
    }),
  );
  // An end is a cross of flat steel. Its middle takes plates like the sides.
  const end = (j: number, inner: number) => {
    const r = rings[j];
    return face([r[7], r[6]], [r[2], r[3]], heart(inner));
  };
  const last = rows.length - 1;
  return {
    rows,
    faces,
    ends: [end(0, 1), end(last, last - 1)],
    on(s, side, v = 0.5) {
      let j = 0;
      while (j < last - 1 && s > rows[j + 1][0]) j++;
      return spot(faces[j][side], (s - rows[j][0]) / (rows[j + 1][0] - rows[j][0]), v);
    },
  };
}

// ── Plates ──────────────────────────────────────────────────────────────

/** A slab on a spot, from one height over the skin to another. The foot is open. */
export function slab({ m }: Yard, p: Spot, [a0, a1]: Span, [b0, b1]: Span, [c0, c1]: Span, tint: number, glow = 0) {
  const ring = (c: number): Vec3[] => [p(a0, b0, c), p(a1, b0, c), p(a1, b1, c), p(a0, b1, c)];
  const [foot, top] = [ring(c0), ring(c1)];
  m.quad(top[0], top[1], top[2], top[3], tint, glow);
  for (let i = 0; i < 4; i++) m.quad(foot[i], foot[(i + 1) % 4], top[(i + 1) % 4], top[i], tint, glow);
}

type Plates = {
  seed: string;
  /** About how long and how high a plate is. */
  size: Span;
  /** How far a plate stands off the frames. */
  thick: number;
  tints: readonly number[];
  /** The share of plates that are missing. */
  holes?: number;
  /** The aft edge stands so many times higher than the fore edge, like tiles on a roof. */
  tiled?: number;
  /** The share of plates that were mended with another on top. */
  mended?: number;
};
/** Lay plates over a face. Where one is missing the frames show. */
export function clad(y: Yard, f: Face, o: Plates & { roll?: Roll }) {
  const { roll = random(o.seed), thick, tints, holes = 0.1, tiled = 1, mended = 0.14 } = o,
    { m } = y;
  m.quad(f.at(0, 0), f.at(1, 0), f.at(1, 1), f.at(0, 1), paint.hollow);
  if (Math.min(f.long, f.high) < thick * 2) return;
  const n = Math.max(1, Math.round(f.high / o.size[1])),
    [du, dv] = [(thick * 0.45) / f.long, (thick * 0.45) / f.high];
  for (let i = 0; i < n; i++) {
    const [v0, v1] = [i / n, (i + 1) / n];
    for (let u = 0; u < 1;) {
      const step = (o.size[0] / f.long) * (0.6 + 0.8 * roll()),
        end = 1 - u - step < step * 0.55 ? 1 : u + step,
        lift = thick * (0.55 + 0.75 * roll()),
        tint = pick(roll, tints);
      if (roll() < holes) {
        // Two frames and a stringer behind the missing plate.
        const p = spot(f, u, (v0 + v1) / 2),
          [w, h] = [(end - u) * f.long, (v1 - v0) * f.high];
        for (const t of [0.3, 0.7]) slab(y, p, [w * t - thick * 0.3, w * t + thick * 0.3], [-h / 2, h / 2], [0, thick * 0.4], paint.steel); // prettier-ignore
        slab(y, p, [0, w], [-thick * 0.3, thick * 0.3], [0, thick * 0.3], paint.rust);
      } else {
        const edge = (e: number, v: number, c: number) => f.at(e, v, c),
          [a, b, c, d] = [u + du, end - du, v0 + dv, v1 - dv],
          [low, tall] = [lift / Math.sqrt(tiled), lift * tiled];
        const top = [edge(a, c, low), edge(b, c, tall), edge(b, d, tall), edge(a, d, low)],
          foot = [edge(a, c, 0), edge(b, c, 0), edge(b, d, 0), edge(a, d, 0)];
        m.quad(top[0], top[1], top[2], top[3], tint);
        for (let k = 0; k < 4; k++) m.quad(foot[k], foot[(k + 1) % 4], top[(k + 1) % 4], top[k], tint);
        if (roll() < mended) {
          // A smaller plate on top, with the weld bright all round it.
          const p = spot(f, u + (end - u) * (0.35 + 0.3 * roll()), v0 + (v1 - v0) * (0.35 + 0.3 * roll())),
            w = (end - u) * f.long * (0.14 + 0.14 * roll()),
            h = (v1 - v0) * f.high * (0.16 + 0.14 * roll()),
            r = thick * 0.28,
            hair = lift * Math.max(1, tiled);
          slab(y, p, [-w - r, w + r], [-h - r, h + r], [0, hair + thick * 0.14], paint.weld);
          slab(y, p, [-w, w], [-h, h], [hair, hair + thick * 0.4], pick(roll, tints));
        }
      }
      u = end;
    }
  }
}
/** Lay plates over a whole box: its eight sides and both ends. */
export function plated(y: Yard, form: Box, o: Plates & { ends?: boolean }) {
  const roll = random(o.seed);
  for (const stretch of form.faces) for (const f of stretch) clad(y, f, { ...o, roll });
  if (o.ends === false) return;
  for (const [i, f] of form.ends.entries()) {
    // The corners of an end are cut, so four slanted pieces of plain steel close it.
    const [side, near] = [form.faces.at(i - 1 + (i ? 0 : 1))!, i];
    for (const [a, b] of [
      [PORT, 0],
      [STARBOARD, 1],
    ])
      // prettier-ignore
      y.m.quad(side[a].at(near, 0), side[a].at(near, 1), f.at(b, 1), f.at(b, 0), paint.steel);
    clad(y, f, { ...o, roll, holes: 0 });
  }
}

/** A bent pipe. Its pieces run a little into each other, which is cheaper than a round joint at each bend. */
export function bent(y: Yard, points: Vec3[], r: number, tint: number, n = 6) {
  points.slice(1).forEach((to, i) => {
    const way = unit(points[i], to),
      past = (p: Vec3, e: number) => p.map((v, k) => v + way[k] * r * e) as Vec3;
    rod(y.pen, past(points[i], -0.7), past(to, 0.7), r, tint, { n });
  });
}

// ── Things that were welded on ──────────────────────────────────────────

/** Twelve small parts, each drawn at a scale of one metre or so. */
const junk: ((y: Yard, p: Spot, r: number, tint: number) => void)[] = [
  // A box with a lid.
  (y, p, r, tint) => {
    slab(y, p, [-r, r], [-0.7 * r, 0.7 * r], [0, 0.8 * r], tint);
    slab(y, p, [-0.8 * r, 0.8 * r], [-0.5 * r, 0.5 * r], [0.8 * r, r], paint.steel);
  },
  // A step.
  (y, p, r, tint) => {
    slab(y, p, [-1.3 * r, 0.9 * r], [-0.6 * r, 0.6 * r], [0, 0.45 * r], tint);
    slab(y, p, [-0.4 * r, 0.8 * r], [-0.4 * r, 0.4 * r], [0.45 * r, r], tint);
  },
  // A vent with slats.
  (y, p, r) => {
    slab(y, p, [-r, r], [-0.8 * r, 0.8 * r], [0, 0.3 * r], paint.steel);
    for (const a of [-0.6, -0.2, 0.2, 0.6]) slab(y, p, [(a - 0.12) * r, (a + 0.12) * r], [-0.65 * r, 0.65 * r], [0.3 * r, 0.5 * r], paint.oil); // prettier-ignore
  },
  // A can that lies along the hull, in a strap.
  (y, p, r, tint) => {
    rod(y.pen, p(-1.2 * r, 0, 0.45 * r), p(1.2 * r, 0, 0.45 * r), 0.45 * r, tint, { n: 8 });
    slab(y, p, [-0.15 * r, 0.15 * r], [-0.55 * r, 0.55 * r], [0, 0.98 * r], paint.steel);
  },
  // A can that stands.
  (y, p, r, tint) => {
    rod(y.pen, p(0, 0, 0), p(0, 0, 1.3 * r), 0.55 * r, tint, { n: 8 });
    rod(y.pen, p(0, 0, 1.3 * r), p(0, 0, 1.6 * r), 0.25 * r, paint.bare, { n: 6 });
  },
  // A pipe that comes out and goes back in.
  (y, p, r) => bent(y, [p(-1.3 * r, 0, 0), p(-1.3 * r, 0, 0.6 * r), p(1.3 * r, 0, 0.6 * r), p(1.3 * r, 0, 0)], 0.2 * r, paint.bare), // prettier-ignore
  // Two cables into one box.
  (y, p, r, tint) => {
    slab(y, p, [-0.4 * r, 0.4 * r], [-0.5 * r, 0.5 * r], [0, 0.5 * r], tint);
    for (const b of [-0.25, 0.25]) rod(y.pen, p(0.4 * r, b * r, 0.25 * r), p(2.2 * r, b * 1.6 * r, 0.1 * r), 0.1 * r, paint.oil, { n: 5 }); // prettier-ignore
  },
  // A rib.
  (y, p, r) => slab(y, p, [-0.16 * r, 0.16 * r], [-1.7 * r, 1.7 * r], [0, 0.5 * r], paint.ember),
  // A ladder.
  (y, p, r) => {
    for (const a of sides) slab(y, p, [(a * 0.4 - 0.05) * r, (a * 0.4 + 0.05) * r], [-1.5 * r, 1.5 * r], [0, 0.25 * r], paint.bare); // prettier-ignore
    for (const b of spread(5, -1.2, 1.2)) slab(y, p, [-0.35 * r, 0.35 * r], [(b - 0.05) * r, (b + 0.05) * r], [0.1 * r, 0.2 * r], paint.bare); // prettier-ignore
  },
  // A fan in its ring.
  (y, p, r) => {
    rod(y.pen, p(0, 0, 0), p(0, 0, 0.45 * r), 0.8 * r, paint.steel, { n: 10 });
    for (const a of [0, 1]) slab(y, p, a ? [-0.6 * r, 0.6 * r] : [-0.1 * r, 0.1 * r], a ? [-0.1 * r, 0.1 * r] : [-0.6 * r, 0.6 * r], [0.45 * r, 0.52 * r], paint.bare); // prettier-ignore
  },
  // A short whip.
  (y, p, r) => {
    slab(y, p, [-0.25 * r, 0.25 * r], [-0.25 * r, 0.25 * r], [0, 0.3 * r], paint.steel);
    rod(y.pen, p(0, 0, 0.3 * r), p(0.4 * r, 0, 3 * r), 0.06 * r, paint.bare, { n: 4 });
  },
  // A hatch with its handle.
  (y, p, r, tint) => {
    slab(y, p, [-0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0, 0.22 * r], tint);
    slab(y, p, [0.3 * r, 0.42 * r], [-0.35 * r, 0.35 * r], [0.22 * r, 0.42 * r], paint.warning);
  },
];
/** Scatter small parts over some sides of a box, between two stations. */
export function scatter(
  y: Yard,
  form: Box,
  o: { seed: string; count: number; span: Span; size: Span; on: readonly number[]; tints: readonly number[]; lift?: number; clear?: (s: number, side: number, v: number) => boolean }, // prettier-ignore
) {
  const roll = random(o.seed);
  for (let i = 0; i < o.count; i++) {
    const s = o.span[0] + (o.span[1] - o.span[0]) * roll(),
      side = pick(roll, o.on),
      v = 0.1 + 0.8 * roll(),
      r = o.size[0] + (o.size[1] - o.size[0]) * roll() ** 2,
      part = pick(roll, junk),
      tint = pick(roll, o.tints);
    if (o.clear && !o.clear(s, side, v)) continue;
    part(y, raised(form.on(s, side, v), o.lift ?? 0), r, tint);
  }
}

/** Slanted warning paint over a spot, so long and so high. */
export function warned(y: Yard, p: Spot, long: number, high: number, lift: number, tint = paint.warning) {
  const n = Math.max(2, Math.round(long / high)),
    w = long / n;
  slab(y, p, [-long / 2, long / 2], [-high / 2, high / 2], [0, lift], paint.oil);
  for (let i = 0; i < n; i++) {
    const a = -long / 2 + i * w,
      at = (e: number, b: number) => p(a + e * w, (b * high) / 2, lift * 1.04 + high * 0.01);
    y.m.quad(at(0.05, -1), at(0.5, -1), at(0.95, 1), at(0.5, 1), tint);
  }
}

/** A pipe along one side of a box. It jogs twice, and brackets hold it. */
export function plumbing(
  y: Yard,
  form: Box,
  o: { seed: string; count: number; span: Span; on: readonly number[]; r: number; lift?: number; tints?: readonly number[] }, // prettier-ignore
) {
  const roll = random(o.seed),
    { lift = 0, tints = [paint.bare, paint.ember, paint.ash] } = o;
  for (let i = 0; i < o.count; i++) {
    const side = pick(roll, o.on),
      tint = pick(roll, tints),
      r = o.r * (0.7 + 0.6 * roll()),
      long = (o.span[1] - o.span[0]) * (0.35 + 0.45 * roll()),
      from = o.span[0] + (o.span[1] - o.span[0] - long) * roll(),
      [v0, v1] = [0.15 + 0.7 * roll(), 0.15 + 0.7 * roll()],
      bend = from + long * (0.3 + 0.4 * roll());
    // It follows every knuckle of the hull on its way.
    const stops = [from, ...form.rows.map((row) => row[0]).filter((s) => s > from && s < from + long), from + long];
    const marks = [...stops.map((s): Span => [s, s < bend ? v0 : v1]), [bend, v0], [bend, v1]].sort((a, b) => a[0] - b[0]); // prettier-ignore
    const high = lift + r * 1.3;
    const way = marks.map(([s, v]) => form.on(s, side, v)(0, 0, high));
    bent(y, [form.on(from, side, v0)(0, 0, 0), ...way, form.on(from + long, side, v1)(0, 0, 0)], r, tint);
    for (const s of spread(4, from + long * 0.08, from + long * 0.92))
      slab(y, form.on(s, side, s < bend ? v0 : v1), [-r * 0.5, r * 0.5], [-r * 1.7, r * 1.7], [0, high + r * 1.15], paint.steel); // prettier-ignore
  }
}

/** A tank along the keel, with round ends and two straps. It came from some other ship. */
export function tank(y: Yard, [s0, s1]: Span, [v, z]: [y: number, z: number], r: number, tint: number, n = 14) {
  const long = s1 - s0,
    at = (t: number) => s0 + long * t,
    e = Math.min(0.3, r / long);
  round(y, [v, z], [[s0, r * 0.2], [at(e * 0.3), r * 0.68], [at(e), r], [at(1 - e), r], [at(1 - e * 0.3), r * 0.68], [s1, r * 0.2]], tint, { n, cap: paint.steel }); // prettier-ignore
  for (const t of [0.32, 0.68]) round(y, [v, z], [[at(t) - r * 0.09, r * 1.06], [at(t) + r * 0.09, r * 1.06]], paint.steel, { n, cap: paint.steel }); // prettier-ignore
}

/** A low step for a gun: a ring on the skin, so the gun looks over the plates. */
export function seat(y: Yard, p: Spot, r: number, high: number, tint = paint.steel) {
  rod(y.pen, p(0, 0, -high), p(0, 0, high * 0.35), r * 1.14, paint.weld, { n: 12 });
  rod(y.pen, p(0, 0, 0), p(0, 0, high), r, tint, { n: 12 });
}
/** A cage round a gun: a low rail before it and tall bars behind it, so that it can still swing. */
export function cage(y: Yard, p: Spot, r: number, high: number, ahead = 1, tint = paint.bare) {
  const at = (turn: number, c: number, k = 1) => p(-ahead * r * k * Math.cos(turn), r * k * Math.sin(turn), c);
  const bar = r * 0.045;
  const low = spread(9, -1.95, 1.95).map((a) => at(a, high * 0.24));
  bent(y, low, bar, tint, 4);
  for (const a of [-1.2, 0, 1.2]) rod(y.pen, at(a, 0), at(a, high * 0.24), bar, tint, { n: 4 });
  const back = spread(5, Math.PI - 0.95, Math.PI + 0.95);
  for (const a of back) bent(y, [at(a, 0), at(a, high * 0.75), at(a, high, 0.55)], bar, tint, 4);
  for (const [c, k] of [[0.42, 1], [0.75, 1], [1, 0.55]]) bent(y, back.map((a) => at(a, high * c, k)), bar, tint, 4); // prettier-ignore
}
/** A thin mast from its foot to its tip, with bars across it and a lamp on top. */
export function mast(
  y: Yard,
  foot: Vec3,
  tip: Vec3,
  r: number,
  o: { bars?: number; lamp?: number; seed?: string } = {},
) {
  // prettier-ignore
  const { bars = 3, seed = 'mast' } = o,
    roll = random(seed),
    at = (t: number) => mix(foot, tip, t),
    long = gap(foot, tip),
    way = unit(foot, tip),
    out = cross(way, Math.abs(way[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]);
  rod(y.pen, at(0), at(0.5), r, paint.steel, { n: 6 });
  rod(y.pen, at(0.48), at(1), r * 0.5, paint.bare, { n: 5 });
  for (const t of spread(bars, 0.5, 0.88)) {
    const half = long * (0.06 + 0.12 * roll()),
      lean = long * 0.05 * (roll() - 0.5),
      end = (e: number) => at(t).map((v, i) => v + out[i] * half * e + way[i] * lean * e) as Vec3;
    rod(y.pen, end(-1), end(0.4 + 0.6 * roll()), r * 0.3, paint.bare, { n: 4 });
  }
  if (o.lamp !== undefined) ball(y.pen, ...tip, r * 1.3, o.lamp, 1.6, 8);
}
/** A lamp that hangs on a cable between two spots. */
export function festoon(
  y: Yard,
  from: Vec3,
  to: Vec3,
  r: number,
  count: number,
  o: { sag?: number; tint?: number } = {},
) {
  // prettier-ignore
  const { sag = 0.12, tint = paint.lamp } = o,
    low = gap(from, to) * sag;
  const at = (t: number): Vec3 => {
    const [x, v, z] = mix(from, to, t);
    return [x, v, z - low * 4 * t * (1 - t)];
  };
  const points = spread(count + 2, 0, 1).map(at);
  points.slice(1).forEach((p, i) => rod(y.pen, points[i], p, r * 0.22, paint.oil, { n: 4 }));
  for (const p of points.slice(1, -1)) ball(y.pen, p[0], p[1], p[2] - r * 0.8, r, tint, 1.7, 6);
}
/** A round lamp in a rim, straight on the hull. */
export function eye(y: Yard, p: Spot, r: number, tint: number, glow = 1.8) {
  rod(y.pen, p(0, 0, -r), p(0, 0, r * 0.6), r * 1.3, paint.steel, { n: 8 });
  rod(y.pen, p(0, 0, 0), p(0, 0, r * 0.8), r * 0.85, tint, { n: 8, glow });
}
/** Small lit windows on one side of a box. Most of them are dark. */
export function panes(
  y: Yard,
  form: Box,
  side: number,
  span: Span,
  rows: number[],
  o: { seed: string; pitch: number; size: Span; lit?: number; lift?: number; tint?: number },
) {
  // prettier-ignore
  const roll = random(o.seed),
    { lit = 0.35, lift = 0, tint = paint.window } = o,
    n = Math.floor((span[1] - span[0]) / o.pitch);
  for (const v of rows)
    for (let i = 0; i < n; i++) {
      if (roll() > lit) continue;
      const p = form.on(span[0] + (i + 0.5) * o.pitch, side, v),
        [w, h] = [o.size[0] / 2, o.size[1] / 2];
      slab(y, p, [-w, w], [-h, h], [0, lift], tint, 0.7 + 0.7 * roll());
    }
}

/** A round engine with a burnt end. Every one of them came from another ship. */
export function burner(
  y: Yard,
  [s0, s1]: Span,
  [v, z]: [y: number, z: number],
  r: number,
  o: { fire: number; cowl: number; core?: number; n?: number },
) {
  const { n = 20, core = paint.core } = o,
    bare = s1 - Math.min(r * 1.5, (s1 - s0) * 0.5);
  round(
    y,
    [v, z],
    [[s0, r * 0.7], [s0 + (bare - s0) * 0.25, r * 1.04], [bare - r * 0.25, r * 1.04], [bare, r * 0.94]], // prettier-ignore
    [o.cowl, o.cowl, paint.soot],
    { n, cap: paint.steel },
  );
  for (const s of [s0 + (bare - s0) * 0.32, bare - r * 0.3]) round(y, [v, z], [[s - r * 0.06, r * 1.1], [s + r * 0.06, r * 1.1]], paint.steel, { n, cap: paint.steel }); // prettier-ignore
  bell(y, s1, v, z, r, s1 - bare + r * 0.1, { drive: o.fire, core, shell: paint.steel, lip: paint.bare, burnt: paint.soot, n }); // prettier-ignore
}

// ── Words ───────────────────────────────────────────────────────────────

// The strokes of a letter, in a box as wide as 0.6 of its height.
const letters: Record<string, number[][][]> = {
  A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.38], [0.5, 0.36]]], // prettier-ignore
  B: [[[0, 0], [0, 1], [0.42, 0.95], [0.46, 0.62], [0.05, 0.52], [0.58, 0.42], [0.52, 0.04], [0, 0]]], // prettier-ignore
  F: [[[0, 0], [0.02, 1], [0.6, 0.96]], [[0, 0.52], [0.44, 0.54]]], // prettier-ignore
  G: [[[0.58, 0.84], [0.3, 1], [0, 0.6], [0.08, 0.1], [0.4, 0], [0.6, 0.42], [0.3, 0.4]]], // prettier-ignore
  L: [[[0.02, 1], [0, 0], [0.56, 0.04]]], // prettier-ignore
  M: [[[0, 0], [0.06, 1], [0.3, 0.4], [0.56, 1], [0.6, 0]]], // prettier-ignore
  N: [[[0, 0], [0.03, 1], [0.55, 0.02], [0.6, 1]]], // prettier-ignore
  O: [[[0.3, 1], [0, 0.72], [0.02, 0.2], [0.32, 0], [0.6, 0.28], [0.56, 0.8], [0.28, 1]]], // prettier-ignore
  P: [[[0, 0], [0.02, 1], [0.5, 0.94], [0.54, 0.56], [0.02, 0.46]]], // prettier-ignore
  R: [[[0, 0], [0.02, 1], [0.5, 0.92], [0.5, 0.58], [0.04, 0.48], [0.58, 0]]], // prettier-ignore
  S: [[[0.58, 0.86], [0.26, 1], [0.02, 0.74], [0.54, 0.36], [0.4, 0.02], [0, 0.12]]], // prettier-ignore
  U: [[[0, 1], [0.04, 0.14], [0.3, 0], [0.56, 0.16], [0.6, 1]]], // prettier-ignore
  W: [[[0, 1], [0.14, 0], [0.3, 0.6], [0.46, 0], [0.62, 1]]], // prettier-ignore
  Z: [[[0.02, 0.96], [0.6, 1], [0, 0], [0.62, 0.05]]], // prettier-ignore
};
/** A word painted by hand on a spot, with its middle there. It means nothing, and
 * it runs. `way` is 1 on the starboard side, where the bow lies to the right of
 * the reader, and -1 on the port side. */
export function scrawl(
  y: Yard,
  word: string,
  p: Spot,
  high: number,
  o: { tint?: number; way?: number; lift?: number } = {},
) {
  // prettier-ignore
  const { tint = paint.chalk, way = 1, lift = 0 } = o,
    roll = random(word),
    pitch = high * 0.82,
    brush = high * 0.075;
  const at = (a: number, b: number) => p(-way * a, b, lift);
  [...word].forEach((letter, i) => {
    const left = (i - word.length / 2) * pitch,
      foot = -high / 2 + high * 0.14 * (roll() - 0.5),
      size = high * (0.86 + 0.28 * roll());
    for (const line of letters[letter] ?? []) {
      const points = line.map(([a, b]) => [left + (a + 0.05 * (roll() - 0.5)) * size, foot + b * size]);
      points.slice(1).forEach(([a1, b1], k) => {
        const [a0, b0] = points[k],
          long = Math.hypot(a1 - a0, b1 - b0) || 1,
          [e, n] = [((a1 - a0) / long) * brush, ((b1 - b0) / long) * brush];
        // Each stroke goes on a little, so the corners are full.
        const [s, t] = [e * 0.7, n * 0.7];
        y.m.quad(at(a0 - s - n, b0 - t + e), at(a1 + s - n, b1 + t + e), at(a1 + s + n, b1 + t - e), at(a0 - s + n, b0 - t - e), tint); // prettier-ignore
      });
    }
    // The paint ran here.
    if (roll() < 0.6) {
      const a = left + 0.5 * roll() * size,
        w = brush * 0.35;
      y.m.quad(at(a - w, foot), at(a + w, foot), at(a + w * 0.6, foot - high * (0.15 + 0.3 * roll())), at(a - w * 0.6, foot - high * 0.15), tint); // prettier-ignore
    }
  });
}
