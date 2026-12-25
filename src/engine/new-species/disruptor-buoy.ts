import type { Vec3 } from '../../lib/astro/kepler';
import { ball, drum, hoop, rod, tube } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard } from './craft-kit';
import { paint } from './us-kit';

// The warp disruptor buoy, unfolded: three rings one inside the other. They
// lie flat in a missile bay until she is dropped, and that is how the part of
// the same name shows her. In the middle a cheap copy of an FTL drive holds a
// tunnel open that nobody can fly through. Everything is in metres.
const HOT = 0xe0452a;
const rings: { axis: 0 | 1 | 2; r: number }[] = [
  { axis: 2, r: 5.68 },
  { axis: 1, r: 4.98 },
  { axis: 0, r: 4.28 },
];

export function geometry() {
  const y = yard(12),
    { m } = y,
    pen = { ...y.pen, steps: 64 };
  // A point on a ring, or beside it along its axis.
  const on = (axis: number, r: number, a: number, off = 0) => {
    const p: Vec3 = [0, 0, 0];
    p[axis] = off;
    p[(axis + 1) % 3] = r * Math.cos(a);
    p[(axis + 2) % 3] = r * Math.sin(a);
    return p;
  };
  for (const { axis, r } of rings) {
    const name = (['x', 'y', 'z'] as const)[axis];
    hoop(pen, name, [0, 0, 0], r, 0.5, 0.74, paint.plate, { rim: paint.deep });
    for (const side of sides)
      hoop(pen, name, on(axis, 0, 0, side * 0.375), r, 0.16, 0.03, HOT, { rim: HOT, glow: 0.9 });
    for (let i = 0; i < 12; i++) {
      // A clamp bent round the ring, between the pins it turns on.
      const a = ((i + 0.5) * Math.PI) / 6,
        half = 0.07;
      const row = (off: number, reach: number) => [-half, 0, half].map((d) => on(axis, r + reach, a + d, off));
      const corners = [row(-0.44, -0.28), row(-0.44, 0.28), row(0.44, 0.28), row(0.44, -0.28)];
      corners.forEach((edge, j) => m.patch([edge, corners[(j + 1) % 4]], i % 3 ? paint.weathered : paint.pale));
    }
  }
  // Pins join each ring to the next, and the last ring to the core.
  const pin = (axis: number, from: number, to: number, r: number, tint: number) => {
    for (const side of sides) rod(y.pen, on(axis, 0, 0, side * from), on(axis, 0, 0, side * to), r, tint, { n: 12 });
  };
  pin(0, 4.7, 6, 0.3, paint.pale);
  pin(2, 4, 5.24, 0.3, paint.pale);
  pin(1, 1.2, 4.1, 0.17, paint.weathered);
  pin(2, 1.2, 4.1, 0.17, paint.weathered);

  // The core: a drum with a hot eye in each end, and tanks round its waist.
  tube(y.pen, [[-1.5, 0.8], [-1.2, 1.15], [1.2, 1.15], [1.5, 0.8]], [paint.deep, paint.plate, paint.deep], { cap: paint.recess }); // prettier-ignore
  for (const side of sides) ball(y.pen, side * 1.42, 0, 0, 0.5, HOT, 1.2);
  for (let i = 0; i < 6; i++) ball(y.pen, ...on(0, 1.2, (i * Math.PI) / 3 + 0.52), 0.42, paint.weathered, 0, 12);
  for (const s of [-0.7, 0.7]) hoop({ ...y.pen, steps: 32 }, 'x', [s, 0, 0], 1.18, 0.16, 0.2, paint.pale);

  // A little drive on top and one below keep her in her place, each with a lamp.
  for (const side of sides) {
    const at = (h: number, r: number) => [side * h, r];
    drum(y.pen, [at(5.1, 0.5), at(5.5, 0.62), at(5.78, 0.62)], [paint.deep, paint.weathered], { cap: paint.recess });
    for (let i = 0; i < 4; i++) {
      const p = on(2, 0.32, ((i + 0.5) * Math.PI) / 2, side * 5.82);
      m.box(p[0], p[1], p[2], 0.2, 0.2, 0.12, paint.drive, 1.2);
    }
    m.box(0, 0, side * 5.92, 0.12, 0.12, 0.16, paint.dock, 1.6);
  }
  return y.done();
}
