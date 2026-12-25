import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { body as smooth, lay as skin, moved, panel, upright, yard } from '../new-species/craft-kit';
import { keeled, ridged } from './craft-kit';
import { crest, engines, hull, lamp, lay, navy, paint, plate, plating, sail, type Coat } from './navy-kit';

// The Vulture Mark I, 22 m. She waits beside her station and never flies far,
// so she gave up fuel for a second magazine, and it made her a hunchback. A
// long dart of a nose, wings swept like a swallow's tail, nearly black, with
// a string of tiny blue lamps along every edge. Everything is in metres.
const night: Coat = { ...navy, plates: [0x14171c, 0x1b2027, 0x1f242c, 0x171b21, 0x1b2027, 0x1d2b3e], band: 0x1d2b3e };
const [UNDER, OVER, LIGHT, , , BLUE] = night.plates;

const body = [
  [0, 0.04, -0.34, 0.08, -0.24, 0.04, -0.14],
  [1.5, 0.13, -0.58, 0.3, -0.27, 0.13, 0.04],
  [5, 0.34, -0.98, 0.74, -0.26, 0.32, 0.46],
  [8.5, 0.62, -1.4, 1.24, -0.18, 0.62, 0.9],
  [12, 1.15, -1.8, 2.15, -0.02, 1.2, 1.15],
  [16, 1.3, -1.8, 2.5, 0.06, 1.5, 1.2],
  [19, 1.1, -1.1, 2.3, 0.2, 1.5, 1.05],
];
const hood = [
  [4.3, 0.26, 0.08, 0.5],
  [5.8, 0.6, 0.3, 1.06],
  [7.6, 0.8, 0.48, 1.5],
  [9.4, 0.84, 0.5, 1.6],
];
// The hump: the second magazine under one long lid.
const hump = [
  [8, 0.6, 0.3, 1.3],
  [9.8, 1.02, 0.62, 2.08],
  [11.4, 1.24, 0.82, 2.46],
  [16, 1.24, 0.82, 2.46],
  [19.2, 0.7, 0.36, 1.5],
];
const swallow: [number, number, number, number, number][] = [
  [1.1, 8.4, 17.6, 0.95, 0.02],
  [3.1, 11, 17.2, 0.74, 0],
  [6.4, 15.3, 20.6, 0.4, -0.16],
  [8.3, 18, 22, 0.18, -0.4],
  [9.4, 19.9, 21.7, 0.05, -0.6],
];
const ENGINE = 1.62;

export function geometry() {
  const y = yard(22);
  const at = (s: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, v, z, out);
  const scales = { gap: 0.05, lift: [0.014, 0.055] as [number, number], corner: 0.16 };

  const shell = hull(y, body, keeled, true);
  lay(shell, UNDER, { bow: OVER, tail: paint.recess });
  plating(shell, night, { ...scales, seed: 'vulture back', courses: [[2.03, 2.97]], from: 0.9, long: 2.4 });
  plating(shell, night, { ...scales, seed: 'vulture flank', courses: [[1.03, 1.97]], from: 0.9, long: 2.6 });
  plating(shell, night, { ...scales, seed: 'vulture keel', courses: [[-0.98, 0.98]], from: 0.9, long: [3.4, 6.6, 9.8, 14.2, 17] }); // prettier-ignore
  plating(shell, night, { ...scales, seed: 'vulture nose', courses: [[3.03, 4.97]], from: 0.9, to: 4.5, long: [2.6] });

  // The closed hood, and the hump behind it.
  const cover = hull(y, hood, ridged(), true);
  lay(cover, paint.recess);
  for (const [a0, a1, tint] of [
    [4.4, 6.2, BLUE],
    [6.14, 8.2, LIGHT],
  ]) {
    plate(cover, { a: [a0, a1], t: [3.03, 4.97], lift: [0.015, 0.06], tint, corner: 0.12 });
    plate(cover, { a: [a0, a1], t: [2.03, 2.97], lift: [0.015, 0.06], tint: OVER, corner: 0.12 });
  }
  const back = hull(y, hump, ridged(0.5), true);
  lay(back, UNDER, { tail: paint.recess });
  plating(back, night, { ...scales, seed: 'vulture hump', courses: [[2.04, 2.96]], long: [9.8, 11.4, 13, 14.6, 16, 17.6] }); // prettier-ignore
  for (const [a0, a1] of [
    [8.1, 9.8],
    [9.74, 11.4],
    [16, 17.6],
    [17.54, 19.1],
  ])
    plate(back, { a: [a0, a1], t: [3.04, 4.96], lift: [0.015, 0.06], tint: a0 < 9 ? BLUE : OVER, corner: 0.12 });
  // Six doors, one over each round that waits inside.
  for (const side of sides)
    for (const s of [12.2, 13.7, 15.2]) {
      const door = at(s, side * 0.4, 2.46);
      panel(y, door, 1.36, 0.7, [-0.05, 0.04], LIGHT, { round: 0.1 });
      panel(y, door, 0.7, 0.05, [0, 0.055], paint.recess);
      lamp(y, moved(y, door, 0.54, 0, 0.04), 0.08, paint.engine);
    }

  const sheet = sail(y, swallow);
  lay(sheet, UNDER);
  const lap = { ...scales, from: 2.2, to: 8.2, long: [3.4, 4.7, 5.9, 7.1] };
  plating(sheet, night, { ...lap, seed: 'vulture wing', courses: [[1.02, 1.48], [1.52, 1.98]] }); // prettier-ignore
  plating(sheet, night, { ...lap, seed: 'vulture under wing', courses: [[5.03, 5.97]] });
  for (const [a0, a1] of [
    [2.2, 4],
    [3.95, 6.2],
    [6.15, 8.2],
  ]) {
    plate(sheet, { a: [a0, a1], t: [0.1, 0.97], lift: [0.012, 0.045], tint: a0 > 6 ? BLUE : OVER, corner: 0.08 });
    plate(sheet, { a: [a0, a1], t: [6.03, 6.9], lift: [0.012, 0.045], tint: UNDER, corner: 0.08 });
    plate(sheet, { a: [a0, a1], t: [2.06, 2.94], lift: [0.012, 0.04], tint: a0 < 3 ? OVER : LIGHT, corner: 0.12 });
    plate(sheet, { a: [a0, a1], t: [4.06, 4.94], lift: [0.012, 0.04], tint: UNDER, corner: 0.12 });
  }
  for (const t of [0, 1, 2]) plate(sheet, { a: [8.3, 9.3], t: [t + 0.06, t + 0.94], lift: [0.012, 0.02], tint: BLUE });

  for (const side of sides) {
    // The lamps along the edges: nose, hump, wing and the notch behind.
    for (let i = 0; i < 9; i++) lamp(y, shell.spot(1.3 + i * 0.82, 1.99, 0.045, side), 0.075, paint.engine);
    for (let i = 0; i < 7; i++) lamp(y, back.spot(9.4 + i * 1.3, 2.98, 0.05, side), 0.075, paint.engine);
    for (let i = 0; i < 11; i++) lamp(y, sheet.spot(2.7 + i * 0.6, 0.9, 0.045, side), 0.085, paint.engine);
    for (let i = 0; i < 8; i++) lamp(y, sheet.spot(3.6 + i * 0.62, 2.8, 0.04, side), 0.075, paint.engine);
    for (const s of [6.6, 7.7]) lamp(y, cover.spot(s, 2.55, 0.05, side), 0.11, paint.engine);
    crest(y, sheet.spot(4.5, 1.5, 0.055, side), 1, night);

    // The housing of an engine, square at the shoulders.
    const pod = smooth(
      y,
      [
        [11.6, 0.36, 1.06, 0.5, 0.7, 3, 0],
        [13, 0.86, 1.46, -0.2, 0.52, 3.4, 0],
        [15, 1.02, 1.62, -0.44, 0.5, 3.6, 0],
        [18.6, 1.02, 1.58, -0.48, 0.5, 3, 0],
      ],
      side * ENGINE,
    );
    skin(y, pod, (s, turn) => (s < 13 ? UNDER : s > 16 ? BLUE : turn < 0.5 ? LIGHT : OVER), {
      n: 24,
      step: 0.7,
      seams: [13, 14.5, 16, 17.5],
      seam: 0.03,
      bow: paint.recess,
      tail: paint.recess,
    });

    // Two guns on each side: one in the cheek and one in the shoulder of the wing.
    for (const [s, v, z] of [
      [6.6, 0.98, -0.66],
      [10.3, 2.5, -0.3],
    ]) {
      const cheek = smooth(
        y,
        [
          [s - 0.6, 0.3, z + 0.3, z - 0.3, z, 3.4, 0],
          [s - 0.3, 0.38, z + 0.38, z - 0.38, z, 3.4, 0],
          [s + 1.8, 0.4, z + 0.4, z - 0.42, z, 3.4, 0],
          [s + 3.2, 0.2, z + 0.2, z - 0.2, z, 3, 0],
        ],
        side * v,
      );
      skin(y, cheek, (a) => (a < s - 0.3 ? BLUE : OVER), { n: 16, step: 1.4, bow: paint.recess, tail: OVER });
    }
    // Leg doors, and the hatch that the magazine is filled through.
    for (const [s, v, long] of [
      [7.4, 0.3, 1.8],
      [17.2, 0.72, 1.7],
    ])
      panel(y, shell.spot(s, v / (s > 10 ? 1.2 : 0.55), 0.05, side), long, 0.4, [-0.05, 0.04], LIGHT, { round: 0.08 });
    const jet = shell.spot(3.4, 2.5, 0.05, side);
    panel(y, jet, 0.7, 0.2, [-0.05, 0.03], paint.recess, { round: 0.05 });
    panel(y, jet, 0.5, 0.08, [0, 0.045], paint.engine, { glow: 1.1 });
  }

  engines(y, sides.map((side) => ({ s: 20.7, y: side * ENGINE, z: 0.54, r: 0.88, long: 2.4 })), { ...night, trim: paint.gray }); // prettier-ignore
  return y.done();
}
