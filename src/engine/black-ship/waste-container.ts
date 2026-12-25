import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { ball, block, drum, hoop, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { moved, panel, upon, upright, yard, type Yard } from '../new-species/craft-kit';
import { container, digits, flat, lamp, paint, round, run, stripes, type Place } from './civil-kit';

// The container that the compost hauler pushes, 40 m: a plain ribbed box of
// biowaste. It gives off methane, so it has a relief valve and too many
// warning signs, and one corner leaks. Everything is in metres.
const BIN = 0x6f7568,
  STAIN = 0x3d3a22,
  SLIME = 0x7d8a2e;
/** Where the tops of the ribs lie, and boards on them. */
const RIB = 5.87;

/** A warning sign: a yellow diamond in a dark rim, with a flame or three drops on it. */
function sign(y: Yard, p: Place, r: number, what: 'flame' | 'drops') {
  const kite = (size: number, lift: number, tint: number) => {
    const at = flat(y, p, lift);
    y.m.quad(at(0, -size), at(size, 0), at(0, size), at(-size, 0), tint);
  };
  panel(y, p, 0.5 * r, 0.5 * r, [-0.3, 0.02], paint.steel);
  kite(r, 0.04, paint.steel);
  kite(r * 0.88, 0.06, paint.yellow);
  const at = flat(y, p, 0.08);
  const drop = (a: number, b: number, size: number) =>
    y.m.quad(at(a, b - size), at(a + size * 0.6, b - size * 0.2), at(a, b + size), at(a - size * 0.6, b - size * 0.2), paint.recess); // prettier-ignore
  if (what === 'drops')
    for (const [a, b] of [[0, 0.3], [-0.28, -0.16], [0.28, -0.16]]) drop(a * r, b * r, 0.24 * r); // prettier-ignore
  else {
    drop(0, -0.02 * r, 0.52 * r);
    drop(-0.2 * r, -0.16 * r, 0.3 * r);
    drop(0.2 * r, -0.12 * r, 0.34 * r);
  }
}

export function geometry() {
  const y = yard(40),
    { x, pen, m } = y;
  container(y, [0, 40], [0, 0], [12, 12], { tint: BIN, ribs: 26 });

  for (const side of sides) {
    // Boards on the ribs: a sign, her number, and the band of the Third Fleet.
    const wall = (s: number, z: number) => upon(y, s, side * RIB, z, [0, side, 0]);
    const board = (s: number, z: number, long: number, high: number, tint: number) =>
      panel(y, wall(s, z), long, high, [-0.3, 0.06], tint, { round: 0.1, bevel: 0.02 });
    board(9, 1.6, 5.6, 5.6, 0x5a5f55);
    sign(y, moved(y, wall(9, 1.6), 0, 0, 0.06), 2.5, 'flame');
    board(20, 0.6, 10.4, 3.4, paint.work);
    digits(y, '316-40', 2.3, flat(y, moved(y, wall(20, 0.6), 0, -1.15, 0.06), 0.02));
    board(31, 1.6, 5.6, 5.6, 0x5a5f55);
    sign(y, moved(y, wall(31, 1.6), 0, 0, 0.06), 2.5, 'drops');
    board(21.2, -4.6, 33, 0.9, paint.recess);
    stripes(y, 32.2, 0.7, flat(y, moved(y, wall(21.2, -4.6), -16.3, -0.35, 0.06), 0.02));
    // Thin brown lines run down from the seam of the lid, and round her foot.
    const roll_ = random(`bin ${side}`);
    for (let i = 0; i < 26; i++) {
      const long = 0.5 + roll_() * 2,
        up = i % 3 ? 5.35 - long / 2 : -2.6 - roll_() * 0.6;
      const tint = [STAIN, paint.rust, 0x545744][i % 3];
      panel(y, wall(2 + ((i + roll_()) * 36) / 26, up), 0.1 + roll_() * 0.26, long, [-0.3, 0.012 + i * 0.001], tint);
    }
  }

  // ── The lid ──
  // The relief valve: a fat stub with a red wheel, and the pipe it blows out of.
  const VALVE = 14;
  panel(y, upright(y, VALVE, 0, RIB, [0, 0, 1]), 3.4, 3, [-0.4, 0.08], paint.steel, { round: 0.3, bevel: 0.05 });
  drum(pen, [[5.9, 0.8], [6.1, 0.8], [6.12, 0.5], [6.32, 0.5], [6.34, 0.62], [6.44, 0.62]], [paint.work, paint.work, paint.yellow, paint.work, paint.work], { x: x(VALVE), n: 18 }); // prettier-ignore
  hoop(pen, 'z', [x(VALVE), 0, 6.52], 0.46, 0.09, 0.08, paint.signal, { n: 18 });
  for (const a of [0, Math.PI / 2])
    rod(pen, [x(VALVE) - 0.44 * Math.cos(a), -0.44 * Math.sin(a), 6.52], [x(VALVE) + 0.44 * Math.cos(a), 0.44 * Math.sin(a), 6.52], 0.04, paint.signal, { n: 5 }); // prettier-ignore
  const line: Vec3[] = [[x(VALVE) - 0.4, 0, 6.12], [x(17), 0, 6.12], [x(18.6), 2.4, 6.12], [x(26), 2.4, 6.12], [x(27), 2.4, 6.42]]; // prettier-ignore
  pipe(pen, line, 0.17, paint.yellow, { n: 8 });
  for (const s of [19.6, 22.4, 25.2]) block(pen, run(y, s - 0.15, s + 0.15), [2.1, 2.7], [5.7, 6.2], paint.steel);
  // The lamp beside it burns red as long as the pressure is high.
  lamp(y, upright(y, VALVE - 2.1, 0.9, RIB + 0.05, [0, 0, 1]), 0.24, paint.signal, 1.8);
  lamp(y, upright(y, VALVE - 2.1, -0.9, RIB + 0.05, [0, 0, 1]), 0.24, 0x5c2620, 0.2);
  // Three lids that a grab can lift, each with its two hinges.
  for (const s of [6.2, 24, 33.4]) {
    panel(y, upright(y, s, -0.8, RIB, [0, 0, 1]), 4.6, 5, [-0.4, 0.05], 0x5a5f55, { round: 0.5, bevel: 0.03 });
    panel(y, upright(y, s, -0.8, RIB, [0, 0, 1]), 3.8, 4.2, [0, 0.12], BIN, { round: 0.4, bevel: 0.05 });
    for (const a of [-1.2, 1.2]) block(pen, run(y, s + a - 0.3, s + a + 0.3), [1.5, 1.95], [5.8, 6.06], paint.steel);
  }

  // ── The doors in front ──
  const front = (v: number, z: number) => upon(y, 0.43, v, z, [1, 0, 0]);
  for (const side of sides) {
    panel(y, front(side * 2.62, 0), 5, 10.2, [-0.3, 0.12], 0x666c60, { round: 0.12, bevel: 0.04 });
    for (const v of [1.1, 3.9]) {
      rod(pen, [x(0.26), side * v, -5.3], [x(0.26), side * v, 5.3], 0.1, paint.work, { n: 8 });
      for (const z of [-3.6, 3.6]) m.box(x(0.28), side * v, z, 0.26, 0.5, 0.34, paint.steel);
    }
    block(pen, run(y, 0.12, 0.32), side > 0 ? [0.5, 1.7] : [-1.7, -0.5], [-0.42, -0.14], paint.signal);
    for (const z of spread(4, -4.2, 4.2)) m.box(x(0.36), side * 5.1, z, 0.2, 0.5, 0.7, paint.steel);
  }
  sign(y, moved(y, front(-2.5, 2), 0, 0, 0.12), 1.05, 'flame');
  sign(y, moved(y, front(2.5, 2), 0, 0, 0.12), 1.05, 'drops');

  // The corner that leaks: a sprung plate, a dark crack, and the brew that
  // froze as it came out.
  const roll = random('the corner that leaks');
  const corner = upon(y, 1.5, 5.6, -5, [0, 1, 0]);
  panel(y, { ...corner, u: [0.12, 0.99, 0.05] }, 2.2, 1.5, [-0.1, 0.36], 0x565b4e, { bevel: 0.03 });
  panel(y, moved(y, corner, 0.2, 0.86), 2.6, 0.24, [-0.1, 0.39], paint.recess);
  for (let i = 0; i < 14; i++) {
    const size = 0.14 + roll() * 0.3;
    ball(pen, x(0.6 + roll() * 3.2), 5.74 + roll() * 0.08, -4 - roll() * 1.7, size, i % 3 ? SLIME : 0x9aa648, 0.12, 8);
  }
  // It ran aft along the wall while she was under way.
  for (let i = 0; i < 6; i++)
    panel(y, upon(y, 4.4 + i * 0.3, RIB, -5.3 + i * 0.05 + (i % 2) * 0.16, [0, 1, 0]), 2.4 + roll() * 4, 0.1, [-0.3, 0.03 + i * 0.006], i % 2 ? SLIME : STAIN); // prettier-ignore
  panel(y, front(5.15, -4.4), 0.5, 1.8, [-0.2, 0.2], STAIN);

  // ── The stern ──
  // Four bright rings show where the feet of a thousand haulers took hold.
  const back = (v: number, z: number) => upon(y, 39.57, v, z, [-1, 0, 0]);
  panel(y, back(0, 0), 10.2, 10.2, [-0.3, 0.08], 0x5a5f55, { round: 0.3, bevel: 0.03 });
  for (const v of [-3.95, 3.95])
    for (const z of [-2.52, 2.52]) {
      round(y, [v, z], [[39.4, 1.2], [39.68, 1.2], [39.72, 1.1]], paint.steel, { n: 20 }); // prettier-ignore
      m.lathe(x(39.735), v, z, [[1, 0], [0.62, 0]], 0xa9aeb0, 0, 'x', 20); // prettier-ignore
    }
  for (const v of [-1.6, 1.6]) rod(pen, [x(39.62), v, -4.9], [x(39.62), v, 4.9], 0.16, paint.steel, { n: 8 });
  sign(y, moved(y, back(0, 0), 0, 0, 0.1), 1.2, 'flame');
  for (const a of sides) lamp(y, back(a * 4.6, 4.5), 0.2, paint.signal, 1.6);
  return y.done();
}
