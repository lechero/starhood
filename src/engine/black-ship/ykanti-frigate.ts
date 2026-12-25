import { spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, yard, type Cut } from '../new-species/craft-kit';
import { bed, decks, feather, glazed, jet, line, other, paint, pinion, pod } from './ykanti-kit';

// The Ykanti frigate, 280 m, in metres: one long neck, a slim body, a violet
// pod on each side and a tail of three feathers. She guards the freighters.
const trunk: Cut[] = [
  [0, 0.1, -0.9, -1.1, -1, 2, 0],
  [6, 1.1, 0.4, -2.4, -1, 2, 0],
  [30, 2.7, 2.9, -4.2, -0.7, 2.1, 0],
  [70, 4.4, 5.2, -6, -0.4, 2.2, 0],
  [104, 7.2, 7.6, -8, -0.2, 2.2, 0],
  [134, 15, 11.6, -11.6, 0, 2.3, 0],
  [170, 19.4, 13.4, -13.4, 0, 2.4, 0],
  [206, 17.6, 12.8, -12.8, 0, 2.3, 0],
  [240, 12, 10.4, -10.4, 0, 2.1, 0],
  [262, 9.4, 9.2, -9.2, 0, 2, 0],
];
/** A flat deck on her back and one under her keel, for the guns and the cells. */
const deck = (from: number, to: number, z0: number, z1: number): Cut[] => {
  const top = Math.max(z0, z1),
    foot = Math.min(z0, z1),
    up = z1 > z0;
  const cut = (s: number, half: number, less: number): Cut => [s, half, up ? top - less : top, up ? foot : foot + less, (top + foot) / 2, 6, 0]; // prettier-ignore
  const nose = [cut(from, 1.5, 6), cut(from + 5, 6.5, 2.6), cut(from + 10, 9.6, 0.9), cut(from + 16, 11.4, 0)];
  const tail = nose.map(([s, ...rest]): Cut => [from + to - s, ...rest]).reverse();
  return [...nose, ...tail];
};

export function geometry() {
  const y = yard(280),
    hull = body(y, trunk);
  glazed(y, hull, { step: 7, n: 40, tip: [11, paint.red], ends: true });

  // ── The neck ──
  // Six feathers on each side, each a little longer than the one before.
  for (const [i, s] of spread(6, 16, 92).entries()) {
    const span = (u: number): [number, number] => {
      const slim = 0.055 * Math.sin(Math.PI * (0.06 + 0.94 * u)) ** 0.7;
      return [0.1 - slim, 0.1 + slim];
    };
    feather(y, hull, [s, s + 13 + i], span, { rows: 6, across: 2, width: 0.45 });
    feather(y, hull, [s, s + 13 + i], (u) => other(span(u)), { rows: 6, across: 2, width: 0.45 });
  }
  line(y, hull, [12, 122], 0.25, 0.5, { rows: 18 });

  // ── The body ──
  const back = body(y, deck(114, 230, 6, 15.2)),
    sole = body(y, deck(114, 240, -6, -15));
  glazed(y, back, { step: 8, n: 32, coats: [[0, paint.white]] });
  glazed(y, sole, { step: 8, n: 32, coats: [[0, paint.metal]] });
  for (const turn of [0.09, 0.41]) line(y, back, [125, 221], turn, 0.5, { rows: 10 });
  for (const turn of [0.59, 0.91]) line(y, sole, [127, 231], turn, 0.5, { rows: 10 });
  // Four rows of feathers cover each flank, the first row over the second.
  for (let r = 0; r < 4; r++)
    for (const [c, tint] of [paint.blue, paint.blue, paint.deep].entries()) {
      const s = 128 + 26 * r + 7 * c,
        t = 0.062 + 0.045 * c;
      const span = (u: number): [number, number] => {
        const slim = 0.024 * Math.min(1, Math.sin(Math.PI * (0.05 + 0.95 * u)) ** 0.7 * 1.1);
        return [t - slim, t + slim];
      };
      const o = { rows: 6, across: 3, width: 0.55, tint, high: 0.2 + 0.2 * (3 - r) };
      feather(y, hull, [s, s + 34], span, o);
      feather(y, hull, [s, s + 34], (u) => other(span(u)), o);
    }
  // Six decks of 2 m, three above the gold line and three below.
  decks(y, hull, [112, 256], [1.3, 3.3, 5.3], { pitch: 2.1, size: [1.1, 0.8], seed: 'ykanti frigate' });
  decks(y, hull, [128, 250], [-1.5, -3.5, -5.5], { pitch: 2.1, size: [1.1, 0.8], seed: 'ykanti frigate keel', dark: 0.35 }); // prettier-ignore

  for (const side of sides) {
    // ── The pods ──
    pod(y, [172, side * 33.4, 0], 14, { long: 1.45, n: 30 });
    const arm = body(
      y,
      [
        [146, 0.3, 0.2, -0.2, 0, 2, 0],
        [156, 8, 5, -5, 0, 2.2, 0],
        [186, 9.4, 5.6, -5.6, 0, 2.2, 0],
        [212, 0.3, 0.2, -0.2, 0, 2, 0],
      ],
      side * 21,
    );
    glazed(y, arm, { step: 5, n: 24 });
    // The tail: one feather on each side, and the third stands upright.
    pinion(y, [226, side * 6, 6.5], [277, side * 31, 24], 17, [0, side * -0.55, 0.84], { thick: 2, step: 7, bow: [0, side * -3, -3] }); // prettier-ignore
    // Two short ones steady her keel.
    pinion(y, [222, side * 12, -4], [262, side * 30, -9], 11, [0, side * 0.3, 0.95], { thick: 1.4, step: 9, under: paint.keel }); // prettier-ignore
  }
  pinion(y, [224, 0, 9], [277, 0, 38.6], 19, [0, 1, 0], { thick: 2.2, step: 7, bow: [3, 0, -2], tip: [0.94, paint.red] }); // prettier-ignore

  // ── The engines: three round one middle ──
  for (const a of [0.5, 0.5 + 4 / 6, 0.5 + 8 / 6])
    jet(y, [280, 4.6 * Math.cos(a * Math.PI), 4.6 * Math.sin(a * Math.PI)], 3.75, 20, { n: 26 });

  // Beds for the small lasers.
  for (const [s, turn] of small)
    for (const at of [turn, turn < 0.5 ? 0.5 - turn : 1.5 - turn]) bed(y, hull.spot(s, at), 2.7, 0.9);
  return y.done();
}
/** Where the small lasers stand: station and turn. */
const small = [
  [112, 0.2],
  [250, 0.045],
  [112, 0.7],
  [246, 0.68],
];
