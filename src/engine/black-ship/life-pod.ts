import type { Vec3 } from '../../lib/astro/kepler';
import { drum, pipe, rod } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, moved, panel, upon, yard } from '../new-species/craft-kit';
import { band, bell, digits, disc, flat, lamp, paint, shingle } from './civil-kit';

// The life pod of the Navy, 5 m: round and orange, so that it is easy to
// find. It has one small window and one handle that everybody understands.
// Six people lie down inside. Everything is in metres.
const ORANGE = 0xe06a1f,
  BRIGHT = 0xf08b3a,
  GRAY = 0x5b6673;

export function geometry() {
  const y = yard(5),
    { x, m, pen } = y;
  const pod = body(y, [
    disc(0.14, 0.5),
    disc(0.24, 0.8),
    disc(0.5, 1.11),
    disc(0.95, 1.33),
    disc(1.5, 1.4),
    disc(3.5, 1.4),
    disc(4, 1.29),
    disc(4.32, 1.02),
  ]);
  const white = (s: number) => (s > 1.36 && s < 1.56) || (s > 3.4 && s < 3.6);
  lay(y, pod, (s) => (s < 0.5 ? GRAY : s > 4 ? paint.steel : white(s) ? paint.mark : ORANGE), {
    seams: [0.5, 1.36, 1.56, 3.4, 3.6, 4],
    seam: 0.012,
    n: 36,
    step: 0.3,
    bow: paint.recess,
    tail: paint.steel,
  });
  // The ring that holds her in her cradle, and the small engine that throws her clear.
  band(y, 0.1, 0, 0, 0.6, 0.07, 0.2, paint.steel, 28);
  bell(y, 5, 0, 0, 0.52, 0.85, { n: 24 });
  for (const turn of [0.125, 0.375, 0.625, 0.875]) {
    const p = pod.point(4.18, turn);
    bell(y, 4.55, p[1] * 0.92, p[2] * 0.92, 0.11, 0.34, { lit: false, n: 12, shell: paint.work });
  }

  // ── The door ──
  shingle(y, pod, [1.82, 3.14], [-0.128, 0.138], 0.02, paint.mark);
  shingle(y, pod, [1.9, 3.06], [-0.118, 0.128], 0.05, BRIGHT, GRAY);
  // The one window, and light inside.
  lamp(y, pod.spot(2.48, 0.074, 0.05), 0.17, paint.lamp, 1.2);
  // The handle: a white bar in a dark well, and an arrow that says which way.
  const well = upon(y, 2.48, 1.44, -0.2, [0, 1, 0]);
  panel(y, well, 0.72, 0.42, [-0.1, 0.02], paint.recess, { round: 0.08 });
  for (const a of [-0.27, 0.27]) panel(y, moved(y, well, a, 0.03), 0.09, 0.13, [0, 0.1], paint.work);
  panel(y, moved(y, well, 0, 0.03, 0.08), 0.66, 0.11, [0, 0.05], paint.mark, { round: 0.03, bevel: 0.012 });
  const arrow = flat(y, upon(y, 2.48, 1.34, -0.56, [0, 0.922, -0.386]), 0.015);
  m.quad(arrow(-0.05, 0.12), arrow(0.05, 0.12), arrow(0.05, -0.01), arrow(-0.05, -0.01), paint.mark);
  m.quad(arrow(-0.14, -0.01), arrow(0.14, -0.01), arrow(0, -0.13), arrow(0, -0.13), paint.mark);

  // Her number, on the side without the door.
  shingle(y, pod, [1.9, 3.1], [0.42, 0.54], 0.02, GRAY);
  digits(y, '24', 0.52, flat(y, upon(y, 2.5, -1.43, -0.2, [0, -1, 0]), 0.012));

  // A line runs round her in loops, for hands in the water or in the dark.
  for (const turn of [0.19, 0.31, 0.69, 0.81])
    for (const [a, c] of [
      [1.62, 2.44],
      [2.52, 3.34],
    ]) {
      const on = (s: number, lift: number) => pod.spot(s, turn, lift).o.map((v) => v / y.k) as Vec3;
      pipe(pen, [on(a, -0.01), on(a + 0.1, 0.06), on(c - 0.1, 0.06), on(c, -0.01)], 0.018, paint.mark, { n: 5 });
    }
  for (const side of sides) {
    // Two runners to lie on, and a small lamp at each end of her.
    rod(pen, [x(1.2), side * 0.62, -1.38], [x(3.7), side * 0.62, -1.38], 0.085, GRAY, { n: 8 });
    for (const s of [1.5, 3.4]) rod(pen, [x(s), side * 0.56, -1.16], [x(s), side * 0.62, -1.38], 0.06, GRAY, { n: 6 });
    lamp(y, pod.spot(0.74, side > 0 ? 0.06 : 0.44), 0.07, paint.lamp, 1.7);
  }
  // The beacon on her back. It blinks for a year.
  drum(pen, [[1.3, 0.2], [1.42, 0.2], [1.43, 0.12], [1.5, 0.11], [1.53, 0.05]], [paint.steel, paint.steel, paint.lamp, paint.lamp], { x: x(2.48), n: 14, glow: [0, 0, 1.9, 1.9], shine: 1.9 }); // prettier-ignore
  return y.done();
}
