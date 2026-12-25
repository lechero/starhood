import type { Vec3 } from '../../../lib/astro/kepler';
import {
  block,
  brass,
  charge,
  dark,
  door,
  drum,
  hoop,
  joint,
  pipe,
  plate,
  railing,
  rod,
  shell,
  spread,
  steel,
  tube,
  warning,
  windows,
  type Pen,
} from '../shapes';

/** An upright vessel with a lit port, between two heat exchangers. */
export function reactor(pen: Pen, l: number) {
  const w = 0.32 * l,
    r = 0.19 * l,
    high = 0.52 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0], dark, { cap: joint, cut: 0.05 * l });
  drum(
    pen,
    [
      [0, 1.25 * r],
      [0.05 * l, 1.25 * r],
      [0.07 * l, r],
      [0.38 * l, r],
      [0.45 * l, 0.82 * r],
      [high - 0.02 * l, 0.45 * r],
      [high, 0.42 * r],
    ],
    [dark, dark, shell, shell, plate, dark],
    { cap: joint, n: pen.near ? 16 : 6, ends: 'last' },
  );
  const port = 0.24 * l;
  tube(
    pen,
    [
      [0.9 * r, 0.09 * l],
      [1.22 * r, 0.09 * l],
    ],
    dark,
    { z: port, hole: 0.066 * l, deep: 0.02 * l, cap: charge, shine: 1.3, n: pen.near ? 18 : 6, ends: 'last' },
  );
  for (const side of [-1, 1])
    drum(
      pen,
      [
        [0, 0.075 * l],
        [0.03 * l, 0.095 * l],
        [0.27 * l, 0.095 * l],
        [0.32 * l, 0.05 * l],
      ],
      [dark, steel, plate],
      { x: side * 0.37 * l, y: -side * 0.1 * l, n: pen.near ? 14 : 6, ends: 'last' },
    );
  if (!pen.near) return;
  // Bands round the vessel, more of them on a taller one.
  const bands = Math.round(3 + 0.35 * Math.sqrt(l));
  for (const z of spread(bands, 0.1 * l, 0.375 * l))
    if (Math.abs(z - port) > 0.03 * l) hoop(pen, 'z', [0, 0, z], 1.02 * r, 0.05 * r, 0.016 * l, dark, { n: 16 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    // Slits either side of the port glow with the same light.
    if (i !== 0 && i !== 7)
      pen.b.box(1.0 * r * Math.cos(a), 1.0 * r * Math.sin(a), port, 0.02 * l, 0.02 * l, 0.05 * l, charge, 0.7);
    const at = (d: number, z: number): Vec3 => [d * Math.cos(a), d * Math.sin(a), z];
    rod(pen, at(1.18 * r, 0.04 * l), at(1.08 * r, 0.4 * l), 0.012 * l, plate, { n: 5 });
    rod(pen, at(0.25 * r, high - 0.01 * l), at(0.25 * r, high + (0.03 + 0.012 * (i % 3)) * l), 0.008 * l, warning, {
      n: 6,
    });
  }
  for (const side of [-1, 1]) {
    const x = side * 0.37 * l,
      y = -side * 0.1 * l;
    pipe(
      pen,
      [
        [x, y, 0.31 * l],
        [x, y, 0.42 * l],
        [side * 0.18 * l, 0.5 * y, 0.42 * l],
        [side * 0.1 * l, 0.2 * y, 0.42 * l],
      ],
      0.024 * l,
      brass,
      { n: 8 },
    );
    pipe(
      pen,
      [
        [x, y - side * 0.08 * l, 0.06 * l],
        [x, -side * 0.24 * l, 0.06 * l],
        [side * 0.1 * l, -side * 0.24 * l, 0.06 * l],
        [side * 0.06 * l, -side * 0.15 * l, 0.06 * l],
      ],
      0.018 * l,
      steel,
      { n: 8 },
    );
    for (const z of [0.09 * l, 0.21 * l]) hoop(pen, 'z', [x, y, z], 0.097 * l, 0.01 * l, 0.014 * l, dark, { n: 12 });
    block(
      pen,
      [x - 0.07 * l, x + 0.07 * l],
      [side * 0.15 * l - 0.05 * l, side * 0.15 * l + 0.05 * l],
      [0, 0.11 * l],
      shell,
      { cap: dark },
    );
    pen.b.box(x, side * 0.15 * l + 0.052 * l, 0.075 * l, 0.09 * l, 0.005 * l, 0.02 * l, charge, 0.8);
  }
  if (l < 20) return;
  railing(
    pen,
    [
      [-0.45 * l, 0.95 * w, 0],
      [0.45 * l, 0.95 * w, 0],
    ],
    10,
  );
  door(pen, [0.37 * l, 0.201 * l, 0], 'y', 1);
  // A gallery round the vessel, at the height of the port.
  const deck = 0.13 * l,
    ring = 1.42 * r;
  hoop(pen, 'z', [0, 0, deck], 1.24 * r, 0.4 * r, 0.006 * l, steel, { n: 20 });
  railing(
    pen,
    spread(9, 0, 2 * Math.PI).map((a): Vec3 => [ring * Math.cos(a), ring * Math.sin(a), deck]),
    2,
  );
  if (l > 100) windows(pen, 4, [0.32 * l, 0.42 * l], 0.202 * l, 0.05 * l);
}
