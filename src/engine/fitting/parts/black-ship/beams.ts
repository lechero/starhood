import type { Vec3 } from '../../../../lib/astro/kepler';
import type { Size } from '../../../../lib/fitting/hardpoints';
import {
  ball,
  base,
  block,
  brass,
  charge,
  dark,
  door,
  drum,
  ember,
  extrude,
  glass,
  hoop,
  joint,
  plasma,
  plate,
  railing,
  ringRadius,
  rod,
  shell,
  spread,
  steel,
  tube,
  windows,
  type Pen,
} from '../../shapes';

// Beams. A laser is all eye. A particle gun is a stack of rings that ends in
// a needle. The pulse beam is three long rails round a light.

/** Cheeks either side of a gun on a ring, with a door and windows on a large one. */
function yoke(pen: Pen, r: number, y: number, top: number) {
  for (const side of [-1, 1]) {
    extrude(
      pen,
      'y',
      [
        [-0.78 * r, 0.12 * r],
        [0.72 * r, 0.12 * r],
        [0.34 * r, top],
        [-0.42 * r, top],
      ],
      side > 0 ? [y, y + 0.2 * r] : [-y - 0.2 * r, -y],
      plate,
      { cut: pen.near ? 0.04 * r : 0 },
    );
    if (r < 10 || !pen.near) continue;
    door(pen, [-0.1 * r, side * (y + 0.2 * r), 0.16 * r], 'y', side);
    windows(pen, 5, [-0.3 * r, 0.3 * r], side * (y + 0.2 * r), 0.6 * top);
  }
}

/** A thick short barrel with a glass eye, and a collar of fins that stays hot after the shot. */
export function laserGun(pen: Pen, l: number, size: Size): Vec3[] {
  const c = 0.088 * l,
    r = ringRadius[size],
    axis = 0.24 * r + 1.25 * c,
    muzzle = 0.52 * l,
    back = -0.42 * l;
  base(pen, size);
  yoke(pen, r, 1.3 * c, axis + 0.35 * c);
  tube(
    pen,
    [
      [back, 0.55 * c],
      [back + 0.05 * l, 0.95 * c],
      [0.12 * l, 1.05 * c],
      [0.16 * l, 0.8 * c],
      [0.36 * l, 0.8 * c],
      [0.4 * l, 1.12 * c],
      [muzzle, 1.02 * c],
    ],
    [dark, shell, dark, joint, plate, shell],
    {
      z: axis,
      hole: 0.86 * c,
      deep: 0.55 * c,
      cap: steel,
      ends: 'last',
      n: pen.near ? pen.steps : 6,
    },
  );
  if (!pen.near) return [[muzzle, 0, axis]];
  // The lens stands in the hood, with a small bright heart behind the glass.
  ball(pen, muzzle - 0.62 * c, 0, axis, 0.56 * c, glass, 0.5, 14);
  ball(pen, muzzle - 0.36 * c, 0, axis, 0.34 * c, charge, 1.5, 10);
  for (const [i, x] of spread(7, 0.18 * l, 0.34 * l).entries())
    hoop(pen, 'x', [x, 0, axis], 0.98 * c, 0.34 * c, 0.007 * l, i % 2 ? dark : ember, {
      glow: i % 2 ? 0 : 0.45,
      n: 16,
    });
  // Coolant runs back from the collar to two bottles.
  for (const side of [-1, 1]) {
    rod(pen, [0.18 * l, side * 0.9 * c, axis + 0.5 * c], [-0.2 * l, side * 0.8 * c, axis + 0.85 * c], 0.1 * c, brass, {
      n: 6,
    });
    tube(
      pen,
      [
        [-0.34 * l, 0.12 * c],
        [-0.32 * l, 0.26 * c],
        [-0.18 * l, 0.26 * c],
        [-0.16 * l, 0.12 * c],
      ],
      steel,
      { y: side * 0.62 * c, z: axis + 1.05 * c, n: 10 },
    );
  }
  if (r > 10)
    railing(
      pen,
      spread(8, 0.62 * Math.PI, 1.38 * Math.PI).map((a): Vec3 => [
        0.8 * r * Math.cos(a),
        0.8 * r * Math.sin(a),
        0.16 * r,
      ]),
      3,
    );
  return [[muzzle, 0, axis]];
}

/** Rings that shrink toward a needle, behind them the loop that brings the particles up to speed. */
export function particleGun(pen: Pen, l: number, size: Size, fixed: boolean): Vec3[] {
  const c = 0.05 * l,
    r = ringRadius[size],
    loop = fixed ? 1.9 * c : 2 * c,
    axis = fixed ? 1.4 * c : 0.25 * r + 1.9 * c,
    back = -0.4 * l,
    muzzle = 0.58 * l;
  if (fixed)
    for (const x of spread(pen.near ? 5 : 2, -0.3 * l, 0.3 * l))
      block(pen, [x - 0.02 * l, x + 0.02 * l], [-1.7 * c, 1.7 * c], [-0.02 * l, 0.9 * c], dark);
  else {
    base(pen, size);
    yoke(pen, r, 1.25 * c, axis);
  }
  tube(
    pen,
    [
      [back, 0.5 * c],
      [back + 0.03 * l, 1.05 * c],
      [-0.02 * l, 1.05 * c],
      [0.05 * l, 0.62 * c],
      [0.5 * l, 0.34 * c],
      [muzzle, 0.2 * c],
    ],
    [dark, shell, shell, dark, steel],
    { z: axis, cap: plasma, shine: 1.2, ends: 'both', n: pen.near ? pen.steps : 5 },
  );
  // The loop stands across the breech.
  hoop(pen, 'x', [-0.24 * l, 0, axis], loop * 0.86, 0.34 * c, 0.05 * l, plate, { n: pen.near ? 24 : 6 });
  if (!pen.near) return [[muzzle, 0, axis]];
  hoop(pen, 'x', [-0.24 * l, 0, axis], loop * 0.86, 0.38 * c, 0.012 * l, plasma, { glow: 1, n: 24 });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.2,
      at = (d: number, x: number): Vec3 => [x, d * Math.cos(a), axis + d * Math.sin(a)];
    rod(pen, at(1.0 * c, -0.24 * l), at(loop * 0.78, -0.24 * l), 0.1 * c, steel, { n: 5 });
  }
  const rings = 9;
  for (const [i, x] of spread(rings, 0.06 * l, 0.5 * l).entries()) {
    const k = 1.15 - (0.62 * i) / rings;
    hoop(pen, 'x', [x, 0, axis], k * c, 0.26 * c, 0.013 * l, i % 2 ? dark : shell, { n: 14 });
    if (i % 2 === 0)
      hoop(pen, 'x', [x + 0.012 * l, 0, axis], k * 0.8 * c, 0.1 * c, 0.005 * l, plasma, { glow: 0.9, n: 10 });
  }
  if (r > 10 && !fixed)
    railing(
      pen,
      spread(8, 0.65 * Math.PI, 1.35 * Math.PI).map((a): Vec3 => [
        0.82 * r * Math.cos(a),
        0.82 * r * Math.sin(a),
        0.16 * r,
      ]),
      3,
    );
  return [[muzzle, 0, axis]];
}

/** Three rails as long as a street, held by collars, with the light running between them. */
export function pulseBeam(pen: Pen, l: number, size: Size, fixed: boolean): Vec3[] {
  const c = 0.03 * l,
    r = ringRadius[size],
    axis = fixed ? 1.5 * c : 0.3 * r + 1.9 * c,
    back = -0.44 * l,
    muzzle = 0.54 * l;
  if (!fixed) {
    base(pen, size);
    if (pen.near)
      drum(
        pen,
        [
          [0.12 * r, 0.92 * r],
          [0.34 * r, 0.88 * r],
          [axis - 0.5 * c, 0.6 * r],
        ],
        [dark, shell],
        { ends: 'last', cap: dark, n: 22 },
      );
    yoke(pen, r, 1.75 * c, axis + 0.5 * c);
  }
  // The heart at the back, where the charge gathers.
  tube(
    pen,
    [
      [back, 0.7 * c],
      [back + 0.03 * l, 1.45 * c],
      [back + 0.1 * l, 1.6 * c],
      [back + 0.115 * l, 1.6 * c],
      [back + 0.2 * l, 1.45 * c],
      [back + 0.24 * l, 0.8 * c],
    ],
    [dark, shell, charge, shell, dark],
    { z: axis, glow: [0, 0, 1.1, 0, 0], cap: joint, n: pen.near ? 22 : 4 },
  );
  // The light, from the heart to just behind the mouth.
  tube(
    pen,
    [
      [back + 0.22 * l, 0.34 * c],
      [muzzle, 0.34 * c],
    ],
    charge,
    { z: axis, glow: 0.9, cap: charge, shine: 1.6, ends: 'last', n: pen.near ? 10 : 4 },
  );
  for (const a of [0.5, 1.17, 1.83]) {
    const y = 0.98 * c * Math.cos(a * Math.PI),
      z = axis + 0.98 * c * Math.sin(a * Math.PI);
    tube(
      pen,
      [
        [back + 0.18 * l, 0.42 * c],
        [muzzle - 0.05 * l, 0.36 * c],
        [muzzle, 0.14 * c],
      ],
      [plate, shell],
      { y, z, n: pen.near ? 8 : 3, ends: 'last' },
    );
  }
  const collars = spread(pen.near ? 9 : 1, back + 0.28 * l, muzzle - 0.08 * l);
  for (const [i, x] of collars.entries()) {
    hoop(pen, 'x', [x, 0, axis], 1.42 * c, 0.3 * c, 0.016 * l, i % 2 ? dark : shell, { n: pen.near ? 18 : 4 });
    // These light up one after the other while she charges.
    if (pen.near) hoop(pen, 'x', [x + 0.011 * l, 0, axis], 1.4 * c, 0.12 * c, 0.004 * l, charge, { glow: 1.1, n: 18 });
  }
  if (!pen.near) return [[muzzle, 0, axis]];
  for (const side of [-1, 1]) {
    rod(
      pen,
      [back + 0.06 * l, side * 1.5 * c, axis - 0.6 * c],
      [0.2 * l, side * 1.55 * c, axis - 0.6 * c],
      0.13 * c,
      brass,
      { n: 6 },
    );
    if (fixed)
      for (const x of spread(6, -0.34 * l, 0.36 * l))
        block(
          pen,
          [x - 0.012 * l, x + 0.012 * l],
          side > 0 ? [0.5 * c, 1.8 * c] : [-1.8 * c, -0.5 * c],
          [-0.012 * l, axis - 0.8 * c],
          dark,
        );
  }
  if (!fixed) for (const side of [-1, 1]) windows(pen, 5, [-0.16 * r, 0.16 * r], side * 0.905 * r, 0.24 * r);
  return [[muzzle, 0, axis]];
}
