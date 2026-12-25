import type { Vec3 } from '../../lib/astro/kepler';
import { axle, block, hoop, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { moved, panel, upon, upright, wing, yard, type Rib, type Yard } from '../new-species/craft-kit';
import {
  band,
  cabin,
  digits,
  engine,
  flat,
  hull,
  lamp,
  leg,
  paint,
  plated,
  run,
  stripes,
  wide,
  windscreen,
  type Box,
} from './civil-kit';

// The D22, 28 m: a plain honest box that carries thirty Marines. She has a
// sloped front with real windows, a door on each side, a wide ramp astern, and
// four engines in pairs that turn on short arms. Everything is in metres.
/** The colors of House Astor, from section 2 of the art direction. */
const SHELL = 0xc9ccc8,
  GRAY = 0x5b6673,
  SHADE = 0x434d59,
  BLUE = 0x24344a,
  BRASS = 0xb08d4a;

const shape: Box = { deck: 0.82, keel: 0.84, belt: 0.24, chine: 0.2, round: 0.28 };
// The cab, the hold and the tail: station, half beam, top and bottom.
const cab = [
  [0, 1.2, -0.3, -1.45],
  [0.5, 1.75, -0.02, -1.85],
  [2, 2.3, 0.5, -2.2],
  [2.7, 2.45, 1.05, -2.25],
  [3.8, 2.6, 1.92, -2.3],
  [4.5, 2.6, 2.45, -2.3],
  [7.75, 2.6, 2.5, -2.3],
];
const box = [
  [8, 2.86, 2.7, -2.5],
  [19.5, 2.86, 2.7, -2.5],
];
const tail = [
  [19.75, 2.62, 2.5, -2.3],
  [22.6, 2.62, 2.5, -2.3],
  [24, 2.5, 2.3, -2.2],
];
const MOUTH = 24,
  FLOOR = -1.85,
  HUB = 16.8;

/** The hold is a block of its own: unlatch it, and she can carry a tank instead. */
function hold(y: Yard) {
  hull(y, box, shape, GRAY, SHADE);
}
/** What stands on the outside of the hold. */
function holdFittings(y: Yard) {
  const { x, pen } = y;
  plated(y, box, shape, [8.35, 19.15], 'wall', SHELL);
  plated(y, box, shape, [8.35, 13.6], 'deck', SHELL);
  plated(y, box, shape, [13.8, 19.15], 'deck', SHELL);
  plated(y, box, shape, [8.35, 19.15], 'flank', SHADE);
  for (const side of sides) {
    const wall = (s: number, z: number, lift = 0.04) => upon(y, s, side * (2.86 + lift), z, [0, side, 0]);
    // The door. Small charges in its frame can throw it outward.
    panel(y, wall(10, 0), 1.6, 2.44, [-0.1, 0.04], paint.steel, { round: 0.2 });
    panel(y, wall(10, 0), 1.3, 2.14, [0, 0.09], BLUE, { round: 0.16, bevel: 0.03 });
    panel(y, moved(y, wall(10, 0), 0, 0.5, 0.09), 0.5, 0.42, [-0.02, 0.02], paint.lamp, { round: 0.1, glow: 0.9 });
    lamp(y, wall(10, 1.42), 0.09, paint.lamp, 1.6);
    for (const [a, b] of [[-0.78, 0.9], [0.78, 0.9], [-0.78, -0.9], [0.78, -0.9]]) panel(y, moved(y, wall(10, 0), a, b), 0.2, 0.2, [0, 0.1], paint.signal); // prettier-ignore
    // A step under the door, small round windows, and her number.
    block(pen, run(y, 9.3, 10.7), wide(side, 2.7, 3.25), [-1.62, -1.5], paint.steel);
    for (const s of [11.2, 12.1]) lamp(y, wall(s, 0.62), 0.16, paint.lamp, 0.9);
    digits(y, '22', 0.95, flat(y, moved(y, wall(11.65, -0.92), 0, 0), 0.02), BLUE);
    // The latches that hold the block between cab and tail.
    for (const s of [8, 19.5])
      for (const z of [-0.95, 0.95]) {
        panel(y, wall(s, z, 0), 0.9, 0.36, [-0.35, 0.16], BRASS, { round: 0.06, bevel: 0.03 });
        panel(y, wall(s, z, 0.16), 0.24, 0.5, [-0.1, 0.05], paint.steel);
      }
    // Rails on the roof, for a crane or for a man who works up there.
    rod(pen, [x(8.9), side * 1.95, 2.86], [x(18.6), side * 1.95, 2.86], 0.05, paint.work, { n: 6 });
    for (const s of spread(6, 9, 18.5)) rod(pen, [x(s), side * 1.95, 2.66], [x(s), side * 1.95, 2.86], 0.04, paint.work, { n: 4 }); // prettier-ignore
    // The clamps for a tank, folded against the belly.
    for (const s of [9.4, 18]) block(pen, run(y, s - 0.5, s + 0.5), wide(side, 1.5, 2.15), [-2.72, -2.44], paint.steel);
  }
  for (const s of [10.2, 16.6]) {
    panel(y, upright(y, s, 0, 2.74, [0, 0, 1]), 1.7, 1.7, [-0.05, 0.05], paint.steel, { round: 0.3 });
    panel(y, upright(y, s, 0, 2.74, [0, 0, 1]), 1.4, 1.4, [0, 0.1], GRAY, { round: 0.25, bevel: 0.04 });
  }
}

export function geometry() {
  const y = yard(28),
    { x, m, pen } = y;
  hull(y, cab, shape, SHELL);
  hold(y);
  hull(y, tail, shape, SHELL, SHADE);
  // The necks between the three blocks.
  for (const s of [7.6, 19.4]) hull(y, [[s, 2.4, 2.25, -2.05], [s + 0.5, 2.4, 2.25, -2.05]], shape, paint.recess); // prettier-ignore

  // The mouth goes through the tail and into the hold: two rows of fifteen seats.
  const W = 2.05,
    ROOF = 1.35;
  y.b.cutRoom(
    [x(MOUTH) * y.k, 0, ((FLOOR + ROOF) / 2) * y.k],
    [0, 1, 0],
    [0, 0, 1],
    [-1, 0, 0],
    2 * W * y.k,
    (ROOF - FLOOR) * y.k,
    11.5 * y.k,
  );
  cabin(y, MOUTH, 11.8, [W, FLOOR, ROOF], { seats: 15 });
  for (const side of sides) block(pen, run(y, MOUTH - 0.3, MOUTH + 0.12), wide(side, W, W + 0.26), [FLOOR - 0.2, ROOF + 0.26], BLUE, { cut: 0.05 }); // prettier-ignore
  block(pen, run(y, MOUTH - 0.3, MOUTH + 0.12), [-W, W], [ROOF, ROOF + 0.26], BLUE, { cut: 0.05 });
  stripes(y, 3.8, 0.18, flat(y, upon(y, MOUTH + 0.12, 1.9, ROOF + 0.04, [-1, 0, 0])), paint.lamp);
  // The ramp, let down to the ground, with ribs for boots and two struts.
  const toe = x(28),
    low = -3.92;
  const plank = (side: number) =>
    [[x(MOUTH), FLOOR], [toe, low + 0.08], [toe, low], [x(MOUTH), FLOOR - 0.24]].map(([a, z]): Vec3 => [a, side * 1.98, z]); // prettier-ignore
  m.loft([plank(-1), plank(1)], GRAY);
  for (const k of spread(7, 0.1, 0.92)) m.box(x(MOUTH) + (toe - x(MOUTH)) * k, 0, FLOOR + (low + 0.08 - FLOOR) * k + 0.03, 0.1, 3.6, 0.07, paint.steel); // prettier-ignore
  for (const side of sides) rod(pen, [x(MOUTH + 0.1), side * 2.12, 0.2], [x(26.2), side * 1.9, -2.9], 0.07, paint.work, { n: 6 }); // prettier-ignore

  holdFittings(y);

  // ── The cab ──
  plated(y, cab, shape, [4.6, 7.7], 'wall', 0xd6d8d3);
  plated(y, cab, shape, [0.7, 7.7], 'flank', SHADE);
  windscreen(y, [2.05, 0.6], [4.35, 2.4], 3.9, 3);
  for (const side of sides) {
    const wall = (s: number, z: number) => upon(y, s, side * 2.64, z, [0, side, 0]);
    for (const [s, long] of [
      [5.2, 1.05],
      [6.5, 1.05],
    ]) {
      panel(y, wall(s, 0.62), long + 0.16, 0.96, [-0.1, 0.03], paint.steel, { round: 0.16 });
      panel(y, wall(s, 0.62), long, 0.8, [0, 0.05], paint.glass, { round: 0.12 });
      panel(y, moved(y, wall(s, 0.62), 0, -0.24, 0.05), long - 0.2, 0.2, [-0.02, 0.015], paint.lamp, { glow: 0.7 });
    }
    // Her blue band with its brass line.
    panel(y, wall(6, -0.72), 3.1, 0.62, [-0.05, 0.02], BLUE);
    panel(y, wall(6, -0.34), 3.1, 0.07, [-0.05, 0.03], BRASS);
    lamp(y, upon(y, 0.42, side * 1.12, -1.02, [1, side * 0.18, 0]), 0.2, paint.lamp, 1.9);
    leg(y, [x(3.6), side * 1.5, -2], [x(3.3), side * 1.75, -3.86], 0.2, GRAY);
    leg(y, [x(19.9), side * 1.9, -2], [x(20.3), side * 2.35, -3.86], 0.2, GRAY);
  }
  const nose = upon(y, 0.02, 0, -0.9, [1, 0, 0]);
  panel(y, nose, 1.1, 0.5, [-0.2, 0.02], paint.recess, { round: 0.14 });
  // The flat place on the roof of the cab where a small turret can go.
  block(pen, run(y, 5.5, 7.1), [-0.8, 0.8], [2.4, 2.66], GRAY, { cut: 0.18 });

  // ── The tail ──
  plated(y, tail, shape, [20, 23.6], 'flank', SHADE);
  plated(y, tail, shape, [20, 23.6], 'deck', BLUE);
  for (const side of sides) {
    panel(y, upon(y, 22.5, side * 2.62, 0.25, [0, side, 0]), 2.3, 1.7, [-0.1, 0.05], SHADE, { round: 0.12, bevel: 0.03 }); // prettier-ignore
    const fin: Rib[] = [
      [0, 19.9, 23.7, 0.34, side * 1.7, 2.2],
      [0.9, 20.9, 23.9, 0.26, side * 1.98, 3.1],
      [1.72, 21.9, 24.1, 0.14, side * 2.22, 3.94],
      [1.78, 22.2, 24.05, 0.05, side * 2.24, 3.98],
    ];
    wing(
      y,
      fin,
      [0, side * 0.96, -0.28],
      (out, c) => (c < 0.05 ? SHADE : out > 1.3 ? BLUE : out > 1.2 ? BRASS : SHELL),
      {
        // prettier-ignore
        step: 0.9,
        seams: [1.2, 1.3],
        hinge: 0.7,
      },
    );
    lamp(y, upon(y, 23.98, side * 2.3, 1.62, [-1, 0, 0]), 0.12, paint.signal, 1.7);
  }

  // ── The engines ──
  for (const side of sides) {
    const across = (list: number[][]) => (side > 0 ? list : list.map(([v, r]) => [-v, r]).reverse());
    // The arm: a thick axle out of the hold, a brass bearing, and the yoke
    // that both engines hang on. The whole pair turns round it.
    axle({ ...pen, steps: 24 }, across([[2.6, 1.35], [3.05, 1.35], [3.1, 1.05], [3.95, 1.05]]), paint.steel, { x: x(HUB), z: 0.1 }); // prettier-ignore
    hoop(pen, 'y', [x(HUB), side * 3.18, 0.1], 1.12, 0.14, 0.14, BRASS, { n: 24 });
    block(pen, run(y, HUB - 1.1, HUB + 1.1), wide(side, 3.5, 4.4), [-1.5, 1.7], SHADE, { cut: 0.25 });
    for (const z of [-1.1, 1.3]) {
      engine(y, [12.4, 21.4], side * 4.74, z, 1.13, SHELL, { band: BLUE, nose: SHADE, n: 22 });
      // A thin blue ring forward, and a hatch in the cowl.
      band(y, 15.1, side * 4.74, z, 1.13, 0.025, 0.32, BLUE, 22);
      panel(y, upon(y, 16.2, side * 5.86, z, [0, side, 0]), 1.1, 0.5, [-0.2, 0.03], GRAY, { round: 0.1 });
    }
    lamp(y, upon(y, 14.2, side * 5.86, 1.3, [0, side, 0]), 0.1, side > 0 ? paint.signal : 0x4dff9a, 1.7);
  }
  return y.done();
}
