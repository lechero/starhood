import type { Vec3 } from '../../lib/astro/kepler';
import { ball, block, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, moved, panel, strip, upon, upright, yard, type Cut } from '../new-species/craft-kit';
import {
  band,
  bell,
  clamp,
  digits,
  engine,
  flat,
  lamp,
  leg,
  paint,
  round,
  run,
  stripes,
  wide,
  worn,
} from './civil-kit';

// Wyatt's compost hauler, 18 m: a round cabin with one big window, two
// engines that are far too big for her, and four feet that hold on to a
// container. She was bright yellow once. Everything is in metres.
const HEAD = 1.27;
const TIRED = 0xc08f2c,
  PALE = 0xdcb75a,
  PATCH = 0x8f9498;

// The cabin sits high, so that the pilot sees over the clamp under it. It
// leans back a little, because she looks up at what she pushes.
const LEAN = -0.2;
const ball_ = (s: number, r: number, rake = 0): Cut => [s, r, HEAD + r, HEAD - r, HEAD, 2, rake];
const cabin: Cut[] = [
  ball_(3, 1.5, LEAN),
  ball_(3.5, 1.76, LEAN * 0.8),
  ball_(4.4, 1.92, LEAN * 0.4),
  ball_(5.4, 1.88),
  ball_(6.6, 1.5),
  ball_(7.2, 1.1),
];
const eye: Cut[] = [
  ball_(2.02, 0.04, LEAN),
  ball_(2.08, 0.42, LEAN),
  ball_(2.28, 0.86, LEAN),
  ball_(2.6, 1.22, LEAN),
  ball_(3.02, 1.44, LEAN),
];
const rim: Cut[] = [ball_(2.84, 1.4, LEAN), ball_(2.86, 1.56, LEAN), ball_(3.02, 1.64, LEAN), ball_(3.2, 1.62, LEAN)];
const ENGINE = 2.93;

export function geometry() {
  const y = yard(18),
    { x, pen, m } = y;

  // ── The cabin ──
  const head = body(y, cabin),
    glass = body(y, eye),
    frame = body(y, rim);
  lay(y, head, (s, turn) => (s > 6.2 ? TIRED : turn > 0.56 && turn < 0.94 ? TIRED : paint.yellow), {
    seams: [4.05, 5.6],
    seam: 0.035,
    n: 36,
    step: 0.4,
    tail: paint.steel,
  });
  lay(y, frame, paint.steel, { n: 36 });
  lay(y, glass, paint.glass, { n: 36, step: 0.16 });
  for (let i = 0; i < 12; i++) panel(y, frame.spot(3.1, (i + 0.5) / 12), 0.09, 0.09, [-0.02, 0.035], paint.work); // prettier-ignore
  // The panel lights up the foot of the window from the inside, and two
  // lamps on it blink. Years of grit have scratched the glass.
  strip(y, glass, [2.56, 2.72], [0.63, 0.87], paint.lamp, { lift: 0.012, glow: 0.85, along: 0.1 });
  strip(y, glass, [2.5, 2.54], [0.68, 0.7], paint.signal, { lift: 0.014, glow: 1.3, along: 0.1 });
  strip(y, glass, [2.5, 2.54], [0.79, 0.81], paint.drive, { lift: 0.014, glow: 1.3, along: 0.1 });
  for (const [s, turn, long, across] of [
    [2.3, 0.12, 0.3, 0.012],
    [2.42, 0.15, 0.4, 0.01],
    [2.2, 0.4, 0.34, 0.012],
    [2.5, 0.33, 0.28, 0.008],
    [2.34, 0.21, 0.16, 0.02],
  ])
    strip(y, glass, [s, s + long], [turn, turn + across], 0x6f8791, { lift: 0.012, along: 0.1 });
  // One wiper. The other fell off.
  rod(pen, glass.point(2.96, 0.66).map((v, i) => v + [0.1, 0, -0.05][i]) as Vec3, glass.point(2.3, 0.56).map((v, i) => v + [0.07, 0.03, 0][i]) as Vec3, 0.035, paint.steel, { n: 5 }); // prettier-ignore

  // Her name plate, over the window. Somebody painted the board and never
  // wrote the name on it.
  strip(y, head, [3.34, 3.86], [0.165, 0.335], paint.steel, { lift: 0.03, along: 0.15 });
  strip(y, head, [3.4, 3.8], [0.172, 0.328], paint.mark, { lift: 0.045, along: 0.15 });
  // Two round lamps stand on the brow like ears.
  for (const side of sides) {
    const root = head.point(4.3, side > 0 ? 0.13 : 0.37),
      p = upon(y, 3.62, side * 1.62, HEAD + 1.66, [1, 0, 0]);
    rod(pen, root, [x(3.95), side * 1.62, HEAD + 1.66], 0.09, paint.steel);
    round(y, [side * 1.62, HEAD + 1.66], [[3.6, 0.3], [3.75, 0.31], [4.02, 0.2]], [paint.steel, TIRED], { n: 16 }); // prettier-ignore
    lamp(y, p, 0.21, paint.lamp, 1.9);
    // The door on each side, with a small round window, a step and a rail.
    const near = (t: number) => (side > 0 ? t : 0.5 - t);
    strip(y, head, [4.2, 5.24], [near(-0.1), near(0.1)].sort((a, b) => a - b) as [number, number], paint.steel, { lift: 0.03 }); // prettier-ignore
    strip(y, head, [4.27, 5.17], [near(-0.093), near(0.093)].sort((a, b) => a - b) as [number, number], side > 0 ? PALE : PATCH, { lift: 0.05 }); // prettier-ignore
    lamp(y, head.spot(4.72, near(0.045), 0.03), 0.17, paint.lamp, 0.9);
    panel(y, head.spot(4.98, near(-0.02), 0.05), 0.08, 0.34, [0, 0.07], paint.work, { round: 0.02 });
  }

  // ── The frame between the engines ──
  block(pen, run(y, 5.4, 15.3), [-1.25, 1.25], [-1.75, 0.95], paint.steel, { cut: 0.3 });
  block(pen, run(y, 5.9, 8.9), [-1.05, 1.05], [0.9, 2.98], TIRED, { cut: 0.34 });
  // The flat top of the hump carries the little cannon.
  block(pen, run(y, 6.5, 8.3), [-0.78, 0.78], [2.9, 3.06], paint.steel, { cut: 0.16 });
  stripes(y, 1.3, 0.16, flat(y, upon(y, 8.92, 0.66, 2.36, [-1, 0, 0])), paint.yellow);
  // The jump core: a drum on her back that glows between its clamps, and
  // makes the whole ship shake.
  round(
    y,
    [0, 1.72],
    [[8.9, 0.8], [9.2, 1.18], [10.3, 1.18], [10.34, 1.02], [10.6, 1.02], [10.64, 1.18], [11.8, 1.18], [11.84, 1.02], [12.1, 1.02], [12.14, 1.18], [13.4, 1.18], [13.9, 0.86], [14.1, 0.4]], // prettier-ignore
    [paint.steel, paint.work, paint.steel, paint.field, paint.steel, paint.work, paint.steel, paint.field, paint.steel, PATCH, paint.steel, paint.steel], // prettier-ignore
    { n: 28, glow: [0, 0, 0, 1.1, 0, 0, 0, 1.1, 0, 0, 0, 0], cap: paint.recess },
  );
  for (const s of [9.6, 12.8]) band(y, s, 0, 1.72, 1.2, 0.06, 0.24, TIRED, 28);
  for (const side of sides) {
    // Fat pipes from the core to each engine. One is newer than the other.
    const down = side > 0 ? 0x9a5a34 : PATCH;
    pipe(pen, [[x(11), side * 0.9, 2.5], [x(11.2), side * 1.75, 2.72], [x(12), side * 2.3, 2.25], [x(12.4), side * 2.5, 1.7]], 0.13, down, { n: 8 }); // prettier-ignore
    pipe(pen, [[x(13), side * 0.9, 2.45], [x(13.4), side * 1.6, 2.4], [x(14), side * 2, 1.9], [x(14.2), side * 2.3, 1.3]], 0.1, paint.work, { n: 8 }); // prettier-ignore
  }

  // A thin mast with a red ball stands on her stern like a tail.
  rod(pen, [x(14.7), 0, 0.9], [x(15.1), 0, 3.5], 0.04, paint.work, { n: 5 });
  ball(pen, x(15.1), 0, 3.54, 0.11, paint.signal, 0.9, 8);

  // ── The engines ──
  for (const side of sides) {
    const v = side * ENGINE;
    engine(y, [5.3, 18], v, 0, 1.98, paint.yellow, { band: paint.steel, nose: TIRED });
    // The arm that holds it, and the cowl's lid with its catches.
    block(pen, run(y, 7.4, 13.4), wide(side, 0.9, 1.9), [-0.95, 0.85], paint.steel, { cut: 0.2 });
    // A flat bed on top, where something may be bolted on one day.
    block(pen, run(y, 9.35, 10.85), wide(side, ENGINE - 0.7, ENGINE + 0.7), [1.7, 2.04], paint.steel, { cut: 0.14 });
    // Two brakes look ahead out of the shoulder, past the feet.
    for (const z of [-0.5, 0.5]) {
      round(y, [side * 4.44, z], [[6.1, 0.4], [6.6, 0.45], [8.6, 0.42], [9.4, 0.12]], [paint.steel, TIRED, TIRED], { n: 12 }); // prettier-ignore
      bell(y, 5.55, side * 4.44, z, 0.42, 0.75, { ahead: true, lit: false, n: 12, shell: paint.work });
    }
    // Her number on the cowl, in the paint of the Third Fleet, long faded.
    const cowl =
      (s0: number, up: number, lift = 0.02) =>
      (a: number, b: number): Vec3 => {
        const turn = (b + up) / 1.98;
        return [x(s0) - side * a * 1, v + side * (1.98 + lift) * Math.cos(turn), (1.98 + lift) * Math.sin(turn)];
      };
    // A pale board behind the number, bent round the cowl.
    const board = cowl(10.35, -0.62, 0.012);
    m.patch(spread(9, 0, 1.24).map((b) => [board(-1.15, b), board(1.15, b)]), PALE); // prettier-ignore
    digits(y, '316', 0.96, cowl(10.35, -0.48, 0.03), paint.steel);
    // Lamps for the harbour: red to port, green to starboard, and white astern.
    lamp(y, upon(y, 12.4, side * 4.92, 0, [0, side, 0]), 0.13, side > 0 ? paint.signal : 0x4dff9a, 1.7);
    leg(y, [x(12.6), side * 2.7, -1.6], [x(13.1), side * 2.55, -3.36], 0.24, TIRED);
    leg(y, [x(9), side * 2.7, -1.6], [x(8.6), side * 2.55, -3.36], 0.24, TIRED);
  }
  // The port engine has a cowl plate from another ship.
  const plateSpot = (s: number, turn: number) => {
    const a = turn * Math.PI * 2;
    return upright(y, s, ENGINE + 1.98 * Math.cos(a), 1.98 * Math.sin(a), [0, Math.cos(a), Math.sin(a)]);
  };
  const odd = (s0: number, s1: number, t0: number, t1: number, side: number, tint: number) =>
    m.patch(spread(8, t0, t1).map((t) => [s0, s1].map((s): Vec3 => [x(s), side * (ENGINE + 2.012 * Math.cos(t * Math.PI * 2)), 2.012 * Math.sin(t * Math.PI * 2)])), tint); // prettier-ignore
  odd(7.5, 9.1, 0.04, 0.2, 1, PATCH);
  odd(7.5, 9.1, 0.3, 0.42, 1, TIRED);
  odd(7.6, 11.2, 0.32, 0.4, -1, PALE);
  // Thousands of dockings: paint that went, and paint of another tin over it.
  // Nothing lies on her number or under the beds on top.
  const flank = (roll: () => number) => {
    const s = 7.6 + roll() * 3.8,
      low = s > 8.9 && s < 11.5,
      p = plateSpot(s, low ? 0.55 + roll() * 0.34 : roll());
    if (roll() > 0.5) return p;
    const over = ([a, b, c]: Vec3): Vec3 => [a, -b, c];
    return { o: over(p.o), f: over(p.f), l: over(p.l), u: over(p.u) };
  };
  worn(y, 'tins of paint', 12, flank, [0.4, 0.8], [TIRED, PALE, 0x9c6b2a]);
  worn(y, 'dockings', 34, flank, [0.08, 0.26], [paint.rust, paint.steel, 0x9c6b2a]);

  // ── The feet and the bed of the clamp ──
  for (const side of sides)
    for (const up of sides)
      clamp(y, [x(6.5), side * 2.7, up * 1.55], 0, side * 3.95, up * 2.52, 0.98, up > 0 ? paint.yellow : TIRED);
  const chin = upon(y, 3.4, 0, -2.1, [1, 0, 0]);
  block(pen, run(y, 3.4, 4.1), [-3.02, 3.02], [-3.4, -0.74], paint.steel, { cut: 0.24 });
  block(pen, run(y, 4.05, 5.6), [-1.5, 1.5], [-2.7, -0.5], TIRED, { cut: 0.3 });
  for (const side of sides) {
    rod(pen, [x(4), side * 2.4, -1.4], [x(6.4), side * 2.2, -0.9], 0.2, paint.work, { n: 10 });
    rod(pen, [x(4), side * 2.4, -2.7], [x(6.8), side * 2.3, -1.4], 0.16, paint.work, { n: 10 });
  }
  for (const b of [-1.24, 1.06]) stripes(y, 5.4, 0.18, flat(y, moved(y, chin, -2.72, b)), paint.yellow);

  // ── Small things ──
  // A grille on her belly, and a box of tools slung under her.
  block(pen, run(y, 6.4, 10.4), [-0.9, 0.9], [-2.05, -1.7], TIRED, { cut: 0.12 });
  for (const s of spread(7, 6.8, 10)) m.box(x(s), 0, -2.06, 0.14, 1.4, 0.04, paint.recess);
  block(pen, run(y, 11.2, 12.8), [-0.6, 0.6], [-2.2, -1.7], 0x9a3f22, { cut: 0.08 });
  m.box(x(12), 0, -2.22, 0.12, 1.24, 0.06, paint.work);
  // A plate and two lamps on her stern, under the end of the core.
  const tail = upon(y, 15.32, 0, -0.35, [-1, 0, 0]);
  panel(y, tail, 1.7, 1.5, [-0.05, 0.05], TIRED, { round: 0.2, bevel: 0.02 });
  for (const a of [-0.55, 0.55]) lamp(y, moved(y, tail, a, 0.35, 0.05), 0.14, paint.signal, 1.6);
  digits(y, '316', 0.42, flat(y, moved(y, tail, 0, -0.55), 0.06), paint.steel);
  return y.done();
}
