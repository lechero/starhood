import type { Vec3 } from '../../lib/astro/kepler';
import { rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, yard, type Cut } from '../new-species/craft-kit';
import { bed, decks, feather, glazed, jet, line, other, paint, pinion, pod } from './ykanti-kit';

// The Ykanti freighter, 350 m, in metres: a short neck, a round head where
// the crew lives, and a long thin beam with six eggs for cargo in two rows.
// A crane can lift each egg off its two arms.
const head: Cut[] = [
  [0, 0.1, -1.9, -2.1, -2, 2, 0],
  [6, 1.7, 0.2, -4, -2, 2, 0],
  [24, 4.4, 4.4, -7.6, -1.6, 2.1, 0],
  [44, 8, 8.4, -11, -0.8, 2.2, 0],
  [66, 17, 15.4, -16.6, 0, 2.3, 0],
  [88, 22.4, 18.4, -19, 0, 2.4, 0],
  [106, 19, 16, -16.4, 0, 2.3, 0],
  [120, 11, 10.4, -10.4, 0, 2.1, 0],
  [130, 7, 7, -7, 0, 2, 0],
  [296, 7, 7, -7, 0, 2, 0],
  [304, 9, 9, -9, 0, 2, 0],
  [316, 16.4, 15, -15, 0, 2.2, 0],
  [328, 17.6, 15.8, -15.8, 0, 2.2, 0],
  [340, 14, 13.4, -13.4, 0, 2.1, 0],
];
/** Where the eggs hang: the station of the middle of each, and its axis and size. */
const eggs = spread(3, 156, 270),
  ASIDE = 30.2,
  ROUND = 24.6,
  LONG = 1.14;

export function geometry() {
  const y = yard(350),
    hull = body(y, head);
  glazed(y, hull, { step: 7, n: 40, tip: [11, paint.red], ends: true });
  line(y, hull, [12, 122], 0.25, 0.6, { rows: 16 });

  // ── The head ──
  const leaf = (t: number, wide: number) => (u: number): [number, number] => {
    const slim = wide * Math.min(1, Math.sin(Math.PI * (0.05 + 0.95 * u)) ** 0.7 * 1.1);
    return [t - slim, t + slim];
  }; // prettier-ignore
  for (let r = 0; r < 3; r++)
    for (const [c, tint] of [paint.blue, paint.blue, paint.deep].entries()) {
      const s = 56 + 16 * r + 5 * c,
        span = leaf(0.065 + 0.05 * c, 0.027),
        o = { rows: 6, across: 3, width: 0.6, tint, high: 0.22 + 0.24 * (2 - r) };
      feather(y, hull, [s, s + 24], span, o);
      feather(y, hull, [s, s + 24], (u) => other(span(u)), o);
    }
  decks(y, hull, [40, 122], [1.4, 3.4, 5.4], { pitch: 2.1, size: [1.1, 0.8], seed: 'ykanti freighter' });
  decks(y, hull, [54, 118], [-1.6, -3.6, -5.6], { pitch: 2.1, size: [1.1, 0.8], seed: 'ykanti freighter keel', dark: 0.3 }); // prettier-ignore

  // ── The beam ──
  for (const turn of [0, 0.125, 0.25, 0.375, 0.5]) line(y, hull, [128, 298], turn, 0.7, { rows: 6 });
  for (const s of spread(12, 134, 292)) feather(y, hull, [s - 1.3, s + 1.3], [0, 1], { tint: paint.dove, rows: 1, across: 20, width: 0.5, high: 0.5 }); // prettier-ignore

  for (const side of sides) {
    for (const [i, s] of eggs.entries()) {
      pod(y, [s, side * ASIDE, 0], ROUND, { long: LONG, n: 30, glow: 0, glass: i % 2 ? paint.deep : paint.blue });
      // A saddle on top of the egg, where the cargo is loaded, and two arms that hold her.
      const hatch = body(
        y,
        [
          [s - 25, 10, 24.4, 10, 14, 4, 0],
          [s - 23.6, 13.4, 25.6, 10, 14, 6, 0],
          [s + 23.6, 13.4, 25.6, 10, 14, 6, 0],
          [s + 25, 10, 24.4, 10, 14, 4, 0],
        ],
        side * ASIDE,
      );
      glazed(y, hatch, { step: 12, n: 32, coats: [[0, paint.dove]], ends: true });
      for (const turn of [0.085, 0.415]) line(y, hatch, [s - 23, s + 23], turn, 0.5, { rows: 3 });
      for (const e of [-13, 13]) {
        const at = (v: number, z: number): Vec3 => [y.x(s + e), side * v, z];
        for (const z of [-4.4, 4.4]) rod(y.pen, at(4, z), at(11, z * 1.5), 1.15, paint.metal, { n: 8 });
        rod(y.pen, at(9.4, -7.6), at(9.4, 7.6), 1.5, paint.gold, { n: 8 });
      }
    }
    // Violet pods sit beside the engines, as on every ship of theirs.
    pod(y, [322, side * 21, 0], 8.6, { long: 1.5, n: 24 });
    pinion(y, [312, side * 10, 9], [343, side * 34, 34], 15, [0, side * -0.62, 0.78], { thick: 1.8, step: 7, bow: [0, side * -3, -3] }); // prettier-ignore
    pinion(y, [314, side * 8, -10], [341, side * 22, -34], 12, [0, side * 0.7, 0.7], { thick: 1.6, step: 8, face: paint.keel, vane: paint.metal }); // prettier-ignore
  }
  pinion(y, [308, 0, 12], [344, 0, 50], 17, [0, 1, 0], { thick: 2, step: 7, bow: [3, 0, -2], tip: [0.94, paint.red] });
  pinion(y, [310, 0, -12], [341, 0, -37], 13, [0, 1, 0], { thick: 1.6, step: 8, face: paint.keel, vane: paint.metal });

  // ── The engines: six in a ring ──
  for (const a of spread(6, 0, 300)) {
    const turn = (a * Math.PI) / 180;
    jet(y, [350, 8.2 * Math.cos(turn), 8.2 * Math.sin(turn)], 3.7, 16, { n: 20 });
  }
  bed(y, hull.spot(84, 0.25), 7, 1);
  bed(y, hull.spot(84, 0.75), 3, 1);
  bed(y, hull.spot(46, 0.25), 3, 0.9);
  return y.done();
}
