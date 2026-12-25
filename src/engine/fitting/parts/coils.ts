import type { Vec3 } from '../../../lib/astro/kepler';
import type { Size } from '../../../lib/fitting/hardpoints';
import {
  base,
  block,
  bore,
  brass,
  charge,
  dark,
  drum,
  extrude,
  eye,
  hoop,
  joint,
  plate,
  ringRadius,
  rod,
  shell,
  spread,
  steel,
  tube,
  type Pen,
} from '../shapes';

// The kinetic guns of The Black Ship. A coil gun is a slim barrel in open
// rings, the point defense a pair of short barrels, and a mass driver a square
// frame with a mouth that a truck could drive into.

/** A thin barrel held by three rods through a row of open coils. */
export function coilGun(pen: Pen, l: number, size: Size, fixed: boolean): Vec3[] {
  const c = 0.052 * l,
    r = ringRadius[size],
    axis = fixed ? 1.25 * c : 0.22 * r + 1.7 * c,
    back = -0.36 * l,
    muzzle = 0.62 * l;
  if (!fixed) {
    base(pen, size);
    for (const side of [-1, 1])
      extrude(
        pen,
        'y',
        [
          [-0.75 * r, 0.12 * r],
          [0.75 * r, 0.12 * r],
          [0.3 * r, axis + 0.7 * c],
          [-0.3 * r, axis + 0.7 * c],
        ],
        side > 0 ? [1.35 * c, 1.75 * c] : [-1.75 * c, -1.35 * c],
        plate,
        { cut: 0.08 * c },
      );
  }
  // The breech, with a sloped back and the box of slugs on its shoulder.
  extrude(
    pen,
    'y',
    [
      [back, axis - 0.7 * c],
      [0, axis - 1.1 * c],
      [0.04 * l, axis - 0.6 * c],
      [0.04 * l, axis + 0.6 * c],
      [0, axis + 1.1 * c],
      [back + 0.06 * l, axis + 0.9 * c],
    ],
    [-1.1 * c, 1.1 * c],
    shell,
    { cut: 0.12 * c },
  );
  tube(
    pen,
    [
      [0, 0.42 * c],
      [muzzle, 0.42 * c],
    ],
    steel,
    { z: axis, hole: pen.near ? 0.28 * c : 0, ends: 'last', cap: bore, n: pen.near ? 10 : 5 },
  );
  if (!pen.near) {
    for (const x of spread(3, 0.14 * l, 0.56 * l))
      hoop(pen, 'x', [x, 0, axis], 0.86 * c, 0.4 * c, 0.05 * l, dark, { n: 4 });
    return [[muzzle, 0, axis]];
  }
  const rings = spread(7, 0.09 * l, 0.57 * l);
  for (const [i, x] of rings.entries()) {
    hoop(pen, 'x', [x, 0, axis], 0.86 * c, 0.42 * c, 0.03 * l, i % 2 ? dark : brass, { n: 10 });
    hoop(pen, 'x', [x + 0.021 * l, 0, axis], 0.62 * c, 0.16 * c, 0.008 * l, charge, { glow: 0.8, n: 8 });
  }
  for (const a of [0.5, 1.17, 1.83])
    rod(
      pen,
      [0.02 * l, 1.05 * c * Math.cos(a * Math.PI), axis + 1.05 * c * Math.sin(a * Math.PI)],
      [0.59 * l, 1.05 * c * Math.cos(a * Math.PI), axis + 1.05 * c * Math.sin(a * Math.PI)],
      0.09 * c,
      steel,
      { n: 4 },
    );
  block(pen, [back + 0.08 * l, -0.06 * l], [-0.7 * c, 0.7 * c], [axis + 0.8 * c, axis + 1.5 * c], dark, { cap: joint });
  pen.b.box(-0.03 * l, 0.75 * c, axis + 1.15 * c, 0.02 * l, 0.3 * c, 0.3 * c, eye, 1);
  if (fixed) block(pen, [back + 0.05 * l, 0.02 * l], [-1.35 * c, 1.35 * c], [-0.02 * l, 0.5 * c], dark);
  return [[muzzle, 0, axis]];
}

/** Two short barrels under a round cap, with a sensor drum behind. It is seen by the score, so it stays simple. */
export function kineticDefense(pen: Pen, l: number): Vec3[] {
  const axis = 0.24 * l,
    end = 0.5 * l;
  base(pen, 'S');
  drum(
    pen,
    [
      [0.03 * l, 0.27 * l],
      [0.13 * l, 0.27 * l],
      [0.3 * l, 0.19 * l],
      [0.35 * l, 0.1 * l],
    ],
    [dark, shell, plate],
    { ends: 'last', cap: dark, n: pen.near ? pen.steps : 6 },
  );
  // The magazine hangs off the back, so the mount keeps its balance.
  block(pen, [-0.44 * l, -0.16 * l], [-0.15 * l, 0.15 * l], [0.06 * l, 0.29 * l], dark, { cap: shell });
  const lanes = [-0.085 * l, 0.085 * l];
  for (const y of lanes) {
    tube(
      pen,
      [
        [0.14 * l, 0.05 * l],
        [0.33 * l, 0.045 * l],
        [0.34 * l, 0.062 * l],
        [end, 0.062 * l],
      ],
      [steel, dark, dark],
      { y, z: axis, hole: pen.near ? 0.045 * l : 0, deep: 0.05 * l, cap: bore, ends: 'last', n: pen.near ? 10 : 5 },
    );
    // Slots in the flash hider.
    if (pen.near)
      for (const x of [0.38 * l, 0.43 * l]) pen.b.box(x, y, axis + 0.062 * l, 0.02 * l, 0.03 * l, 0.012 * l, steel);
  }
  if (!pen.near) return lanes.map((y) => [end, y, axis]);
  drum(
    pen,
    [
      [0.34 * l, 0.07 * l],
      [0.4 * l, 0.07 * l],
    ],
    plate,
    { x: -0.05 * l, cap: joint, ends: 'last', n: 12 },
  );
  pen.b.box(0.18 * l, 0, 0.31 * l, 0.05 * l, 0.06 * l, 0.04 * l, eye, 1.1);
  for (const x of spread(4, -0.4 * l, -0.2 * l)) pen.b.box(x, 0, 0.292 * l, 0.02 * l, 0.26 * l, 0.012 * l, brass);
  return lanes.map((y) => [end, y, axis]);
}

/** Square coils round a square bore: slow, heavy, and nothing like a MAC. */
export function massDriver(pen: Pen, l: number, size: Size, fixed: boolean): Vec3[] {
  const c = 0.075 * l,
    r = ringRadius[size],
    axis = fixed ? 1.15 * c : 0.25 * r + 1.35 * c,
    back = -0.36 * l,
    muzzle = 0.6 * l;
  if (!fixed) {
    base(pen, size);
    for (const side of [-1, 1])
      extrude(
        pen,
        'y',
        [
          [-0.8 * r, 0.12 * r],
          [0.8 * r, 0.12 * r],
          [0.4 * r, axis + 0.3 * c],
          [-0.4 * r, axis + 0.3 * c],
        ],
        side > 0 ? [1.2 * c, 1.55 * c] : [-1.55 * c, -1.2 * c],
        plate,
        { cut: pen.near ? 0.06 * c : 0 },
      );
  }
  const square = (k: number) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([y, z]) => [y * k * c, axis + z * k * c]);
  extrude(pen, 'x', square(1.05), [back, -0.04 * l], shell, { cut: pen.near ? 0.2 * c : 0, cap: dark });
  // Four rails carry the lump. The space between them stays open.
  for (const y of [-0.72 * c, 0.72 * c])
    for (const z of [-0.72 * c, 0.72 * c])
      pen.b.box((muzzle - 0.05 * l) / 2, y, axis + z, muzzle + 0.03 * l, 0.26 * c, 0.26 * c, steel);
  // The floor of the bore, so that a shot leaves from something.
  extrude(pen, 'x', square(0.4), [-0.06 * l, 0.02 * l], bore);
  if (!pen.near) {
    for (const x of spread(3, 0.06 * l, 0.57 * l)) pen.b.box(x, 0, axis, 0.05 * l, 2.2 * c, 2.2 * c, dark);
    return [[muzzle, 0, axis]];
  }
  const frames = spread(8, 0.04 * l, 0.57 * l);
  for (const [i, x] of frames.entries())
    for (const [y, z, w, h] of [
      [0, 0.98, 2.2, 0.3],
      [0, -0.98, 2.2, 0.3],
      [0.98, 0, 0.3, 1.7],
      [-0.98, 0, 0.3, 1.7],
    ])
      pen.b.box(x, y * c, axis + z * c, 0.034 * l, w * c, h * c, i % 2 ? dark : shell);
  for (const x of frames.slice(0, -1))
    for (const side of [-1, 1])
      pen.b.box(x + 0.037 * l, side * 0.98 * c, axis, 0.012 * l, 0.12 * c, 0.9 * c, charge, 0.7);
  // A slug on the loading tray, and the arm that lifts it.
  block(pen, [back + 0.05 * l, back + 0.2 * l], [-0.5 * c, 0.5 * c], [axis + 1.05 * c, axis + 1.25 * c], dark);
  tube(
    pen,
    [
      [back + 0.07 * l, 0.3 * c],
      [back + 0.17 * l, 0.3 * c],
      [back + 0.19 * l, 0.12 * c],
    ],
    brass,
    { z: axis + 1.5 * c, n: 8 },
  );
  if (fixed)
    for (const x of [-0.2 * l, 0.1 * l, 0.4 * l])
      block(pen, [x - 0.02 * l, x + 0.02 * l], [-1.35 * c, 1.35 * c], [-0.02 * l, 0.5 * c], dark);
  return [[muzzle, 0, axis]];
}
