import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { sides, type P2 } from '../hull-kit';
import { moved, panel, upon, type Yard } from '../new-species/craft-kit';
import { flat, paint, type Place, type Sheet } from './civil-kit';

// Shapes that the small craft of the Navy share, beside those of navy-kit.ts,
// and that the freighter and the things around a station borrow from them.
// Lengths are in metres, and a station is counted from the bow.

/** A body of four flat faces on each side, for `hull` in navy-kit.ts. A knot
 * is a station, half the width of the keel, the keel, the half beam, the
 * height of the widest line, half the width of the back, and the back. */
export const keeled = ([, foot, keel, half, waist, deck, top]: number[]): P2[] => [
  [0, keel],
  [foot, keel],
  [half, waist],
  [deck, top],
  [0, top],
];
/** A hood or a spine that stands on a body. Its foot is hidden at one height.
 * A knot is a station, half its width at the foot and on top, and its top. */
export const ridged =
  (foot = 0.2) =>
  ([, half, deck, top]: number[]): P2[] => [
    [0, foot],
    [half * 1.04, foot],
    [half, foot + (top - foot) * 0.6],
    [deck, top],
    [0, top],
  ];

/** A beam with its long edges cut off, through rows of [station, y, half
 * width, top, bottom]. `cut` is a share of the smaller half of its section. */
export function spar({ m, x }: Yard, rows: number[][], tint: number, { cut = 0.35, cap = tint } = {}) {
  m.loft(
    rows.map(([s, v, half, top, bottom]) => {
      const c = cut * Math.min(half, (top - bottom) / 2);
      return [
        [half - c, bottom],
        [half, bottom + c],
        [half, top - c],
        [half - c, top],
        [c - half, top],
        [-half, top - c],
        [-half, bottom + c],
        [c - half, bottom],
      ].map(([a, z]): Vec3 => [x(s), v + a, z]);
    }),
    tint,
    cap,
  );
}

/** An armor box that is bolted on, with a bolt in each corner. */
export function bolted(y: Yard, p: Place, long: number, wide: number, high: number, tint: number, bolt: number) {
  const size = Math.min(long, wide) * 0.09;
  panel(y, p, long, wide, [-0.15, high], tint, { bevel: high * 0.4 });
  for (const e of sides)
    for (const f of sides)
      panel(y, moved(y, p, e * (long / 2 - size * 1.7), f * (wide / 2 - size * 1.7), high), size, size, [-0.02, size * 0.3], bolt); // prettier-ignore
}

/** A sheet turned half round. A number on top of a wing is read from beyond
 * its tip, so the port wing wants it the other way up. */
export const about =
  (sheet: Sheet, side = 1): Sheet =>
  (along, up) =>
    sheet(-side * along, -side * up);

/** Windows on a wall, a dark band for each deck of 3 m, round the middle of
 * a place. Some are dark, because somebody is always asleep. */
export function panes(
  y: Yard,
  p: Place,
  [across, decks]: [across: number, decks: number],
  { pitch = 3.2, tint = paint.lamp, seed = 'panes', lit = 0.85 } = {},
) {
  const [bed, glass] = [flat(y, p, 0.05 / y.k), flat(y, p, 0.12 / y.k)],
    roll = random(seed),
    half = (across * pitch) / 2;
  const rect = (sheet: Sheet, a: number, z: number, w: number, h: number, color: number, glow = 0) =>
    y.m.quad(sheet(a - w, z - h), sheet(a + w, z - h), sheet(a + w, z + h), sheet(a - w, z + h), color, glow);
  for (let d = 0; d < decks; d++) {
    const z = (d - (decks - 1) / 2) * 3;
    rect(bed, 0, z, half, 1.05, paint.recess);
    for (let i = 0; i < across; i++)
      if (roll() < lit) rect(glass, (i + 0.5) * pitch - half, z, pitch * 0.29, 0.7, tint, roll() > 0.75 ? 1 : 1.5);
  }
}

/** An outline seen from above, so far ahead and so far to port, with its four
 * corners cut off. */
export const cornered = (a: number, b: number, cut: number): P2[] => [
  [a, b - cut],
  [a - cut, b],
  [cut - a, b],
  [-a, b - cut],
  [-a, cut - b],
  [cut - a, -b],
  [a - cut, -b],
  [a, cut - b],
];
/** Armor all round the wall of an outline: plates side by side, near a given
 * length each. `each` gives the paint of one, or nothing where one is gone. */
export function skirt(
  y: Yard,
  outline: P2[],
  [low, high]: [low: number, high: number],
  long: number,
  thick: number,
  each: (wall: number) => number | undefined,
  gap = 0.4,
) {
  outline.forEach(([a, b], wall) => {
    const [c, d] = outline[(wall + 1) % outline.length],
      size = Math.hypot(c - a, d - b),
      out: Vec3 = [(d - b) / size, (a - c) / size, 0],
      n = Math.max(1, Math.round(size / long));
    for (let i = 0; i < n; i++) {
      const tint = each(wall),
        t = (i + 0.5) / n;
      if (tint === undefined) continue;
      // A station is counted from the bow, and half the length lies ahead.
      const at = upon(y, 200 / y.k - (a + (c - a) * t), b + (d - b) * t, (low + high) / 2, out);
      panel(y, at, size / n - gap, high - low - gap, [-0.3, thick], tint, { bevel: thick * 0.4 });
    }
  });
}
