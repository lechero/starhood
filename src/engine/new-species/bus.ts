import type { Vec3 } from '../../lib/astro/kepler';
import { block, pipe, rod, spread, type Span } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, panel, thousandths, upon, yard } from './craft-kit';
import { hullNumber, paint } from './us-kit';

// The bus on the roads inside a carrier: a floor on four wheels, a roof, two
// benches back to back and no walls. There are no seats in the front, because
// a Gont stands on four legs. Everything is in metres.
const FLOOR = -1.02,
  RED = 0xff3b30,
  RAIL = 0xffb03c;

export function geometry() {
  const y = yard(9),
    { pen, m, x } = y;
  // From a station to a later one.
  const run = (from: number, to: number): Span => [x(to), x(from)];
  block(pen, run(0.1, 8.9), [-1.42, 1.42], [FLOOR - 0.26, FLOOR], paint.deep, { cut: 0.12 });
  block(pen, run(0.4, 8.6), [-1.28, 1.28], [FLOOR, FLOOR + 0.03], paint.recess, { cut: 0.02 });
  for (const s of [0, 8.68]) block(pen, run(s, s + 0.32), [-1.36, 1.36], [FLOOR - 0.3, FLOOR + 0.08], paint.weathered);

  for (const side of sides) {
    const wide = (from: number, to: number): Span => (side > 0 ? [from, to] : [-to, -from]);
    // The edge of the step, and the wheels with their arches.
    m.box(x(4.5), side * 1.36, FLOOR + 0.02, 4.4, 0.13, 0.05, RAIL);
    for (const s of [1.7, 7.3]) {
      const ring = (out: number, r: number): Vec3[] =>
        Array.from({ length: 20 }, (_, i): Vec3 => {
          const a = (i * Math.PI) / 10;
          return [x(s) + r * Math.cos(a), side * out, -1.12 + r * Math.sin(a)];
        });
      m.shell([ring(0.98, 0.34), ring(1.02, 0.38), ring(1.4, 0.38), ring(1.44, 0.34)], paint.recess);
      m.shell([ring(1.44, 0.34), ring(1.43, 0.25)], paint.recess);
      m.shell([ring(1.43, 0.25), ring(1.4, 0.2), ring(1.45, 0.12), ring(1.45, 0)], paint.pale);
      block(pen, run(s - 0.55, s + 0.55), wide(0.92, 1.42), [FLOOR, FLOOR + 0.2], paint.plate, { cut: 0.1 });
    }
    // One bench of four seats, 0.5 m off the floor.
    for (const s of [4.55, 5.75, 6.95, 8.15]) {
      block(pen, run(s - 0.56, s + 0.56), wide(0.1, 0.62), [FLOOR + 0.36, FLOOR + 0.5], paint.weathered, { cut: 0.05 });
      block(pen, run(s - 0.56, s + 0.56), wide(0.05, 0.17), [FLOOR + 0.5, FLOOR + 1.02], paint.weathered, { cut: 0.05 }); // prettier-ignore
    }
    for (const s of [4.2, 6.35, 8.5]) m.box(x(s), side * 0.34, FLOOR + 0.18, 0.08, 0.44, 0.36, paint.plate);

    // Posts, rails to hold on to, and a strip of light under the roof.
    rod(pen, [x(0.42), side * 1.28, FLOOR], [x(0.74), side * 1.24, 1.14], 0.05, paint.pale);
    for (const s of [3.7, 8.82]) rod(pen, [x(s), side * 1.28, FLOOR], [x(s), side * 1.24, 1.14], 0.05, paint.pale);
    for (const s of [1.7, 2.7]) rod(pen, [x(s), side * 0.6, FLOOR], [x(s), side * 0.6, 1.14], 0.035, RAIL);
    pipe(pen, [[x(3.7), side * 0.75, 0.86], [x(8.7), side * 0.75, 0.86]], 0.03, RAIL, { n: 6 }); // prettier-ignore
    for (const s of [3.72, 5.4, 7, 8.68])
      rod(pen, [x(s), side * 0.75, 0.86], [x(s), side * 0.75, 1.14], 0.02, paint.pale, { n: 4 });
    m.box(x(4.9), side * 1.02, 1.075, 7, 0.1, 0.04, paint.dock, 1.1);

    // A lit board at the edge of the roof, with the number of her line.
    const board = upon(y, 2.6, side * 1.5, 1.25, [0, side, 0]);
    panel(y, board, 1.1, 0.27, [-0.1, 0], paint.recess);
    hullNumber(y.b, board, '8-10', thousandths(y, 0.2), paint.window);
    // Lamps, in front and behind.
    m.box(x(0.03), side * 1.02, -0.72, 0.06, 0.24, 0.14, paint.dock, 1.6);
    m.box(x(8.985), side * 1.02, FLOOR - 0.1, 0.03, 0.24, 0.1, RED, 1.4);
  }

  // The cowl in front with a pane of glass on it, and the low wall behind.
  const cowl = body(y, [
    [0.05, 1.2, -0.32, -1.2, -0.75, 5, 0],
    [0.2, 1.36, -0.24, -1.24, -0.75, 6, 0],
    [0.62, 1.36, -0.2, -1.24, -0.75, 6, 0],
  ]);
  lay(y, cowl, paint.plate, { step: 0.1, bow: paint.plate, tail: paint.deep });
  m.box(x(0.04), 0, -0.66, 0.03, 1.7, 0.2, paint.marking);
  m.quad([x(0.44), -1.24, -0.24], [x(0.44), 1.24, -0.24], [x(0.7), 1.2, 0.72], [x(0.7), -1.2, 0.72], 0x3c5160);
  block(pen, run(8.8, 8.92), [-1.26, 1.26], [FLOOR, 0.1], paint.plate, { cut: 0.04 });

  // The roof, with the board that says where she goes and the box that cools her motor.
  const roof = body(y, [
    [0.35, 1.3, 1.24, 1.12, 1.18, 4, 0],
    [0.8, 1.46, 1.34, 1.1, 1.2, 5, 0],
    [2, 1.48, 1.4, 1.1, 1.2, 5, 0],
    [7.8, 1.48, 1.4, 1.1, 1.2, 5, 0],
    [8.95, 1.38, 1.26, 1.12, 1.18, 4, 0],
  ]);
  const coat = (s: number, turn: number) => (turn > 0.5 ? paint.deep : s > 6.9 && s < 7.3 ? paint.marking : paint.pale);
  lay(y, roof, coat, { step: 0.3, seams: [6.9, 7.3], seam: 0.02, bow: paint.pale, tail: paint.pale });
  block(pen, run(0.95, 1.35), [-0.72, 0.72], [1.28, 1.5], paint.deep, { cut: 0.05 });
  m.box(x(0.94), 0, 1.41, 0.03, 1.3, 0.12, paint.window, 1.3);
  block(pen, run(4.6, 6.4), [-0.6, 0.6], [1.36, 1.48], paint.plate, { cut: 0.05 });
  for (const s of spread(6, 4.85, 6.15)) m.box(x(s), 0, 1.485, 0.08, 1, 0.01, paint.recess);
  return y.done();
}
