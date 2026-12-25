import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { rod, type Span } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { lid, type Yard } from '../new-species/craft-kit';
import { limb, paint, type Place } from './civil-kit';

// What the stations are built of: drums on a spindle, a thick ring, arms with
// claws on their ends, halls with a field across the mouth, and windows by the
// hundred. Everything is in metres from the middle of the station.
//
// The rule for a station. She has no bow and no main engine. +X is the upper
// end of her spindle, where traffic control and the sensors are, and freight
// and waste go to the lower end. So her decks lie across the spindle, and up is
// +X. Her `drives` stay empty and `lips` is only her lower end. Her power still
// comes from a reactor among the mounts, as on a ship. Where there is no
// spindle, +X is the end that the file of the station names.

/** A place on a wall: `f` is up the wall, `l` along it and `u` out of it. */
export type Spot = { o: Vec3; f: Vec3; l: Vec3; u: Vec3 };
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const spot = (o: Vec3, u: Vec3, f: Vec3 = [1, 0, 0]): Spot => ({ o, f, l: cross(u, f), u });
/** The place on the spindle at a station, so far out, at an angle from port. */
export function out(y: Yard, s: number, r: number, degrees: number): Spot {
  const a = (degrees * Math.PI) / 180,
    [c, d] = [Math.cos(a), Math.sin(a)];
  return spot([y.x(s), r * c, r * d], [0, c, d]);
}
export const on = ({ o, f, l, u }: Spot, up: number, along: number, off: number): Vec3 =>
  [0, 1, 2].map((i) => o[i] + f[i] * up + l[i] * along + u[i] * off) as Vec3;
export const shift = (p: Spot, up: number, along: number, off = 0): Spot => ({ ...p, o: on(p, up, along, off) });
/** The same place for the panels and the feet of the other kits. */
export const place = (y: Yard, p: Spot): Place => ({ ...p, o: p.o.map((v) => v * y.k) as Vec3 });

/** How a station is painted and how well she is kept. */
export type Look = {
  /** The walls, drawn by lot. */
  plates: readonly number[];
  trim: number;
  /** Girders, claws and frames. */
  frame: number;
  window: number;
  /** The share of the windows with a light behind it. */
  lit: number;
  seed: string;
  roll: () => number;
};
export const look = (seed: string, o: Omit<Look, 'roll' | 'seed'>): Look => ({ ...o, seed, roll: random(seed) });
/** Start the lots again, so that a station looks the same each time she is drawn. */
export const begin = (...looks: Look[]) => looks.forEach((o) => (o.roll = random(o.seed)));

/** A box on a place, from and to in each direction. With a cut its four long edges are bevelled. */
export function slab(
  { m }: Yard,
  p: Spot,
  [a0, a1]: Span,
  [b0, b1]: Span,
  [c0, c1]: Span,
  tint: number,
  { cut = 0, cap = tint, glow = 0 }: { cut?: number; cap?: number; glow?: number } = {},
) {
  const plan = cut
    ? [[a0 + cut, b0], [a1 - cut, b0], [a1, b0 + cut], [a1, b1 - cut], [a1 - cut, b1], [a0 + cut, b1], [a0, b1 - cut], [a0, b0 + cut]] // prettier-ignore
    : [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]; // prettier-ignore
  const [foot, top] = [c0, c1].map((c) => plan.map(([a, b]) => on(p, a, b, c)));
  foot.forEach((q, i) => {
    const n = (i + 1) % foot.length;
    m.quad(q, foot[n], top[n], top[i], tint, glow);
  });
  for (const ring of [foot, top]) lid(m, ring, cap, glow);
}

/** Rows of windows on a wall, each lit or dark by lot. A count and a pitch along the wall, the same up it, and the size of a pane. */
export function panes(
  y: Yard,
  p: Spot,
  [cols, pitch]: Span,
  [rows, rise]: Span,
  [w, h]: Span,
  { lit, window, roll }: Look,
  lift = 0.07 / y.k,
) {
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const [a, b] = [(j - (rows - 1) / 2) * rise, (i - (cols - 1) / 2) * pitch],
        lamp = roll() < lit;
      const at = (e: number, f: number) => on(p, a + (e * h) / 2, b + (f * w) / 2, lift);
      y.m.quad(at(-1, -1), at(-1, 1), at(1, 1), at(1, -1), lamp ? window : paint.recess, lamp ? 0.8 + 0.7 * roll() : 0); // prettier-ignore
    }
}

type Rows = {
  cols: number;
  rows: number;
  pane: Span;
  rise: number;
  /** The share with a light behind it, wall by wall, where whole parts stand empty. */
  lit?: (wall: number) => number;
};
/** One length of the spindle: flat walls with bevelled ends, and its windows. The middle of a wall lies at every full share of the turn. */
export function drum(
  y: Yard,
  [s0, s1]: Span,
  r: number,
  o: Look,
  { n = 12, bevel = Math.min(r * 0.14, (s1 - s0) * 0.2), windows }: { n?: number; bevel?: number; windows?: Rows } = {},
) {
  const ring = (s: number, reach: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i - 0.5) * Math.PI * 2) / n,
        far = reach / Math.cos(Math.PI / n);
      return [y.x(s), far * Math.cos(a), far * Math.sin(a)];
    });
  const rings = [ring(s0, r - bevel), ring(s0 + bevel, r), ring(s1 - bevel, r), ring(s1, r - bevel)];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n,
      tint = pick(o.roll, o.plates);
    for (let j = 0; j < 3; j++)
      y.m.quad(rings[j][i], rings[j][next], rings[j + 1][next], rings[j + 1][i], j === 1 ? tint : o.trim);
    if (!windows) continue;
    const wall = 2 * r * Math.tan(Math.PI / n);
    panes(y, out(y, (s0 + s1) / 2, r, (i * 360) / n), [windows.cols, wall / (windows.cols + 0.4)], [windows.rows, windows.rise], windows.pane, { ...o, lit: windows.lit?.(i) ?? o.lit }); // prettier-ignore
  }
  lid(y.m, rings[0], o.trim);
  lid(y.m, rings[3], o.trim);
}

export type Wheel = { s: number; r: number; wide: number; tall: number; hub: number; spokes: number[] };
/** The thick ring round the spindle, in straight lengths, on spokes at these
 * angles. Its windows go round the rim, or stand in one tall band. */
export function wheel(
  y: Yard,
  { s, r, wide, tall, hub, spokes }: Wheel,
  o: Look,
  { n = 32, windows, band }: { n?: number; windows?: Rows; band?: number } = {},
) {
  const cut = Math.min(wide, tall) * 0.17,
    turn = (Math.PI * 2) / n,
    stretch = 1 / Math.cos(turn / 2);
  // The section, from the inner wall under the ring to the rim and back over it.
  const section = (grow: number) => {
    const [a, b, t] = [r - wide - grow, r + grow, tall / 2 + grow];
    return [[a, -t + cut], [a + cut, -t], [b - cut, -t], [b, -t + cut], [b, t - cut], [b - cut, t], [a + cut, t], [a, t - cut]]; // prettier-ignore
  };
  const loop = (a: number, grow: number) =>
    section(grow).map(([reach, up]): Vec3 => [y.x(s) + up, reach * stretch * Math.cos(a), reach * stretch * Math.sin(a)]); // prettier-ignore
  for (let i = 0; i < n; i++) {
    const [p, q] = [loop((i - 0.5) * turn, 0), loop((i + 0.5) * turn, 0)],
      tint = pick(o.roll, o.plates);
    p.forEach((at, k) => {
      const next = (k + 1) % 8;
      y.m.quad(at, p[next], q[next], q[k], k % 2 ? tint : o.trim);
    });
    const rim = out(y, s, r, (i * 360) / n),
      wall = 2 * r * Math.tan(turn / 2);
    if (band) {
      // One pane to a length, between mullions that keep the wall's own paint.
      slab(y, rim, [-band * 0.62, band * 0.62], [-wall * 0.47, wall * 0.47], [-0.1 / y.k, 0.08 / y.k], o.frame);
      panes(y, rim, [5, wall * 0.18], [1, 0], [wall * 0.15, band], o, 0.16 / y.k);
    }
    if (windows)
      panes(y, shift(rim, band ? band * 1.15 : 0, 0), [windows.cols, wall / (windows.cols + 0.4)], [windows.rows, windows.rise], windows.pane, { ...o, lit: windows.lit?.(i) ?? o.lit }); // prettier-ignore
  }
  for (const angle of spokes) {
    const a = (angle * Math.PI) / 180,
      half = turn * 0.3;
    // A collar round the ring, and the spoke that carries it.
    y.m.loft([loop(a - half, tall * 0.045), loop(a + half, tall * 0.045)], o.frame);
    const p = out(y, s, 0, angle);
    slab(y, p, [-tall * 0.24, tall * 0.24], [-tall * 0.2, tall * 0.2], [hub * 0.9, r - wide * 0.9], o.plates[0], { cut: tall * 0.06 }); // prettier-ignore
    for (const side of sides)
      slab(y, p, [-tall * 0.05, tall * 0.05], [side * tall * 0.2, side * tall * 0.27], [hub * 0.9, r - wide * 0.9], o.trim); // prettier-ignore
  }
}

/** An arm that reaches out from a place: a box with a frame round it every so
 * often. What is on its end is up to the station. */
export function arm(y: Yard, p: Spot, long: number, [w, h]: Span, o: Look, lengths = 5) {
  slab(y, p, [-h / 2, h / 2], [-w / 2, w / 2], [0, long], o.plates[0], { cut: Math.min(w, h) * 0.2, cap: o.trim });
  for (let i = 0; i <= lengths; i++) {
    const at = (long * (i + 0.12)) / (lengths + 0.24),
      grow = Math.min(w, h) * 0.1;
    slab(y, p, [-h / 2 - grow, h / 2 + grow], [-w / 2 - grow, w / 2 + grow], [at, at + grow * 1.6], o.frame, { cut: Math.min(w, h) * 0.24 }); // prettier-ignore
  }
}

/** Bare girders: four chords with frames and braces between them. Each chord may stop short, where nobody finished the work. */
export function truss(
  y: Yard,
  p: Spot,
  long: number,
  [w, h]: Span,
  bays: number,
  r: number,
  tint: number,
  reach = [1, 1, 1, 1],
) {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], // prettier-ignore
    at = (i: number, c: number) => on(p, (corners[i][0] * h) / 2, (corners[i][1] * w) / 2, c),
    bar = (a: Vec3, b: Vec3, thick: number) => rod(y.pen, a, b, thick, tint, { n: 4, open: true });
  corners.forEach((_, i) => {
    const next = (i + 1) % 4;
    rod(y.pen, at(i, 0), at(i, long * reach[i]), r, tint, { n: 4 });
    for (let j = 1; j <= bays; j++) {
      const c = (long * j) / bays;
      if (c <= long * Math.min(reach[i], reach[next]) + 0.01) bar(at(i, c), at(next, c), r * 0.75);
      const [a, b] = j % 2 ? [i, next] : [next, i];
      if (c <= long * Math.min(reach[b], reach[a]) + 0.01) bar(at(a, c - long / bays), at(b, c), r * 0.6);
    }
  });
}

/** Two claws that rise from a place and close over whatever lies between them. */
export function claws(y: Yard, p: Spot, gap: number, high: number, thick: number, o: Look) {
  for (const side of sides) {
    const at = (along: number, off: number) => on(p, 0, side * along, off);
    limb(y, [[at(gap * 0.34, -thick * 0.4), thick, thick], [at(gap / 2 + thick, high * 0.3), thick * 1.1, thick * 0.9], [at(gap / 2 + thick, high * 0.72), thick, thick * 0.8], [at(gap * 0.36, high), thick * 0.7, thick * 0.4]], p.f, o.frame); // prettier-ignore
    // The pad that touches the ship, and the lamp over it.
    slab(y, shift(p, 0, side * gap * 0.36, high), [-thick * 0.55, thick * 0.55], [-thick * 0.4, thick * 0.4], [-thick * 0.3, thick * 0.12], paint.yellow); // prettier-ignore
    slab(y, shift(p, 0, side * (gap / 2 + thick), high * 0.8), [-thick * 0.2, thick * 0.2], [-thick * 0.2, thick * 0.2], [0, thick * 0.3], paint.lamp, { glow: 1.6 }); // prettier-ignore
  }
}

/** The mouth of a hall: along the wall, up it, and how deep the hall goes. */
export type Hall = { p: Spot; w: number; h: number; deep: number };
/** Cut the mouths out of the walls. Do it after the walls and before anything else. */
export function cutHalls({ m }: Yard, halls: Hall[]) {
  for (const { p, w, h, deep } of halls) m.cutRoom(p.o, p.l, p.f, p.u, w, h, deep);
}
/** The hall behind a mouth, with its frame. A field holds the air in: its light
 * lies on the walls, and it shows as a line just inside the frame. */
export function hall(y: Yard, { p, w, h, deep }: Hall, o: Look, { rim = h * 0.09, field = true } = {}) {
  const { m, k } = y,
    [a, b] = [h / 2, w / 2];
  const walls = (c0: number, c1: number, tint: number, glow: number) => {
    m.quad(on(p, -a, -b, c0), on(p, -a, b, c0), on(p, -a, b, c1), on(p, -a, -b, c1), o.frame);
    m.quad(on(p, a, -b, c0), on(p, a, b, c0), on(p, a, b, c1), on(p, a, -b, c1), tint, glow);
    for (const side of sides)
      m.quad(on(p, -a, side * b, c0), on(p, a, side * b, c0), on(p, a, side * b, c1), on(p, -a, side * b, c1), tint, glow); // prettier-ignore
  };
  const haze = field ? 0x2f5f86 : o.trim;
  walls(rim * 0.4, -deep * 0.3, haze, field ? 0.4 : 0.1);
  walls(-deep * 0.3, -deep, o.trim, 0.12);
  m.quad(on(p, -a, -b, -deep), on(p, -a, b, -deep), on(p, a, b, -deep), on(p, a, -b, -deep), haze, field ? 0.45 : 0.2);
  panes(y, shift(p, h * 0.2, 0, -deep), [Math.round(w / h) * 4, h / 4.4], [1, 0], [h * 0.16, h * 0.12], o);
  // Rows of lamps in the ceiling.
  for (const c of [0.25, 0.6]) slab(y, p, [a - h * 0.03, a - h * 0.01], [-b * 0.9, b * 0.9], [-deep * c - h * 0.04, -deep * c], paint.lamp, { glow: 1.4 }); // prettier-ignore
  const hair = 0.1 / k,
    frame = (inner: number, outer: number, c: Span, tint: number, glow = 0) => {
      for (const side of sides) {
        slab(y, p, side > 0 ? [a + inner, a + outer] : [-a - outer, -a - inner], [-b - outer, b + outer], c, tint, { glow }); // prettier-ignore
        slab(y, p, [-a - inner, a + inner], side > 0 ? [b + inner, b + outer] : [-b - outer, -b - inner], c, tint, { glow }); // prettier-ignore
      }
    };
  frame(-hair, rim, [-rim, rim * 0.5], o.frame);
  if (field) frame(-hair - Math.max(0.5 / k, h * 0.035), -hair, [-rim * 0.2, rim * 0.2], paint.field, 1.4);
}

/** A mast with crossed yards and a red lamp on its end. It stands on a place. */
export function mast(y: Yard, p: Spot, high: number, thick: number, o: Look) {
  const t = thick / 2;
  slab(y, p, [-t, t], [-t, t], [-thick, high - thick], o.trim);
  slab(y, p, [-thick, thick], [-thick, thick], [-thick, high * 0.4], o.plates[0], { cut: thick * 0.4 });
  for (const [share, wide] of [
    [0.88, 0.2],
    [0.72, 0.13],
    [0.56, 0.24],
  ])
    // prettier-ignore
    for (const [a, b] of [[wide * high, t], [t, wide * high]]) // prettier-ignore
      slab(y, p, [-a, a], [-b, b], [share * high, share * high + thick * 0.8], o.frame);
  slab(y, p, [-t * 1.4, t * 1.4], [-t * 1.4, t * 1.4], [high - thick, high], paint.signal, { glow: 1.7 });
}
