import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { body, lay, lid, moved, panel, upright, wing, yard, type Cut, type Rib } from '../new-species/craft-kit';
import { bell, digits, engine, flat, lamp as round, shingle } from './civil-kit';
import { about } from './craft-kit';
import { crest, lamp, navy, paint } from './navy-kit';

// The Seagull Mark I, 15 m: the smallest fighter of the Navy and the only one
// with a friendly face. A drop with a brass beak on two gull wings, black at
// the tips, and two round engines one above the other. Everything is in metres.
const WHITE = 0xe3e5e0,
  { pale, gray, shade, blue, brass } = paint,
  FIRE = { drive: paint.engine, core: paint.core, shell: shade, lip: pale, burnt: gray };

const drop: Cut[] = [
  [0, 0.12, 0.06, -0.2, -0.07, 2, 0],
  [0.12, 0.27, 0.19, -0.33, -0.07, 2, 0],
  [0.5, 0.52, 0.42, -0.56, -0.08, 2, 0],
  [1.4, 0.82, 0.74, -0.84, -0.08, 2.1, 0],
  [3, 1.05, 1.04, -1.02, -0.06, 2.2, 0],
  [5, 1.12, 1.16, -1.08, -0.04, 2.3, 0],
  [8, 1.02, 1.22, -1.04, 0, 2.3, 0],
  [11, 0.72, 1.24, -0.94, 0.1, 2.2, 0],
  [12.7, 0.5, 1.2, -0.84, 0.2, 2.1, 0],
];
/** The two engines: height, radius and first station. */
const LOW = { z: -0.46, r: 0.6, s: 8.6 },
  HIGH = { z: 0.88, r: 0.66, s: 7.6 };

export function geometry() {
  const y = yard(15);
  const hull = body(y, drop);
  lay(
    y,
    hull,
    (s, turn) => {
      if (s < 0.5) return brass;
      if (turn > 0.56 && turn < 0.94) return gray;
      return turn > 0.02 && turn < 0.48 ? WHITE : pale;
    },
    { seams: [0.5, 2.2, 5.6, 8.4, 10.8], seam: 0.025, n: 40, step: 0.5, bow: brass, tail: shade },
  );
  // The hood is a shell of the same drop. Two round cameras look out of it.
  shingle(y, hull, [1.7, 4.9], (u) => [0.12 + 0.03 * (1 - u), 0.38 - 0.03 * (1 - u)], 0.05, WHITE, shade, { rows: 7 });
  shingle(y, hull, [5, 7.4], [0.16, 0.34], 0.04, pale, shade, { rows: 4 });
  for (const side of sides) {
    const eye = hull.spot(1.42, side > 0 ? 0.13 : 0.37, 0);
    round(y, eye, 0.13, paint.engine, 1.7);
    for (const s of [2.6, 3.6]) lamp(y, hull.spot(s, side > 0 ? 0.07 : 0.43, 0.01), 0.1, paint.engine);
    // A thin brass line from the beak to the wing.
    shingle(y, hull, [0.7, 4.4], side > 0 ? [-0.012, 0.002] : [0.498, 0.512], 0.02, brass, brass, { rows: 8 });
  }

  // The engines grow out of her back, the upper one longer than the lower.
  for (const { z, r, s } of [LOW, HIGH]) {
    engine(y, [s, 15], 0, z, r, s === HIGH.s ? WHITE : pale, { ...FIRE, band: blue, nose: shade, n: 28 });
    // A ring of light in the lip.
    y.m.lathe(y.x(15), 0, z, [[r * 0.85, -0.001], [r * 0.81, 0.04]], paint.engine, 1.5, 'x', 28); // prettier-ignore
  }
  crest(y, hull.spot(6.1, 0.25, 0.045), 0.8, navy);
  // The plate that ties one engine to the other.
  y.m.box(y.x(12.3), 0, 0.22, 3.4, 0.5, 0.9, shade);
  // Cooling slots before the upper engine.
  for (const s of [7.3, 7.55, 7.8]) panel(y, hull.spot(s, 0.25, 0), 0.1, 0.7, [-0.05, 0.06], paint.recess);

  for (const side of sides) {
    // A gull's wing: up from the shoulder, down again to the tip.
    const sail: Rib[] = [
      [0, 4.1, 11.1, 0.66, side * 0.7, -0.2],
      [1.1, 5.1, 10.7, 0.5, side * 1.8, 0.02],
      [3, 6.3, 12.4, 0.36, side * 3.7, 0.34],
      [3.6, 6.7, 12.9, 0.32, side * 4.3, 0.36],
      [5.2, 8.6, 12.1, 0.2, side * 5.9, 0.16],
      [6.4, 10.4, 11.9, 0.09, side * 7.1, -0.14],
      [6.66, 10.95, 11.7, 0.03, side * 7.36, -0.22],
    ];
    wing(
      y,
      sail,
      [0, 0, 1],
      (out, c, top) => {
        if (out > 5.55) return blue;
        if (!top) return gray;
        if (c < 0.05) return pale;
        return c > 0.76 && out > 1.2 ? pale : WHITE;
      },
      { step: 0.5, seams: [1.2, 3.3, 5.55], seam: 0.025 },
    );
    // The points of a wing: its height is read off the ribs above.
    const over = (s: number, v: number, z: number, out: Vec3) => upright(y, s, side * v, z, out);
    digits(
      y,
      '08',
      0.62,
      about(flat(y, upright(y, 9.4, side * 5.06, 0.49, [0.03, 0.09 * side, 0.99]), 0.03), side),
      blue,
    );
    lamp(y, over(9.1, 5.35, 0.36, [0, 0.13 * side, 0.99]), 0.1, paint.engine);
    panel(y, over(11.35, 7.34, -0.215, [0, 0, 1]), 0.4, 0.09, [-0.05, 0.06], side > 0 ? paint.warn : 0x4dff9a, {
      glow: 1.6,
    });
    // A prong at the wing root, with the gun in its open end.
    const prong = body(
      y,
      [
        [2.75, 0.3, 0.12, -0.44, -0.16, 2.6, 0],
        [3, 0.35, 0.17, -0.49, -0.16, 2.6, 0],
        [5, 0.38, 0.2, -0.52, -0.16, 2.6, 0],
        [8.4, 0.3, 0.12, -0.44, -0.16, 2.4, 0],
        [9.6, 0.1, -0.06, -0.26, -0.16, 2, 0],
      ],
      side * 1.62,
    );
    lay(y, prong, (s, turn) => (s < 3 ? blue : turn > 0.52 && turn < 0.98 ? gray : WHITE), {
      n: 22,
      step: 0.7,
      seams: [3, 5.2],
      seam: 0.025,
      tail: gray,
    });
    lid(
      y.m,
      Array.from({ length: 22 }, (_, i): Vec3 => prong.point(2.78, i / 22)),
      paint.recess,
    );
    // Small round jets at the tail, one on each side of the engines.
    bell(y, 13.1, side * 0.62, 0.22, 0.13, 0.3, { ...FIRE, n: 14 });
    // The door of a wheel, with its two hinges.
    const door = upright(y, 7, side * 0.5, -0.99, [0, side * 0.32, -0.947]);
    panel(y, door, 1.5, 0.46, [-0.08, 0.03], shade, { round: 0.1 });
    for (const f of [-0.5, 0.5]) panel(y, moved(y, door, f, 0.23), 0.16, 0.08, [0, 0.05], brass);
  }
  // The post that a hangar arm holds her by.
  panel(y, upright(y, 8.05, 0, -1.03, [0, 0, -1]), 0.9, 0.3, [-0.1, 0.04], brass, { round: 0.1 });
  return y.done();
}
