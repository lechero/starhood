import type { Vec3 } from '../../lib/astro/kepler';
import { partById } from '../../lib/fitting/components';
import { layout, type Hardpoint, type MountRow } from '../../lib/fitting/hardpoints';
import { random } from '../../lib/world/random';
import type { HullBuilder } from '../aurora/mesh';
import { ease, sides } from '../hull-kit';

// What the ships of the Drazzan are grown from. They farm, and they grow their
// ships as well, so everything here is one skin that bends: a husk with fine
// rings, horns, buds and round lids. There is no plate, no window, no straight
// edge, and nothing that looks bolted on. A light only leaks out of a gap.
//
// Stations count from the bow. `k` is hull units to one unit of the figures:
// U for a big ship in thousandths, 400 / length for a small craft in metres.
export const bronze = 0x5a4630,
  bark = 0x2d261d,
  olive = 0x59603a,
  horn = 0x17181a,
  leaf = 0x7dff9a,
  cold = 0x86b8ff;
/** The inside of any opening. */
export const hollow = 0x0d0c09;
/** What a paint is lit with where the skin shines. */
const sheen = 0xc8b48c;

/** One paint on the way to another. */
export function blend(a: number, b: number, t: number) {
  const part = (shift: number) => {
    const from = (a >> shift) & 255,
      to = (b >> shift) & 255;
    return Math.round(from + (to - from) * t) << shift;
  };
  return part(16) | part(8) | part(0);
}
const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const less = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// ── The husk ────────────────────────────────────────────────────────────

/** An opening along the widest line: its two ends, half its height and its depth. */
export type Slit = { from: number; to: number; high: number; deep: number };
export type Husk = {
  k: number;
  /** Station, half beam, crown, keel and the height of the widest line. */
  cuts: number[][];
  /** For a bow in two points: station, inner edge, and how round the inner side is, from 0 to 1. */
  split?: number[][];
  /** Soft ridges from bow to stern: turn, height and half width in turns. */
  ridges?: [turn: number, high: number, wide: number][];
  /** How far the rings lag behind on the flanks. */
  lag?: number;
  /** How far apart the rings are, how deep, and how many make one swelling. */
  rings: { pitch: number; deep: number; swell?: number; every?: number };
  slits?: Slit[];
  /** The way into the stern: how far forward of the end, and the scale of the ring there. */
  stern?: [ahead: number, scale: number][];
};
export type Spot = { o: Vec3; f: Vec3; l: Vec3; u: Vec3 };

/** How far two turns lie from each other round the ring. */
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 2 - Math.abs(a - b));
/** The smooth skin without its rings, on the port side. The turn runs from 0
 * on the crown over 0.5 on the flank to 1 on the keel, and on to 2 round the
 * inner side of a split bow. `out` lifts the point off the skin. */
function skin(h: Husk, s: number, turn: number, out = 0): Vec3 {
  const [first, last] = [h.cuts[0][0], h.cuts.at(-1)![0]];
  const [, half, crown, keel, waist] = ease(h.cuts, s),
    [, inner, round] = h.split ? ease(h.split, s) : [0, 0, 0];
  const a = turn * Math.PI,
    [c, d] = [Math.cos(a), Math.sin(a)],
    middle = inner + (round * (half - inner)) / 2,
    up = c > 0 ? crown - waist : waist - keel;
  const t = clamp((s - first) / (last - first)),
    // Everything that stands on the skin fades out at both ends.
    calm = smooth(t * 5) * smooth((1 - t) * 8);
  let lift = out;
  for (const [at, high, wide] of h.ridges ?? []) lift += high * calm * Math.exp(-((apart(turn, at) / wide) ** 2));
  // Where the bow is still whole, its inner side is a wall inside her.
  if (d < 0) lift *= clamp(round * 3);
  const y = middle + d * (d > 0 ? half - middle : middle - inner),
    z = waist + c * up;
  // The normal of the ellipse, near enough for a lift.
  const ny = d * Math.max(up, 1e-6),
    nz = c * Math.max(d > 0 ? half - middle : middle - inner, 1e-6),
    n = Math.hypot(ny, nz) || 1;
  const slow = (h.lag ?? 0) * calm * d * d * (d > 0 ? 1 : round);
  return [200 - (s + slow) * h.k, (y + (ny / n) * lift) * h.k, (z + (nz / n) * lift) * h.k];
}
/** A place on the skin, with the way ahead, the way round and the way out of it. */
export function spot(h: Husk, s: number, turn: number, out = 0, side = 1): Spot {
  const step = (h.cuts.at(-1)![0] - h.cuts[0][0]) / 500;
  const flip = ([x, y, z]: Vec3): Vec3 => [x, side * y, z];
  const f = unit(less(skin(h, s - step, turn), skin(h, s + step, turn))),
    // On the middle line the way round is straight across.
    round: Vec3 = turn % 1 ? unit(less(skin(h, s, turn + 0.01), skin(h, s, turn - 0.01))) : [0, turn ? -1 : 1, 0],
    u = unit(cross(f, round));
  return { o: flip(skin(h, s, turn, out)), f: flip(f), l: flip(cross(u, f)), u: flip(u) };
}

export type Hide = {
  paint: number;
  /** The tone of the underside and of the gaps. */
  dark?: number;
  /** How dark the line between two rings is, from 0 to 1. */
  line?: number;
  /** What the paint has turned into at the stern. */
  tail?: number;
  /** One gap in so many has a light in it. 0 for none. */
  leaks?: number;
  light?: number;
  seed: string;
  /** Points from crown to keel. */
  n?: number;
  /** The nests that will stand on her. */
  seats?: Seat[];
};
// One ring of the shell: how far along it is, and how high it stands. It
// rises aft and tucks under, as the rings of a shrimp do.
const wave = [
  [0, -1],
  [0.13, -0.2],
  [0.55, 0.45],
  [0.9, 0.4],
];
const ringsOf = ({ cuts, rings: { pitch } }: Husk) => {
  const [first, last] = [cuts[0][0], cuts.at(-1)![0]],
    count = Math.round((last - first) / pitch);
  return { first, count, step: (last - first) / count };
};
const rise = ({ rings: { deep, swell = 0, every = 5 } }: Husk, ring: number, t: number, high: number) =>
  high * deep + swell * Math.sin((Math.PI * ((ring % every) + t)) / every);
/** The middle of a ring and how high its back stands there, for anything that sits on the skin. */
export function back(h: Husk, s: number) {
  const { first, count, step } = ringsOf(h),
    ring = Math.max(0, Math.min(count - 1, Math.floor((s - first) / step)));
  return { s: first + (ring + 0.55) * step, out: rise(h, ring, 0.55, 0.45) };
}
/** The points of the port half of a ring from the crown to the keel. Where a
 * slit runs they close in on its lips: `e` is 1 on the edge of the opening,
 * and `into` how far the skin falls back there. */
type Point = { turn: number; into: number; calm: number; e: number };
const lips = [1.6, 1.12, 0.98, 0.9, 0.5, -0.5, -0.9, -0.98, -1.12, -1.6];
function around(h: Husk, s: number, n: number): Point[] {
  const points: Point[] = [];
  // The step next to the middle line is tiny, so the skin is level where the two sides meet.
  const run = (from: number, to: number, m: number) => {
    const turns = Array.from({ length: m + 1 }, (_, i) => from + ((to - from) * i) / m);
    if (from === 0) turns.splice(1, 0, 0.004);
    if (to === 1) turns.splice(-1, 0, 0.996);
    points.push(...turns.map((turn) => ({ turn, into: 0, calm: 1, e: 9 })));
  };
  if (!h.slits) {
    run(0, 1, n);
    return points;
  }
  const slit = h.slits.find((v) => s > v.from && s < v.to),
    [, , crown, keel, waist] = ease(h.cuts, s),
    [over, below] = [crown - waist, waist - keel];
  const t = slit ? (2 * s - slit.from - slit.to) / (slit.to - slit.from) : 1,
    open = Math.sqrt(1 - t * t),
    high = Math.min(h.slits[0].high * Math.max(0.12, open), 0.17 * Math.min(over, below));
  const turn = (e: number) => 0.5 - Math.asin((e * high) / Math.max(1e-6, e > 0 ? over : below)) / Math.PI,
    [first, last] = [turn(lips[0]), turn(lips.at(-1)!)],
    m = Math.round(n * 0.4);
  run(0, 0.36, m);
  for (const v of [0.35, 0.7]) points.push({ turn: 0.36 + (first - 0.36) * v, into: 0, calm: 1, e: 9 });
  for (const e of lips) {
    const v = Math.abs(e);
    points.push({
      turn: turn(e),
      into: slit && v < 1 ? slit.deep * smooth(open * 1.6) * (v > 0.95 ? 0.4 : 1) : 0,
      calm: slit ? clamp((v - 1) * 0.6) : 1,
      e: slit ? e : 9,
    });
  }
  for (const v of [0.3, 0.65]) points.push({ turn: last + (0.64 - last) * v, into: 0, calm: 1, e: 9 });
  run(0.64, 1, m);
  return points;
}

/** Lay the whole husk, both sides, as one closed skin. */
export function lay(b: HullBuilder, h: Husk, o: Hide) {
  const { paint, tail = paint, dark = bark, line = 1, light = leaf, leaks = 0, n = 26, seats = [] } = o;
  const last = h.cuts.at(-1)![0],
    { first, count, step } = ringsOf(h),
    { every = 5 } = h.rings;
  const marks: { s: number; high: number; ring: number; gap: boolean }[] = [];
  for (let i = 0; i < count; i++)
    for (const [t, high] of wave)
      marks.push({ s: first + (i + t) * step, high: rise(h, i, t, high), ring: i, gap: !t });
  marks.push({ s: last, high: 0, ring: count, gap: false });
  // Ahead of this ring the bow is split, or has a furrow, and each side needs an inner skin.
  // One that is split to the very end is a pair of twins.
  const part = h.split ? marks.findIndex((m) => m.gap && ease(h.split!, m.s)[2] < 1e-6) : 0,
    whole = part < 0 ? marks.length - 1 : part;
  const m = Math.max(8, Math.round(n * 0.4)),
    inner = [0, 0.004, ...Array.from({ length: m - 1 }, (_, i) => (i + 1) / m), 0.996, 1].map((v): Point => ({
      turn: 1 + v,
      into: 0,
      calm: 1,
      e: 9,
    }));
  const table = marks.map((m, j) => [...around(h, m.s, n), ...(j <= whole && whole ? inner : [])]);

  const roll = random(o.seed),
    worn = Array.from({ length: count + 1 }, () => roll() < 0.3);
  const tone = (j: number, i: number) => {
    const m = marks[j],
      { turn, e } = table[j][i],
      next = table[j][i + 1]?.e ?? 9;
    if (Math.abs(e) < 1 && Math.abs(next) < 1) return hollow;
    const own = blend(paint, tail, Math.round(smooth((m.s - first) / (last - first)) * 12) / 12);
    if (m.gap) return blend(own, dark, (m.ring % every ? 0.5 : 0.95) * line);
    // The belly is dark, and the backs of the ridges have a soft shine.
    const low = turn > 1 ? (turn > 1.5 ? 0.4 : 1) : smooth((turn - 0.42) * 4),
      shine = Math.max(0, ...(h.ridges ?? []).map(([at, , wide]) => Math.exp(-((apart(turn, at) / wide / 1.4) ** 2))));
    const base = blend(blend(own, sheen, Math.round(shine * 5) / 20), dark, (Math.round(low * 6) / 6) * 0.45);
    return worn[m.ring] ? blend(base, dark, 0.2) : base;
  };
  for (const side of sides) {
    const rings = marks.map((m, j) => {
      const [, half, crown, keel] = ease(h.cuts, m.s),
        // Small ends stay smooth.
        most = 0.16 * Math.min(half, (crown - keel) / 2),
        level = m.ring < count ? rise(h, m.ring, 0.55, 0.45) : 0;
      return table[j].map(({ turn, into, calm }): Vec3 => {
        let high = m.high;
        if (seats.length) {
          // The rings lie down round a nest, so its lip meets a level skin.
          const [x, y, z] = skin(h, m.s, turn);
          for (const { at, ahead, wide } of seats) {
            const far = Math.hypot(x - at.o[0], side * y - at.o[1], z - at.o[2]);
            high = level + (high - level) * smooth((far / Math.max(ahead, wide) - 1.2) / 0.6);
          }
        }
        const p = skin(h, m.s, turn, Math.max(-most, Math.min(most, high)) * calm);
        // The two sides overlap by a hair on the middle line, so no light comes through.
        const y = Math.abs(p[1]) < 1e-6 ? -0.004 : p[1] - into * h.k;
        return [p[0], side * y, p[2]];
      });
    });
    if (whole) b.shell(rings.slice(0, whole + 1), tone);
    const aft = rings.slice(whole).map((ring) => ring.slice(0, table.at(-1)!.length));
    if (aft.length > 1) b.shell(aft, (j, i) => tone(j + whole, i), { open: true });
    // The stern turns in on itself and ends in a dark wall.
    if (h.stern) {
      const rim = rings.at(-1)!,
        [, half, , , waist] = ease(h.cuts, last),
        [, within, round] = h.split ? ease(h.split, last) : [0, 0, 0],
        [my, mz] = [side * (within + (round * (half - within)) / 2) * h.k, waist * h.k];
      const rows = h.stern.map(([ahead, scale]) =>
        rim.map(([x, y, z]): Vec3 => [x + ahead * h.k, my + (y - my) * scale, mz + (z - mz) * scale]),
      );
      b.shell([rim, ...rows], (j) => (j < 2 ? blend(tail, dark, 0.45) : hollow), { open: part >= 0 });
    }
  }
  // A little light leaks out of some of the gaps, on both sides alike.
  if (!leaks) return;
  for (let i = 3; i < count - 1; i++) {
    if (roll() > 1 / leaks) continue;
    const turn = 0.2 + 0.45 * roll(),
      many = 1 + Math.floor(roll() * 3),
      size = step * h.k * 0.08;
    if (
      h.slits?.some((v) => Math.abs(turn - 0.5) < 0.1 && first + i * step > v.from - 9 && first + i * step < v.to + 9)
    )
      continue;
    for (const side of sides)
      for (let q = 0; q < many; q++) {
        const at = spot(h, first + (i + 0.05) * step, turn + (q * step * 0.5) / (ease(h.cuts, first + i * step)[1] * 3), rise(h, i, 0, -0.7), side); // prettier-ignore
        egg(b, at.o, [size, size * 1.5, size * 1.5], light, 1.3, 6);
      }
  }
}

// ── Horns and buds ──────────────────────────────────────────────────────

/** One knot of a horn: how far along it is, a place, the width of the blade and its thickness. */
export type Knot = [t: number, x: number, y: number, z: number, wide: number, thick: number];
/** A curved blade grown along a line, flat across `up`: wings, claws and fins.
 * It ends in a point. The veins are turns of its upper side, 0 on the trailing edge and 1 on the leading. */
export function claw(
  b: HullBuilder,
  k: number,
  knots: Knot[],
  up: Vec3,
  o: { paint: number; dark?: number; rings: number; n?: number; veins?: number[] },
) {
  const { paint, dark = bark, rings, n = 14, veins = [] } = o,
    [start, end] = [knots[0][0], knots.at(-1)![0]];
  const line = (t: number): Vec3 => {
    const [, s, y, z] = ease(knots, Math.min(end, t));
    return [200 - s * k, y * k, z * k];
  };
  // A vein is a narrow strip of its own, a little proud of the skin.
  const angles = [
    ...Array.from({ length: n }, (_, i) => ({ a: (i * TAU) / n, vein: false })),
    ...veins.flatMap((v) => [
      { a: (v - 0.012) * Math.PI, vein: true },
      { a: (v + 0.012) * Math.PI, vein: false },
    ]),
  ].sort((p, q) => p.a - q.a);
  const rows = Array.from({ length: rings }, (_, i) =>
    [
      [0, -1],
      [0.16, 0],
      [0.7, 0.8],
    ].map(([t, high]) => ({ t: start + ((end - start) * (i + t)) / rings, high, gap: !t })),
  ).flat();
  const made = [...rows, { t: end, high: 0, gap: false }].map(({ t, high }) => {
    const [, , , , wide, thick] = ease(knots, t),
      m = line(t),
      way = unit(less(line(t + 0.004), line(Math.min(t, end - 0.004) - 0.004))),
      c = unit(cross(up, way)),
      u = unit(cross(way, c)),
      swell = 1 + 0.05 * high;
    return angles.map(({ a }): Vec3 => {
      const across = (Math.cos(a) * wide * k * (0.7 + 0.3 * swell)) / 2,
        lift = (Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 1.4 * thick * k * swell) / 2;
      return m.map((v, q) => v + c[q] * across + u[q] * lift) as Vec3;
    });
  });
  b.shell(made, (j, i) => {
    const { a, vein } = angles[i],
      base = a >= Math.PI ? blend(paint, dark, 0.45) : paint;
    return rows[j].gap ? blend(base, dark, 0.55) : vein ? blend(paint, sheen, 0.4) : base;
  });
}

/** A closed bud in place of a door: petals that overlap in a slow twist, from
 * the tip aft. The figures are station, half beam, half height and middle. */
export function bud(
  b: HullBuilder,
  k: number,
  cuts: number[][],
  { petals, twist, deep, paint, dark = bark, light }: { petals: number; twist: number; deep: number; paint: number; dark?: number; light?: number }, // prettier-ignore
) {
  const from = cuts[0][0],
    to = cuts.at(-1)![0],
    rows = 26,
    each = [0, 0, 0.3, 0.62, 0.92];
  const rings = Array.from({ length: rows + 1 }, (_, j) => {
    const t = (j / rows) ** 1.4,
      [s, half, high, middle] = ease(cuts, from + (to - from) * t);
    return Array.from({ length: petals * each.length }, (_, i): Vec3 => {
      // The gap between two petals is widest in the middle.
      const u = i % each.length === 1 ? 0.008 + 0.034 * Math.sin(Math.PI * t) : each[i % each.length],
        a = ((Math.floor(i / each.length) + u + twist * (1 - t) ** 2) * TAU) / petals,
        // Each petal lies over the edge of the next one.
        lift = 1 + deep * (u === 0 ? -1 : 0.2 + 0.8 * u) * smooth(t * 5) * (1 - 0.6 * smooth(t * 3 - 2));
      return [200 - s * k, half * lift * Math.sin(a) * k, (middle + high * lift * Math.cos(a)) * k];
    });
  });
  const gap = (i: number) => i % each.length === 0 || i % each.length === each.length - 1;
  const lit = (j: number, i: number) => light !== undefined && i % each.length === 0 && j > 5 && j < rows - 5;
  b.shell(
    rings,
    (j, i) => (lit(j, i) ? light! : gap(i) ? blend(paint, dark, 0.85) : i % each.length === 3 ? blend(paint, sheen, 0.12) : paint), // prettier-ignore
    { glow: (j, i) => (lit(j, i) ? 0.8 : 0) },
  );
}

// ── Round things ────────────────────────────────────────────────────────

/** A smooth egg, for pods and swellings. The figures are half its length, beam and height, in hull units. */
export function egg(b: HullBuilder, at: Vec3, [l, w, h]: Vec3, paint: number, glow = 0, n = 14) {
  const rows = Math.ceil(n * 0.6);
  b.shell(
    Array.from({ length: rows + 1 }, (_, j) => {
      const a = (j / rows) * Math.PI;
      return Array.from({ length: n }, (_, i): Vec3 => {
        const t = (i * TAU) / n;
        return [at[0] + l * Math.cos(a), at[1] + w * Math.sin(a) * Math.cos(t), at[2] + h * Math.sin(a) * Math.sin(t)];
      });
    }),
    paint,
    { glow },
  );
}

type Nest = { paint: number; floor?: number; glow?: number; n?: number; high?: number; sink?: number };
/** A soft round lip on the skin with a level floor inside. Lengths are hull
 * units: half the clear floor ahead and across. The skirt runs out under the
 * skin, so no edge shows where it begins. */
export function nest(b: HullBuilder, { o, f, l, u }: Spot, [ahead, wide]: [number, number], v: Nest) {
  const { paint, floor = hollow, glow = 0, n = 20 } = v,
    size = Math.min(ahead, wide),
    high = v.high ?? size * 0.12,
    sink = v.sink ?? size * 0.4;
  const ring = (more: number, z: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * TAU) / n,
        x = (ahead + more * size) * Math.cos(a),
        y = (wide + more * size) * Math.sin(a);
      return o.map((p, q) => p + f[q] * x + l[q] * y + u[q] * z) as Vec3;
    });
  const under = blend(paint, bark, 0.6);
  const small = n < 14;
  const rows = small
    ? [ring(0.45, -sink), ring(0.2, high * 0.8), ring(0.09, high), ring(0, 0.02)]
    : [ring(0.5, -sink), ring(0.3, high * 0.3), ring(0.18, high * 0.85), ring(0.09, high), ring(0.02, high * 0.8), ring(0, 0.02)]; // prettier-ignore
  b.shell(rows, (j) => (j > rows.length - 4 + (small ? 1 : 0) ? under : j === rows.length - 4 ? blend(paint, sheen, 0.16) : paint)); // prettier-ignore

  b.shell([ring(0, 0.02), Array.from({ length: n }, () => o.map((p, q) => p + u[q] * 0.02) as Vec3)], floor, { glow });
}
/** The lid of a nest, pushed open to the back of it: half a shell with a soft edge. */
export function lid(b: HullBuilder, { o, f, l, u }: Spot, r: number, high: number, paint: number, n = 12) {
  const rows = Math.max(3, Math.round(n / 2)),
    cut = 0.6;
  const dome = (grow: number) =>
    Array.from({ length: rows + 1 }, (_, j) => {
      // From the rim up to the edge of the opening, a level cut across the dome.
      const e = (j / rows) * Math.acos(cut) * 0.999,
        reach = Math.acos(clamp(cut / Math.cos(e)));
      return Array.from({ length: n + 1 }, (_, i): Vec3 => {
        const a = Math.PI + reach * ((2 * i) / n - 1),
          x = r * grow * Math.cos(e) * Math.cos(a),
          y = r * grow * Math.cos(e) * Math.sin(a),
          z = high * grow * Math.sin(e) - (j ? 0 : 0.12 * high);
        return o.map((p, q) => p + f[q] * x + l[q] * y + u[q] * z) as Vec3;
      });
    });
  const [outer, inner] = [dome(1.1), dome(0.97)];
  b.shell(outer, (j) => (j % 2 ? blend(paint, bark, 0.18) : paint), { open: true });
  b.shell(inner, blend(paint, bark, 0.5), { open: true });
  // The edge of the opening, all the way round it.
  const arch = (d: Vec3[][]) => [...d.map((row) => row[0]), ...d.map((row) => row.at(-1)!).reverse()];
  b.shell([arch(outer), arch(inner)], blend(paint, sheen, 0.16), { open: true });
}

/** A round engine that looks aft from the bottom of a hollow, in hull units. */
export function ember(
  b: HullBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  deep: number,
  light: number,
  paint: number,
  n = 26,
) {
  // prettier-ignore
  const core = blend(light, 0xffffff, 0.7);
  const turn = (profile: number[][], tint: number, glow = 0) => b.lathe(x, y, z, profile, tint, glow, 'x', n);
  // A soft lip, folds that narrow into the throat, and the light at the end.
  turn([[r * 1.02, deep * 1.05], [r * 1.16, deep * 0.6], [r * 1.14, deep * 0.2], [r * 1.05, 0.02 * deep], [r * 0.97, 0], [r * 0.92, deep * 0.1]], paint); // prettier-ignore
  turn([[r * 0.92, deep * 0.1], [r * 0.84, deep * 0.4], [r * 0.8, deep * 0.62]], blend(paint, hollow, 0.8)); // prettier-ignore
  turn([[r * 0.8, deep * 0.62], [r * 0.52, deep * 0.72]], light, 0.9); // prettier-ignore
  turn([[r * 0.52, deep * 0.72], [r * 0.26, deep * 0.78]], light, 1.7); // prettier-ignore
  turn([[r * 0.26, deep * 0.78], [0, deep * 0.8]], core, 2.4); // prettier-ignore
}

// ── Mounts ──────────────────────────────────────────────────────────────

/** Where a hardpoint stands, as a spot. */
function stand({ at, facing, up }: Hardpoint): Spot {
  const u = unit(up),
    along = facing[0] * u[0] + facing[1] * u[1] + facing[2] * u[2],
    f = unit(facing.map((v, q) => v - u[q] * along) as Vec3);
  return { o: at, f, l: cross(u, f), u };
}
// Half the clear floor each gun needs to turn under its lid, in metres.
const turning: Record<string, number> = { 'pulse-xs': 1.6, pdl: 3.3, 'laser-l': 31 };
/** A gun or a bay that needs a nest, and half the clear floor it takes, in hull units. */
export type Seat = { at: Spot; ahead: number; wide: number; gun: boolean };
export function seats(rows: MountRow[], metres: number): Seat[] {
  const { hardpoints, standard } = layout(rows),
    m = 400 / metres;
  return hardpoints.flatMap((point): Seat[] => {
    const part = partById(standard.fit[point.id] ?? ''),
      gun = point.mount === 'turret';
    if (point.builtIn || !(gun || point.mount === 'bay')) return [];
    // A bay is grown for what lies in it. A free one is as wide as its cover.
    const long = part?.length ?? 4.7,
      turn = turning[part?.id ?? ''] ?? long * 0.5;
    const [ahead, wide] = gun ? [turn, turn] : [0.7 * long, 0.46 * long];
    return [{ at: stand(point), ahead: ahead * m, wide: wide * m, gun }];
  });
}
/** Grow a nest round every seat, and a lid behind each gun. */
export function nests(b: HullBuilder, list: Seat[], paint: number) {
  for (const { at, ahead, wide, gun } of list) {
    // On the great hulls a small gun is only a few pixels.
    const small = ahead < 2;
    nest(b, at, [ahead, wide], { paint, n: small ? 10 : 22, high: gun ? ahead * 0.1 : wide * 0.1 });
    if (gun) lid(b, at, ahead * 1.05, ahead * 0.92, paint, small ? 6 : 14);
  }
}
