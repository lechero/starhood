import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { ringRadius, rod } from '../fitting/shapes';
import { ease, nozzle, pillar, sides, stops, type P2 } from '../hull-kit';
import { lid, moved, panel, thousandths, upon, upright, type Yard } from '../new-species/craft-kit';

// The yards of the Astorian Royal Navy, and of House Cayston, who sail what
// the Navy sailed a century ago. Ten fleets and many yards give no common
// shape, so the kit holds what they do share: plates that overlap from bow to
// stern, bands of windows, a bridge that stands proud, round engines with a
// bright ring, and lamps everywhere. docs/black-ship/art-direction.md has the
// reasons, sections 2 and 3.
//
// Every length is in true metres, because a deck is 3 m on a frigate and on a
// battleship. A station is metres aft of the stem, y is to port and z is up.

// ── Paint ───────────────────────────────────────────────────────────────

export const paint = {
  gray: 0x5b6673,
  shade: 0x434d59,
  blue: 0x24344a,
  // The line along the side of the newer corvettes.
  stripe: 0x2d5f9c,
  pale: 0xc9ccc8,
  brass: 0xb08d4a,
  rust: 0x7b3b2e,
  window: 0xffcf87,
  engine: 0x58b7ff,
  // The engines of the battleship.
  violet: 0x7d6bff,
  core: 0xeaf6ff,
  field: 0x7fc4ff,
  warn: 0xff4a3a,
  // The dark of a seam, a throat and an unlit window.
  recess: 0x161c24,
};
/** How a yard paints a ship, and how well it keeps her. The same mesh code
 * makes a Navy ship at wear 0 and a Cayston ship at wear 1. */
export type Coat = {
  /** 0 to 1: corners go from cut to square, plates go missing and get patched, lamps go out, and one engine is of another type. */
  wear: number;
  /** The plates, drawn by lot. The first is under them all. */
  plates: number[];
  /** The broad bands round the hull. */
  band: number;
  /** Thin lines and rings. */
  trim: number;
};
const { gray, shade, blue } = paint;
export const navy: Coat = { wear: 0, plates: [shade, gray, gray, gray, shade, blue], band: blue, trim: paint.brass };
/** Plates of three ages. Another house needs only another band. */
export const worn = (band: number): Coat => ({
  wear: 1,
  plates: [0x3b4147, gray, 0x6d6c66, 0x4d4f50, 0x4d4f50, 0x6d6c66],
  band,
  trim: 0x7d7257,
});
export const cayston = worn(paint.rust);

// ── Forms ───────────────────────────────────────────────────────────────

type Span = [from: number, to: number];
type Place = ReturnType<typeof upright>;
/** Part of a form: from and to along it, from and to round it. */
export type Area = [a0: number, a1: number, t0: number, t1: number];
/** A surface to lay plates on. `a` runs along it: metres from the stem on a
 * hull, metres from the middle on a wing. `t` counts the points of its trace:
 * from the keel up the port side to the crown on a hull, and from the leading
 * edge over the top and back underneath on a wing. On a hull it goes on over
 * the crown and down the other side, so one plate can lie across the back. */
export type Form = {
  yard: Yard;
  knots: number[][];
  faces: number;
  flat: boolean;
  /** Its trace closes on itself: a body of its own beside the keel, once on each side. */
  loop: boolean;
  /** A point so many metres off the skin. The way out is taken at `near`. */
  point(a: number, t: number, lift?: number, near?: number): Vec3;
  /** The same as a place, for a panel or a foot. */
  spot(a: number, t: number, lift?: number, side?: number): Place;
  /** Where round a hull a height lies. */
  level(a: number, z: number): number;
};
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => {
  const n: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const d = Math.hypot(...n) || 1;
  return [n[0] / d, n[1] / d, n[2] / d];
};
const flip = ([x, y, z]: Vec3, side: number): Vec3 => [x, side * y, z];
const straight = (knots: number[][], a: number) => {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < a) i++;
  const [p, q] = [knots[i - 1], knots[i]],
    u = Math.min(1, Math.max(0, (a - p[0]) / (q[0] - p[0])));
  return p.map((v, k) => v + (q[k] - v) * u);
};
function form(yard: Yard, knots: number[][], trace: (knot: number[]) => Vec3[], flat: boolean, loop = false): Form {
  const known = new Map<number, Vec3[]>();
  const line = (a: number) => {
    let row = known.get(a);
    if (!row) known.set(a, (row = trace((flat ? straight : ease)(knots, a))));
    return row;
  };
  const [first, last] = [knots[0][0], knots.at(-1)![0]],
    step = (last - first) * 1e-3,
    faces = line(first).length - 1;
  const bare = (a: number, t: number): Vec3 => {
    const turn = loop ? (t + faces) % faces : t < 0 ? -t : t > faces ? 2 * faces - t : t,
      i = Math.min(faces - 1, Math.floor(turn)),
      [p, q] = line(a).slice(i, i + 2);
    return flip(p.map((v, k) => v + (q[k] - v) * (turn - i)) as Vec3, loop || turn === t ? 1 : -1);
  };
  const out = (a: number, t: number) => {
    // A flat face has one way out, and a round one turns from point to point.
    const [t0, t1] = flat ? [Math.floor(t) + 0.02, Math.floor(t) + 0.98] : [t - 0.6, t + 0.6];
    return cross(
      minus(bare(Math.min(last, a + step), t), bare(Math.max(first, a - step), t)),
      minus(bare(a, t1), bare(a, t0)),
    );
  };
  const point: Form['point'] = (a, t, lift = 0, near = t) => {
    const p = bare(a, t);
    if (!lift) return p;
    const n = out(a, near);
    return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
  };
  return {
    yard,
    knots,
    faces,
    flat,
    loop,
    point,
    spot(a, t, lift = 0, side = 1) {
      const [x, y, z] = point(a, t, lift);
      return upright(yard, yard.metres / 2 - x, side * y, z, flip(out(a, t), side));
    },
    level(a, z) {
      const row = line(a);
      let i = 1;
      while (i < faces && row[i][2] < z) i++;
      const [p, q] = [row[i - 1][2], row[i][2]];
      return i - 1 + Math.min(1, Math.max(0, (z - p) / (q - p || 1)));
    },
  };
}
/** A hull through its knots: a station, then what half its section is drawn
 * from. The section runs from the keel line to the crown line on the port side. */
export const hull = (yard: Yard, knots: number[][], section: (knot: number[]) => P2[], flat = false) =>
  form(yard, knots, (knot) => section(knot).map(([y, z]): Vec3 => [yard.x(knot[0]), y, z]), flat);
/** A pair of bodies, each with a keel line of its own so far to port and to
 * starboard: beams, prongs and the pods of engines. The trace goes on over the
 * crown and down the inner side, so `t` runs to twice the faces of the section. */
export const twin = (
  yard: Yard,
  knots: number[][],
  section: (knot: number[]) => P2[],
  out: number | ((knot: number[]) => number),
  flat = false,
) =>
  form(
    yard,
    knots,
    (knot) => {
      const half = section(knot),
        middle = typeof out === 'number' ? out : out(knot);
      return [...half, ...half.slice(0, -1).reverse().map(([y, z]): P2 => [-y, z])].map(([y, z]): Vec3 => [yard.x(knot[0]), middle + y, z]); // prettier-ignore
    },
    flat,
    true,
  );
/** Half a section of five flat faces: keel, chine, upright side, shoulder and
 * deck. Half width of the keel, keel, half beam, foot and head of the side,
 * half width of the deck, and the deck. */
export const faceted = ([, foot, keel, half, low, high, deck, top]: number[]): P2[] => [
  [0, keel],
  [foot, keel],
  [half, low],
  [half, high],
  [deck, top],
  [0, top],
];
/** Half a rounded section: half beam, crown, keel, the height of the widest
 * line and how square it is. 2 is an ellipse. */
export const rounded =
  (faces = 12) =>
  ([, half, crown, keel, waist, square]: number[]): P2[] =>
    Array.from({ length: faces + 1 }, (_, i): P2 => {
      const a = (i / faces - 0.5) * Math.PI,
        [c, d] = [Math.cos(a), Math.sin(a)].map((v) => Math.sign(v) * Math.abs(v) ** (2 / square));
      return [i % faces ? half * c : 0, waist + d * (d > 0 ? crown - waist : waist - keel)];
    });
/** A wing of flat faces through its ribs: metres out, leading and trailing
 * station, thickness and height. Face 1 is the top and face 5 the underside.
 * A smooth one is one curve from root to tip. */
export const sail = (
  yard: Yard,
  ribs: [out: number, lead: number, trail: number, thick: number, z: number][],
  smooth = false,
) =>
  form(
    yard,
    ribs,
    ([out, lead, trail, thick, z]) => {
      const at = (chord: number, up: number): Vec3 => [yard.x(lead + (trail - lead) * chord), out, z + thick * up];
      return [
        at(0, 0),
        at(0.16, 0.45),
        at(0.7, 0.5),
        at(1, 0.06),
        at(1, -0.06),
        at(0.7, -0.5),
        at(0.16, -0.45),
        at(0, 0),
      ];
    },
    !smooth,
  );

/** A place on the flank of a hull at a height, right way up, for a crest or a name. */
export function flank(f: Form, s: number, z: number, side: number, lift = 0): Place {
  const t = f.level(s, z),
    [, y, height] = f.point(s, t, lift);
  return upon(f.yard, s, side * y, height, f.spot(s, t, 0, side).u);
}
/** The part of a hull between two stations and two heights, to be kept bare. */
export function belt(f: Form, s0: number, s1: number, low: number, high: number): Area {
  const turns = stops([[s0], [s1]], (s1 - s0) / 12).flatMap((s) => [f.level(s, low), f.level(s, high)]);
  return [s0, s1, Math.min(...turns), Math.max(...turns)];
}

/** The bare skin of a form, on both sides of the ship. */
export function lay(
  f: Form,
  tint: number | ((a: number, face: number) => number),
  o: { step?: number; bow?: number; tail?: number } = {},
) {
  const { m } = f.yard,
    tone = typeof tint === 'number' ? () => tint : tint,
    // Fine enough that a twisted face and the plates on it bend alike.
    marks = stops(f.knots, o.step ?? (f.knots.at(-1)![0] - f.knots[0][0]) / 40);
  const wing = f.point(marks[0], 0)[1] !== 0;
  const middle = (j: number) => (marks[j] + marks[j + 1]) / 2;
  // Once round a hull, or one wing.
  const around = Array.from({ length: wing ? f.faces : 2 * f.faces }, (_, i) => i);
  const rings = marks.map((a) => around.map((t) => f.point(a, t)));
  const face = (i: number) => (i < f.faces ? i : 2 * f.faces - 1 - i);
  for (const side of wing ? sides : [1]) {
    const own = rings.map((ring) => ring.map((p) => flip(p, side)));
    if (f.flat)
      for (let j = 0; j + 1 < own.length; j++)
        for (const i of around) {
          const n = (i + 1) % around.length;
          m.quad(own[j][i], own[j][n], own[j + 1][n], own[j + 1][i], tone(middle(j), face(i)));
        }
    else m.shell(own, (j, i) => tone(middle(j), face(i)));
    lid(m, own[0], o.bow ?? tone(marks[0], 0));
    lid(m, own.at(-1)!, o.tail ?? tone(marks.at(-1)!, 0));
  }
}

// ── Plates ──────────────────────────────────────────────────────────────

export type Plate = {
  a: Span;
  t: Span;
  /** Height over the skin at its fore end and at its after end. */
  lift: Span;
  tint: number;
  /** Metres cut off each corner. */
  corner?: number;
  /** Longest step along it, so that it follows a curve. */
  step?: number;
  /** Its edge. */
  rim?: number;
  glow?: number;
};
/** One plate, on both sides of the ship, or once if it lies across the middle. */
export function plate(f: Form, { a: [a0, a1], t: [t0, t1], lift, tint, corner = 0, step, rim, glow }: Plate) {
  const { m, k } = f.yard,
    long = a1 - a0,
    cut = Math.min(corner, long * 0.3);
  const marks = stops(
    [[a0], ...f.knots.filter(([a]) => f.flat && a > a0 && a < a1).map(([a]) => [a]), [a1]],
    step ?? (f.flat ? long / 4 : Infinity),
  );
  const rows = cut
    ? [a0, a0 + cut, ...marks.slice(1, -1).filter((a) => a > a0 + cut && a < a1 - cut), a1 - cut, a1]
    : marks;
  const across = f.flat ? 1 : Math.max(1, Math.ceil(t1 - t0 - 0.01)),
    near = f.flat ? (t0 + t1) / 2 : undefined;
  const grid = rows.map((a) => {
    const wide = Math.hypot(...minus(f.point(a, t1), f.point(a, t0))) || 1,
      inset = a === a0 || a === a1 ? Math.min(0.3, cut / wide) : 0;
    return Array.from({ length: across + 1 }, (_, i) => {
      const t = t0 + (t1 - t0) * (inset + (i / across) * (1 - 2 * inset)),
        rise = lift[0] + ((lift[1] - lift[0]) * (a - a0)) / long;
      return { top: f.point(a, t, rise, near), foot: f.point(a, t, -0.06 / k, near) };
    });
  });
  const [m1, k1] = [rows.length - 1, across];
  const walk = [
    ...grid[0].slice(0, -1),
    ...grid.slice(0, -1).map((row) => row[k1]),
    ...grid[m1].slice(1).reverse(),
    ...grid
      .slice(0)
      .reverse()
      .map((row) => row[0]),
  ];
  for (const side of !f.loop && (t0 < 0 || t1 > f.faces) ? [1] : sides) {
    m.patch(grid.map((row) => row.map(({ top }) => flip(top, side))), tint, glow); // prettier-ignore
    m.patch([walk.map(({ top }) => flip(top, side)), walk.map(({ foot }) => flip(foot, side))], rim ?? tint);
  }
}

export type Cover = {
  /** The same seed lays the same plates. */
  seed: string;
  /** The rows of plates, each from and to round the form. */
  courses: Span[];
  from?: number;
  to?: number;
  /** Mean length of a plate, or where all rows have their joints: that makes hoops, like an armadillo's. */
  long: number | number[];
  /** Height of the fore and of the after end. */
  lift: Span;
  /** Metres between two rows. */
  gap: number;
  corner?: number;
  step?: number;
  /** Where nothing may lie: windows, doors and the feet of turrets. */
  bare?: Area[];
  /** Stations that carry the band color. */
  bands?: Span[];
};
/** Rows of plates from bow to stern. The after edge of each lies over the next. */
export function plating(f: Form, coat: Coat, o: Cover) {
  const roll = random(o.seed),
    { from = f.knots[0][0], to = f.knots.at(-1)![0], bare = [], bands = [], gap } = o,
    corner = (o.corner ?? gap * 2) * (1 - coat.wear);
  const mean = typeof o.long === 'number' ? o.long : (to - from) / o.long.length;
  for (const [t0, t1] of o.courses) {
    // What is left of the row between the things that stand in it.
    let free: Span[] = [[from, to]];
    for (const [a0, a1, u0, u1] of bare)
      if (u0 < t1 && u1 > t0)
        free = free.flatMap(([p, q]): Span[] => (a1 <= p || a0 >= q ? [[p, q]] : [[p, a0], [a1, q]])); // prettier-ignore
    for (const [p, q] of free) {
      const joints: number[] = [p];
      if (typeof o.long !== 'number') joints.push(...o.long.filter((a) => a > p + mean * 0.2 && a < q - mean * 0.2));
      else for (let a = p + mean * (0.5 + roll()); a < q - mean * 0.4; a += mean * (0.7 + 0.6 * roll())) joints.push(a);
      joints.push(q);
      for (let i = 1; i < joints.length; i++) {
        const [a0, a1] = [joints[i - 1], joints[i]],
          middle = (a0 + a1) / 2,
          [r, lost, patched] = [roll(), roll(), roll()];
        if (a1 - a0 < gap * 2 || lost < 0.07 * coat.wear) continue;
        const wide = Math.hypot(...minus(f.point(middle, t1), f.point(middle, t0))) || 1,
          inset = Math.min(0.2, gap / 2 / wide) * (t1 - t0),
          t: Span = [t0 + inset, t1 - inset],
          banded = bands.some(([b0, b1]) => middle > b0 && middle < b1);
        // The last one before a gap has nothing to lie on, so it ends square.
        const over = i < joints.length - 1 ? gap * 0.8 : 0;
        const tint = banded ? coat.band : coat.plates[Math.floor(r * coat.plates.length)];
        plate(f, { a: [a0, a1 + over], t, lift: o.lift, tint, corner, step: o.step });
        // A smaller plate of another age over a hole.
        if (patched < 0.22 * coat.wear) {
          const [u, v] = [roll(), roll()],
            size = mean * 0.34,
            b0 = a0 + (a1 - a0) * (0.1 + 0.4 * u),
            c0 = t[0] + (t[1] - t[0]) * (0.08 + 0.4 * v);
          plate(f, {
            a: [b0, Math.min(a1, b0 + size)],
            t: [c0, Math.min(t[1], c0 + ((t[1] - t[0]) * Math.min(size, wide * 0.5)) / wide)],
            lift: [o.lift[1] * 1.35, o.lift[1] * 1.45],
            tint: coat.plates[Math.floor(u * coat.plates.length)],
            step: o.step,
          });
        }
      }
    }
  }
}

/** A line of one width that runs along a form at a place round it, such as the
 * brass line on her widest edge. It is laid in short runs, because the hull swells. */
export function stripe(
  f: Form,
  [a0, a1]: Span,
  t: number,
  wide: number,
  lift: number,
  tint: number,
  o: { run?: number; glow?: number } = {},
) {
  const run = o.run ?? 70,
    n = Math.ceil((a1 - a0) / run);
  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((j) => a0 + ((a1 - a0) * j) / n),
      half = (0.1 * wide) / (Math.hypot(...minus(f.point((p + q) / 2, t + 0.1), f.point((p + q) / 2, t - 0.1))) || 1);
    plate(f, { a: [p, q], t: [t - half, t + half], lift: [lift, lift], tint, step: run / 2, glow: o.glow });
  }
}

// ── Light ───────────────────────────────────────────────────────────────

/** Rows of windows on the flanks of a hull, one row to each deck of 3 m, on a
 * dark band. Over about 1,000 m draw each as a run of rooms: `wide` is its length. */
export function windows(
  f: Form,
  coat: Coat,
  o: { s: Span; z: number; decks?: number; wide?: number; pitch?: number; step?: number; lift?: number; tint?: number },
) {
  const { decks = 1, wide = 1.8, pitch = wide * 1.7, s: [s0, s1] } = o, // prettier-ignore
    { m, k } = f.yard,
    roll = random(`${o.z}:${s0}`),
    lift = o.lift ?? 0.12 / k,
    n = Math.floor((s1 - s0) / pitch);
  const spot = (s: number, z: number, up: number) => f.point(s, f.level(s, z), up);
  const top = o.z + 3 * (decks - 1) + 2.2,
    bed = stops([[s0], [s1]], o.step ?? 12);
  const band = [o.z - 2.2, top].map((z) => bed.map((s) => spot(s, z, lift)));
  for (const side of sides) m.patch(band.map((row) => row.map((p) => flip(p, side))), paint.recess); // prettier-ignore
  for (let d = 0; d < decks; d++)
    for (let i = 0; i < n; i++) {
      const s = s0 + (i + 0.5) * pitch,
        z = o.z + 3 * d,
        r = roll();
      // Somebody is always asleep. On an old ship one lamp in four is dead as well.
      if (r < 0.1 + 0.25 * coat.wear) continue;
      const [a, b, c, e] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([u, v]) => spot(s + (u * wide) / 2, z + v * 0.8, lift + 0.08 / k));
      for (const side of sides)
        m.quad(flip(a, side), flip(b, side), flip(c, side), flip(e, side), o.tint ?? paint.window, r > 0.8 ? 0.9 : 1.5);
    }
}
/** A lamp in the skin. The i-th of a row: one in four of an old ship is dead. */
export function lamp(yard: Yard, p: Place, size: number, tint: number, coat: Coat = navy, i = 0) {
  const lit = !coat.wear || i % 4 !== 2;
  panel(yard, p, size, size * 0.6, [-size * 0.2, size * 0.3], lit ? tint : paint.recess, { glow: lit ? 1.7 : 0 });
}

// ── Things that stand on the hull ───────────────────────────────────────

/** The foot of a turret of a mount size. The place is its flat top, where the part goes. */
export function foot(yard: Yard, p: Place, size: keyof typeof ringRadius, coat: Coat, drop = ringRadius[size] * 0.5) {
  const r = ringRadius[size];
  // On the very largest ship nobody sees more of a small foot than its ring.
  if (size === 'S' && yard.metres > 4000) return panel(yard, p, r * 2.6, r * 2.6, [-drop, 0], coat.trim, { round: r });
  panel(yard, p, r * 2.9, r * 2.9, [-drop, -r * 0.14], coat.plates[1], { round: r * 1.2, bevel: r * 0.14 });
  panel(yard, p, r * 2.3, r * 2.3, [-r * 0.16, 0], coat.trim, { round: r });
}
/** Feet along a row on both sides of a form, each a station and a place round it. */
export function feet(f: Form, row: [a: number, t: number][], size: keyof typeof ringRadius, rise: number, coat: Coat) {
  for (const [a, t] of row)
    for (const side of sides) foot(f.yard, f.spot(a, t, rise, side), size, coat, rise + ringRadius[size] * 0.4);
}
/** A flat bed with two rails of brass, for a bay or a fitting. The place is its top. */
export function bed(yard: Yard, p: Place, long: number, wide: number, drop: number, coat: Coat) {
  panel(yard, p, long, wide, [-drop, 0], coat.plates[1], { round: wide * 0.12 * (1 - coat.wear), bevel: wide * 0.03 });
  for (const side of sides)
    panel(yard, moved(yard, p, 0, side * wide * 0.45), long * 0.84, wide * 0.04, [-0.2, wide * 0.02], coat.trim);
}
/** A block of small jets to turn with, in the skin. */
export function jets(yard: Yard, p: Place, long: number, wide: number, coat: Coat) {
  panel(yard, p, long, wide, [-wide * 0.4, wide * 0.07], coat.plates[1], { round: wide * 0.18, bevel: wide * 0.06 });
  for (const f of [-0.3, -0.1, 0.1, 0.3])
    panel(yard, moved(yard, p, f * long, 0, wide * 0.07), long * 0.12, wide * 0.66, [0, wide * 0.025], paint.engine, { glow: 0.9 }); // prettier-ignore
}
/** A round hatch: a life pod or a port for a ferry. */
export function hatch(yard: Yard, p: Place, size: number, coat: Coat, i = 0) {
  panel(yard, p, size * 1.4, size * 1.4, [-size * 0.5, size * 0.07], coat.plates[1], { round: size * 0.6 });
  panel(yard, p, size, size, [0, size * 0.16], i % 3 === 1 ? paint.pale : coat.trim, { round: size * 0.44, bevel: size * 0.07 }); // prettier-ignore
}
/** A mast with two crossed yards and a red lamp, from a deck to its top. */
export function mast({ m, x }: Yard, s: number, y: number, z: number, top: number, coat: Coat) {
  const high = top - z,
    thick = high * 0.07;
  m.box(x(s), y, z + high / 2, thick, thick, high, coat.trim);
  m.box(x(s), y, z + high * 0.2, thick * 2.2, thick * 2.2, high * 0.4, coat.plates[1]);
  for (const [share, wide] of [
    [0.88, 0.5],
    [0.7, 0.34],
  ])
    m.box(x(s), y, z + high * share, thick * 0.7, high * wide, thick * 0.7, paint.pale);
  m.box(x(s), y, top + thick * 0.4, thick * 1.3, thick * 1.3, thick * 0.8, paint.warn, 1.7);
}
/** A spar between two points, in stations: a leg, a rail or a boom. */
export const spar = ({ pen, x }: Yard, from: Vec3, to: Vec3, r: number, tint: number, n = 6) =>
  rod(pen, [x(from[0]), from[1], from[2]], [x(to[0]), to[1], to[2]], r, tint, { n });
/** The box of a missile launcher with its red lamps. The place is its flat top. */
export function launcher(yard: Yard, p: Place, long: number, wide: number, high: number, coat: Coat) {
  panel(yard, p, long, wide, [-high, 0], coat.plates[1], { round: wide * 0.1, bevel: wide * 0.05 });
  panel(yard, p, long * 1.08, wide * 1.12, [-high, -high * 0.6], coat.plates[0], {
    round: wide * 0.1,
    bevel: high * 0.1,
  });
  let i = 0;
  for (const end of sides)
    for (const side of sides)
      lamp(yard, moved(yard, p, end * (long / 2 - wide * 0.09), side * (wide / 2 - wide * 0.09)), wide * 0.09, paint.warn, coat, i++); // prettier-ignore
}

/** The bridge: a block of decks that stands proud, so that it can be seen and
 * shot off. s is its front and z the deck it stands on. */
export function bridge(
  yard: Yard,
  { s, z, long, wide, high }: { s: number; z: number; long: number; wide: number; high: number },
  coat: Coat,
) {
  const t = (v: number) => thousandths(yard, v),
    round = t(wide * 0.16) * (1 - 0.8 * coat.wear);
  const level = (share: number, fore: number, aft: number, w: number) => ({
    z: t(z + high * share),
    s0: t(s + long * fore),
    s1: t(s + long * aft),
    y: 0,
    w: t(wide * w),
  });
  const { b } = yard,
    [under, over] = [coat.plates[0], coat.plates[1]];
  pillar(b, [level(-0.25, -0.12, 1.1, 1.1), level(0.24, -0.04, 1.06, 1), level(0.28, -0.01, 1.03, 0.94)], under, {
    round,
  });
  pillar(b, [level(0.26, 0.08, 0.98, 0.8), level(0.62, 0.1, 0.94, 0.74)], over, { round });
  // The watch deck hangs over on all sides, with glass all round and a line of brass.
  pillar(b, [level(0.6, 0.05, 0.8, 0.86), level(0.66, 0, 0.84, 1), level(0.7, 0, 0.84, 1)], over, { round });
  pillar(b, [level(0.69, 0.03, 0.82, 0.95), level(0.84, 0.05, 0.8, 0.92)], paint.recess, { round });
  pillar(b, [level(0.83, 0, 0.84, 1), level(0.87, 0, 0.84, 1)], coat.trim, { round });
  pillar(b, [level(0.86, 0.02, 0.83, 0.97), level(0.94, 0.06, 0.8, 0.88), level(1, 0.2, 0.7, 0.6)], over, { round });
  // Windows of one deck, as many as there is room for.
  const tall = Math.min(2.2, high * 0.09),
    pitch = Math.max(2.4, wide / 16),
    glass = z + high * 0.765;
  const pane = (p: Place, i: number) => {
    if (coat.wear && i % 4 === 1) return;
    panel(yard, p, pitch * 0.66, tall, [-0.3, 0.1 / yard.k], paint.window, { glow: 1.6 });
  };
  // The watch deck, and a row of cabins below it.
  for (const [height, fore, out, share] of [
    [glass, 0.04, 0.468, 0.72],
    [z + high * 0.45, 0.09, 0.386, 0.6],
  ]) {
    const across = Math.floor((wide * share) / pitch),
      along = Math.floor((long * share * 0.78) / pitch);
    for (let i = 0; i <= across; i++)
      pane(upon(yard, s + long * fore, (i - across / 2) * pitch, height, [1, 0, 0.1]), i);
    for (const side of sides)
      for (let i = 0; i <= along; i++)
        pane(upon(yard, s + long * 0.45 + (i - along / 2) * pitch, side * wide * out, height, [0, side, 0.1]), i);
  }
}

/** A house on the deck, or one on each side, with a front that leans back and
 * rows of windows. s is its front, z the deck it stands on and y its middle. */
export type House = { s: number; y: number; z: number; long: number; wide: number; high: number };
export function house(
  yard: Yard,
  { s, y, z, long, wide, high }: House,
  coat: Coat,
  o: { tint?: number; glass?: number } = {},
) {
  const half = wide / 2,
    edge = Math.min(half * 0.25, high * 0.2),
    lean = Math.min(high * 0.35, long * 0.25);
  const knot = (at: number, top: number) => [at, half, z - high * 0.1, half, z, top - edge, half - edge, top];
  const knots = [knot(s, z + high * 0.4), knot(s + lean, z + high), knot(s + long - lean * 0.4, z + high), knot(s + long, z + high * 0.6)]; // prettier-ignore
  const f = y ? twin(yard, knots, faceted, y, true) : hull(yard, knots, faceted, true),
    tint = o.tint ?? coat.plates[1],
    roof: Span = [4.12, 5.88];
  lay(f, (_, face) => (face === 3 || face === 6 ? coat.plates[0] : tint), { step: long });
  const [a0, a1] = [s + lean, s + long - lean * 0.4];
  if (a1 - a0 > 6) plate(f, { a: [a0 + 2, a1 - 2], t: roof, lift: [0.5, 1.4], tint: coat.plates[0], corner: Math.min(4, wide * 0.1), step: long }); // prettier-ignore
  // Decks in groups of four, with a bare one between.
  const decks = Math.floor((high - edge - 5) / 3),
    room = Math.max(1.8, yard.metres / 380);
  for (let d = 0; d < decks; d += 5) {
    const n = Math.min(4, decks - d),
      low = z + 3.4 + d * 3;
    windows(f, coat, { s: [a0 + 1, a1 - 1], z: low, decks: n, wide: room, step: long, lift: 0.35, tint: o.glass });
    const across = Math.floor((wide * 0.8) / (room * 1.9));
    for (let i = 0; i <= across; i++) {
      if (coat.wear && i % 4 === 1) continue;
      const up = low + (n - 1) * 1.5,
        back = Math.max(0, (up - z - high * 0.4) / (high * 0.6)) * lean;
      for (const side of y ? sides : [1])
        panel(yard, upon(yard, s + back, side * y + (i - across / 2) * room * 1.9, up, [1, 0, back ? lean / high : 0]), room, Math.min(3 * n - 1.4, 4), [-0.4, 0.35], o.glass ?? paint.window, { glow: i % 5 ? 1.5 : 0.9 }); // prettier-ignore
    }
  }
}

// ── Engines ─────────────────────────────────────────────────────────────

/** An engine that fires aft: the station of its lip, its middle, radius and length. */
export type Engine = { s: number; y: number; z: number; r: number; long: number };
/** Engines with a bright ring in the lip, and with `ring` a second one round the outside. A square one has a square ring. On a
 * worn ship the second is of another type. */
export function engines(
  yard: Yard,
  list: Engine[],
  coat: Coat,
  o: { square?: boolean; glow?: number; ring?: boolean } = {},
) {
  const { m, b, x } = yard,
    glow = o.glow ?? paint.engine,
    [t, under] = [(v: number) => thousandths(yard, v), coat.plates[0]];
  list.forEach(({ s, y, z, r, long }, index) => {
    if (coat.wear > 0.5 && index === 1) {
      nozzle(b, t(s), t(y), t(z), t(r * 1.9), t(r * 1.9), t(long), {
        frame: coat.plates[2],
        throat: paint.recess,
        glow: 0xffb67a,
        core: 0xffe9d2,
        vane: under,
      });
      return;
    }
    const n = 32,
      power = o.square ? 0.28 : 1;
    const ring = (k: number, ahead: number) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = ((i + 0.5) * Math.PI * 2) / n,
          [c, d] = [Math.cos(a), Math.sin(a)].map((v) => Math.sign(v) * Math.abs(v) ** power * r * k);
        return [x(s) + ahead * long, y + c, z + d];
      });
    const turn = (rows: Span[], tint: number, light = 0) => m.shell(rows.map(([k, ahead]) => ring(k, ahead)), tint, { glow: light }); // prettier-ignore
    turn([[0.98, 1], [1.04, 0.72]], under); // prettier-ignore
    turn([[1.12, 0.7], [1.12, 0.52]], coat.plates[1]); // prettier-ignore
    turn([[1.04, 0.72], [1.12, 0.7]], coat.plates[1]); // prettier-ignore
    turn([[1.12, 0.52], [1.05, 0.5]], coat.plates[1]); // prettier-ignore
    turn([[1.05, 0.5], [1.06, 0.2], [1, 0]], under); // prettier-ignore
    turn([[1, 0], [0.93, 0]], coat.trim); // prettier-ignore
    turn([[0.93, 0], [0.87, 0.1]], glow, 1.5); // prettier-ignore
    turn([[0.87, 0.1], [0.8, 0.3], [0.7, 0.56]], paint.recess); // prettier-ignore
    turn([[0.7, 0.56], [0.46, 0.6]], glow, 0.8); // prettier-ignore
    turn([[0.46, 0.6], [0.24, 0.62]], glow, 1.7); // prettier-ignore
    lid(m, ring(0.24, 0.62), paint.core, 2.4);
    if (o.ring) turn([[1.06, 0.165], [1.09, 0.15], [1.09, 0.11], [1.05, 0.09]], glow, 1.4); // prettier-ignore
  });
}

// ── Doors ───────────────────────────────────────────────────────────────

/** A room behind a mouth in the flank: the middle of the mouth, and its size. */
export type Room = { s: number; y: number; z: number; side: number; w: number; h: number; deep: number };
/** Cut the mouths out of the plating. Do it after the plates and before anything else. */
export function cutRooms({ m, x }: Yard, rooms: Room[]) {
  for (const { s, y, z, side, w, h, deep } of rooms)
    m.cutRoom([x(s), side * y, z], [1, 0, 0], [0, 0, 1], [0, side, 0], w, h, deep);
}
/** The room, its frame and, for a hangar, the blue light of the field that holds the air in. */
export function room({ m, x, k }: Yard, r: Room, coat: Coat, o: { rim: number; proud: number; field?: boolean }) {
  const { side, w, h, deep } = r,
    [aft, fore] = [x(r.s) - w / 2, x(r.s) + w / 2],
    [low, high] = [r.z - h / 2, r.z + h / 2],
    [mouth, back] = [side * (r.y + o.proud * 0.6), side * (r.y - deep)];
  const wall = (y0: number, y1: number, tint: number, glow = 0) => {
    m.quad([aft, y0, low], [fore, y0, low], [fore, y1, low], [aft, y1, low], coat.plates[0]);
    m.quad([aft, y0, high], [fore, y0, high], [fore, y1, high], [aft, y1, high], tint, glow);
    for (const end of [aft, fore]) m.quad([end, y0, low], [end, y1, low], [end, y1, high], [end, y0, high], tint, glow);
  };
  const part = mouth + (back - mouth) * 0.3;
  wall(mouth, part, o.field ? blue : paint.recess, o.field ? 0.35 : 0);
  wall(part, back, paint.recess);
  m.quad([aft, back, low], [fore, back, low], [fore, back, high], [aft, back, high], o.field ? blue : paint.recess, o.field ? 0.5 : 0); // prettier-ignore
  const { rim, proud } = o,
    y = side * (r.y + proud / 2 - rim / 2),
    thick = proud + rim,
    // The frame stands a hair inside the walls, so no two faces share a plane.
    half = rim / 2 - 0.15 / k;
  for (const z of [low - half, high + half]) m.box(x(r.s), y, z, w + rim * 2, thick, rim, coat.plates[1]);
  for (const end of [aft - half, fore + half]) m.box(end, y, r.z, rim, thick, h, coat.plates[1]);
  if (!o.field) return;
  // The field shows as a line of light just inside the frame.
  const line = Math.max(0.5 / k, h * 0.035),
    at = side * (r.y + proud * 0.4);
  for (const z of [low + line / 2, high - line / 2]) m.box(x(r.s), at, z, w, line, line, paint.field, 1.4);
  for (const end of [aft + line / 2, fore - line / 2]) m.box(end, at, r.z, line, line, h - line * 2, paint.field, 1.4);
}

/** A gun port in the flank: a deep dark room and the cradle on its floor for a
 * gun of size L. The gun stands 50 m inside the mouth and 2 m over the floor. */
export function casemate(yard: Yard, r: Room, coat: Coat) {
  room(yard, r, coat, { rim: 3.4, proud: 6 });
  panel(yard, upright(yard, r.s, r.side * (r.y - 32), r.z - r.h / 2 + 2, [0, 0, 1]), 19, 58, [-1.7, 0], coat.plates[2]);
}

// ── Crest ───────────────────────────────────────────────────────────────

/** The crest of the Royal Navy in our own drawing: a bird of prey over a
 * laurel wreath, in brass on a blue shield. The place is a wall, right way up. */
export function crest(yard: Yard, p: Place, size: number, coat: Coat) {
  const { b, k } = yard;
  panel(yard, p, size * 1.16, size * 1.16, [-size * 0.1, 0.1 / k], blue, { round: size * 0.5 });
  const on = ([l, u]: P2): Vec3 =>
    p.o.map((v, i) => v + p.f[i] * l * size * k + p.l[i] * u * size * k + p.u[i] * 0.2) as Vec3;
  const draw = (tint: number, ...points: P2[]) => {
    const [a, c, d, e] = points.map(on);
    b.quad(a, c, d, e, tint, 0.12);
  };
  draw(coat.trim, [0, -0.12], [0.08, 0.12], [0, 0.3], [-0.08, 0.12]);
  // The head looks ahead, and the tail is a fan.
  draw(paint.pale, [-0.05, 0.28], [0.04, 0.26], [0.03, 0.37], [-0.09, 0.33]);
  draw(coat.trim, [-0.08, -0.22], [0, -0.26], [0.08, -0.22], [0, -0.05]);
  for (const side of sides) {
    for (let i = 0; i < 4; i++) {
      const reach = 0.5 - i * 0.07,
        rise = 0.36 - i * 0.14;
      draw(coat.trim, [side * 0.05, 0.2 - i * 0.05], [side * reach * 0.6, rise * 0.8 + 0.06], [side * reach, rise], [side * reach * 0.62, rise * 0.7 - 0.02]); // prettier-ignore
    }
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + side * (0.2 + i * 0.2),
        leaf = (r: number, turn: number): P2 => [r * Math.cos(a + side * turn), r * Math.sin(a + side * turn)];
      draw(coat.trim, leaf(0.4, 0), leaf(0.36, 0.1), leaf(0.45, 0.2), leaf(0.47, 0.07));
    }
  }
}
