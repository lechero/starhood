import type { Vec3 } from '../../lib/astro/kepler';
import { ball, block, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { panel, upon, upright, yard } from '../new-species/craft-kit';
import { band, bell, clamp, digits, engine, flat, limb, paint, round, run, stripes, wide } from './civil-kit';
import { panes, spar } from './craft-kit';

// The station tug, 45 m: one engine from a much larger ship, two more from
// two others, and four thick arms in front that hold what she pushes. The cab
// is an afterthought. Wood Shaft built her from what drifted by, so no two
// parts of her were painted by the same hand. In metres.
const ORANGE = 0xb9592b,
  FADED = 0x9c5a3a,
  { work, steel, recess, yellow, mark } = paint,
  // The colors of the ships that her side engines came from.
  STRANGERS = [0x4a6478, 0x6a7550];
const BARREL = 7.4;

export function geometry() {
  const y = yard(45),
    { pen, m, x } = y;

  // ── The engine, and the two that were hung beside it ──
  engine(y, [13, 45], 0, 0, BARREL, ORANGE, { band: yellow, n: 28 });
  for (const [i, side] of sides.entries()) {
    engine(y, [19 + i, 42.5], side * 9.2, -0.4, 3.1, STRANGERS[i], { band: i ? work : 0xc8c3b4, n: 18 });
    for (const s of [24, 32]) block(pen, run(y, s - 1, s + 1), wide(side, 5.4, 7.4), [-1.9, 1.1], steel, { cut: 0.3 });
  }
  // Plates over old holes, each from another wreck.
  const skin = (s: number, turn: number, out = 0) => {
    const [a, b] = [Math.cos(turn), Math.sin(turn)];
    return upright(y, s, (BARREL + out) * a, (BARREL + out) * b, [0, a, b]);
  };
  for (const [s, turn, long, wide_, tint] of [
    [20.4, 0.95, 3.4, 2.4, STRANGERS[1]],
    [24.6, 1.02, 2.6, 2.6, work],
    [21, 2.3, 4, 2.2, 0x8f8a7c],
    [26.4, 2.16, 2.8, 2.8, FADED],
    [22.4, -0.8, 4.4, 2.6, 0x8f8a7c],
    [26.8, -2.4, 3, 2.4, STRANGERS[0]],
    [21.4, -2.2, 2.8, 2.6, work],
  ])
    panel(y, skin(s, turn), long, wide_, [-0.25, 0.14], tint, { bevel: 0.05 });
  // Fuel in two tanks below, and the pipes that feed three engines.
  for (const side of sides) {
    round(y, [side * 3.4, -7.8], [[17, 0.8], [18, 1.7], [31, 1.7], [32, 0.8]], [work, side > 0 ? 0x8f8a7c : FADED, work], { n: 18, cap: steel }); // prettier-ignore
    for (const s of [20, 24.5, 29]) band(y, s, side * 3.4, -7.8, 1.7, 0.12, 0.5, steel, 18);
    pipe(pen, [[x(31.6), side * 3.4, -7.8], [x(34), side * 3.4, -7.8], [x(35.4), side * 4, -4.4]], 0.4, yellow, { n: 8 }); // prettier-ignore
    pipe(pen, [[x(17.4), side * 3.4, -7.8], [x(15.4), side * 3.4, -7.6], [x(14.6), side * 2.8, -4.6]], 0.4, yellow, { n: 8 }); // prettier-ignore
  }

  // ── The arms ──
  // A block of steel takes the push of the arms and gives it to the engine.
  round(y, [0, 0], [[5.8, 3.7], [6.3, 4.1], [9, 4.5], [12.6, 6.6], [15.4, 6.9]], [steel, work, steel, steel], { n: 28, cap: recess }); // prettier-ignore
  for (const side of sides)
    for (const rise of sides) {
      const tint = side === rise ? ORANGE : FADED,
        hip: Vec3 = [x(12), side * 4.6, rise * 3.7],
        elbow: Vec3 = [x(9.4), side * 9.7, rise * 7.2];
      const across: Vec3 = [0, -rise * 0.6, side * 0.8];
      limb(y, [[hip, 3.4, 4.4], [[x(10.8), side * 7.4, rise * 5.6], 3, 3.8], [elbow, 2.6, 3]], across, tint, steel); // prettier-ignore
      ball(pen, ...elbow, 2, steel, 0, 12);
      spar(y, [[9.4, side * 9.7, 1.5, rise * 7.2 + 1.5, rise * 7.2 - 1.5], [4.6, side * 9.7, 1.25, rise * 7.2 + 1.25, rise * 7.2 - 1.25]], tint, { cap: steel }); // prettier-ignore
      clamp(y, elbow, 0, side * 9.7, rise * 7.3, 2.7, yellow);
      // The ram that shuts it.
      const [from, to]: Vec3[] = [
        [x(8.2), side * 3.7, rise * 2.2],
        [x(5.6), side * 8.7, rise * 6.2],
      ];
      rod(pen, from, to.map((v, i) => from[i] + (v - from[i]) * 0.6) as Vec3, 0.62, steel, { n: 10 });
      rod(pen, from, to, 0.36, 0xb7bcc0, { n: 8 });
      stripes(y, 2.2, 0.8, flat(y, upon(y, 5.9 - side * 1.1, side * 11.06, rise * 7.2, [0, side, 0]), 0.03));
      panel(y, upright(y, 9.4, side * 9.7, rise * 9.1, [0, 0, rise]), 0.9, 0.9, [-0.3, 0.12], paint.lamp, {
        glow: 1.6,
      });
    }

  // ── The cab ──
  block(pen, run(y, 13.6, 21), [-2.8, 2.8], [5.4, 7], steel, { cut: 0.4 });
  block(pen, run(y, 14.4, 20), [-2.5, 2.5], [6.8, 9.7], 0x8f8a7c, { cut: 0.5 });
  block(pen, run(y, 14, 20.2), [-2.3, 2.3], [9.6, 10], FADED, { cut: 0.15 });
  panes(y, upon(y, 14.4, 0, 8.3, [1, 0, 0]), [3, 1], { pitch: 1.25, seed: 'tug', lit: 1 });
  for (const side of sides) {
    panes(y, upon(y, 16.4, side * 2.5, 8.3, [0, side, 0]), [2, 1], { pitch: 1.25, seed: 'tug', lit: 1 });
    // Two big lamps, because the driver wants to see what the arms do.
    const eye = upon(y, 13.6, side * 2.1, 6.2, [1, 0, 0]);
    panel(y, eye, 1.2, 1.2, [-0.1, 0.5], steel, { round: 0.55 });
    panel(y, eye, 0.9, 0.9, [0, 0.58], paint.lamp, { round: 0.42, glow: 1.7 });
  }
  const door = upon(y, 18.9, 2.5, 8, [0, 1, 0]);
  panel(y, door, 1.2, 2.2, [-0.1, 0.06], yellow);
  panel(y, door, 0.9, 1.9, [0, 0.12], steel);
  for (const side of sides) {
    const p = upon(y, 27.2, side * (BARREL + 0.03) * Math.cos(0.6), (BARREL + 0.03) * Math.sin(0.6), [0, side * Math.cos(0.6), Math.sin(0.6)]); // prettier-ignore
    digits(y, '7', 2.2, flat(y, p, 0.03), mark);
  }

  // ── The deck behind the cab ──
  block(pen, run(y, 23.6, 30.4), [-3, 3], [6, 8], steel, { cut: 0.4 });
  for (const s of spread(4, 32, 35)) m.box(x(s), 0, 6.9, 0.3, 4.4, 1.6, recess);
  for (const side of sides)
    panel(y, upright(y, 24.2, side * 2.4, 8, [0, 0, 1]), 0.4, 0.4, [-0.1, 0.2], paint.signal, { glow: 1.6 });
  // Small nozzles that turn her when the arms are full.
  for (const side of sides) {
    block(pen, run(y, 16.6, 18.6), wide(side, 5.6, 8.2), [-1, 1], steel, { cut: 0.3 });
    bell(y, 19.2, side * 7.4, 0, 0.5, 0.9, { lit: false, n: 12 });
  }
  return y.done();
}
