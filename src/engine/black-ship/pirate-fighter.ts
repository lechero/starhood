import { pick, random } from '../../lib/world/random';
import { extrude, rod } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard } from '../new-species/craft-kit';
import {
  box, burner, clad, CROWN, eye, face, KEEL, level, paint, plated, plumbing, PORT, raised, scatter, scrawl, slab, STARBOARD, tank, warned, type Row,
} from './pirate-kit'; // prettier-ignore

// The pirate fighter, 18 m, in metres. Under the plates is a civil defense
// fighter that somebody missed. The seed chooses one of three sets of plates,
// their places, the word and the junk, so no two of a pack are the same.
const trunk: Row[] = [
  [0.14, 0, 0.75, 0.3, -0.7, 0.3, 0.3],
  [1.3, 0, 1.2, 0.62, -0.95, 0.4, 0.4],
  [5.4, 0, 1.9, 1.2, -1.3, 0.6, 0.65],
  [9, 0, 2.4, 1.5, -1.45, 0.75, 0.8],
  [13.6, 0, 2.6, 1.4, -1.4, 0.75, 0.75],
  [16, 0, 2.45, 1.15, -1.2, 0.7, 0.65],
];
/** Three sets of plates: rust, olive, and whatever was left in the yard. */
const sets = [
  [paint.rust, paint.rust, paint.ember, paint.tar, paint.sand],
  [paint.olive, paint.moss, paint.rust, paint.tar, paint.ash],
  [paint.ash, paint.sand, paint.ember, paint.oil, paint.chalk],
];
const words = ['ZUGG', 'BLORP', 'WOBBO', 'SNORB', 'GLUMF', 'FNARP'];

export function geometry(seed = 'snorb') {
  const y = yard(18),
    { x, pen } = y,
    roll = random(seed),
    tints = pick(roll, sets),
    hull = box(y, trunk);
  plated(y, hull, { seed, size: [1.7, 1], thick: 0.09, tints });

  // ── The wings: one of them is older than the other ──
  for (const side of sides) {
    const wide = side > 0 ? 1.7 : 1.62;
    const form = box(y, [
      [6.6, side * 2.9, 0.9, 0.12, -0.3, 0.2, 0.12],
      [9.2, side * (5.6 - wide), wide, 0.26, -0.36, 0.3, 0.2],
      [14.4, side * (5.6 - wide), wide, 0.24, -0.34, 0.3, 0.2],
      [15.6, side * (5.6 - wide - 0.1), wide - 0.1, 0.14, -0.26, 0.2, 0.12],
    ]);
    plated(y, form, { seed: `${seed} wing ${side}`, size: [1.5, 0.95], thick: 0.08, tints: side > 0 ? tints : pick(roll, sets) }); // prettier-ignore
    warned(y, form.on(9.6, KEEL, side > 0 ? 0.32 : 0.68), 1.6, 0.34, 0.12);
    warned(y, form.on(9.6, CROWN, side > 0 ? 0.2 : 0.8), 2.4, 0.3, 0.13);
    // The box the gun sits in, at the root of the wing.
    slab(y, level(y, 8.4, side * 3.42, 0.1), [-0.75, 1.6], [-0.34, 0.34], [0, 0.34], paint.steel);
    plumbing(y, form, { seed: `${seed} pipe ${side}`, count: 2, span: [9.4, 14.2], on: [CROWN], r: 0.055, lift: 0.08 });

    // ── The engines ──
    burner(y, [12.4, 18], [side * 1.3, 0.05], side > 0 ? 1.02 : 0.96, { fire: paint.engine, cowl: side > 0 ? paint.tar : paint.rust, n: 22 }); // prettier-ignore

    // ── The fins: never two of one height ──
    const tall = side > 0 ? 2.95 : 2.3;
    const outline = [[x(12.6), 1], [x(16.6), 0.9], [x(17.2), tall], [x(15.5), tall]]; // prettier-ignore
    const v = side * 2.05;
    extrude(pen, 'y', outline, [v - 0.09, v + 0.09], paint.hollow);
    for (const out of sides)
      clad(y, face([[x(12.7), v + out * 0.1, 1.05], [x(16.55), v + out * 0.1, 0.95]], [[x(15.5), v + out * 0.1, tall - 0.04], [x(17.1), v + out * 0.1, tall - 0.04]], [x(15), v, 1.5]), { seed: `${seed} fin ${side} ${out}`, size: [1.1, 0.7], thick: 0.06, tints }); // prettier-ignore
  }

  // ── The cabin: an armored slit ──
  const cabin = box(
    y,
    [
      [4.6, 0.1, 0.62, 1.25, 0.8, 0.12, 0.1],
      [5.5, 0.1, 0.78, 1.95, 0.8, 0.2, 0.2],
      [7.2, 0.1, 0.74, 2.02, 0.9, 0.2, 0.2],
      [8.4, 0.1, 0.6, 1.5, 0.9, 0.15, 0.12],
    ],
    0.1,
  );
  plated(y, cabin, { seed: `${seed} cabin`, size: [0.9, 0.7], thick: 0.06, tints, holes: 0, mended: 0.2 });
  const slope = cabin.on(5.06, CROWN, 0.5);
  slab(y, slope, [-0.3, 0.22], [-0.44, 0.44], [0, 0.1], paint.oil);
  for (const [b, w] of [[-0.27, 0.2], [0.02, 0.17], [0.28, 0.13]]) slab(y, slope, [-0.2, 0.14], [b - w / 2 - 0.03, b + w / 2], [0.1, 0.13], paint.engine, 0.5); // prettier-ignore

  // Small blue lamps on the nose, like the eyes of a spider.
  for (const [s, v, r] of [
    [0.8, 0.22, 0.12],
    [0.75, 0.62, 0.1],
    [1.08, 0.82, 0.08],
    [1.2, 0.4, 0.07],
    [1.15, 0.08, 0.085],
    [1.27, 0.62, 0.06],
  ])
    // prettier-ignore
    eye(y, raised(hull.on(s, CROWN, v), 0.1), r, paint.engine);
  // A bar to push with. It is the first thing that hits.
  slab(y, level(y, 0, 0, -0.42), [0, 0.3], [-0.85, 0.85], [0, 0.22], paint.warning);
  for (const side of sides) slab(y, level(y, 0.12, side * 0.55, -0.6), [0, 0.5], [-0.07, 0.07], [0, 0.5], paint.steel);

  // ── What was welded on ──
  tank(y, [9.4, 13], [0.62, 1.72], 0.36, paint.sand);
  tank(y, [10, 12.4], [-0.5, 1.64], 0.24, paint.ember, 10);
  for (const [v, r] of [
    [0.25, 0.07],
    [0.5, 0.09],
    [0.72, 0.06],
  ]) {
    // prettier-ignore
    const [a, b] = [hull.on(5.6, PORT, v), hull.on(8.8, PORT, v)];
    rod(pen, a(0, 0, 0.14), b(0, 0, 0.14), r, paint.bare, { n: 6 });
  }
  plumbing(y, hull, { seed: `${seed} pipes`, count: 5, span: [2, 12], on: [1, 3, KEEL, 5, 7], r: 0.07, lift: 0.08 });
  const free = (s: number, side: number, v: number) => !((side === CROWN || side === KEEL) && Math.abs(v - 0.5) < 0.3 && s > 8.4 && s < 12.6); // prettier-ignore
  scatter(y, hull, { seed: `${seed} junk`, count: 46, span: [2, 12.4], size: [0.12, 0.3], on: [1, CROWN, 3, STARBOARD, 5, KEEL, 7], tints, lift: 0.08, clear: free }); // prettier-ignore
  const word = pick(roll, words);
  scrawl(y, word, hull.on(6.9, STARBOARD, 0.5), 0.72, { lift: 0.17 });
  scrawl(y, pick(roll, words), hull.on(3.4, PORT, 0.5), 0.52, { way: -1, lift: 0.17, tint: paint.warning });
  return y.done();
}
