import type { Vec3 } from '../../../lib/astro/kepler';
import type { Size } from '../../../lib/fitting/hardpoints';
import {
  ball,
  base,
  block,
  bore,
  dark,
  door,
  drum,
  extrude,
  hoop,
  joint,
  plasma,
  plate,
  pulse,
  railing,
  ringRadius,
  rod,
  shell,
  spread,
  steel,
  tube,
  windows,
  type Pen,
} from '../shapes';

// Plasma guns, with a ribbed barrel and a glowing throat, and pulse guns, a
// short cluster of lenses. Neither can be taken for a MAC at any distance.

/** Ribs round a wide barrel, a bottle that holds the plasma, and a bell mouth. */
export function plasmaGun(pen: Pen, length: number, size: Size, fixed: boolean): Vec3[] {
  const l = length,
    c = 0.052 * l,
    r = ringRadius[size];
  const axis = fixed ? 1.15 * c : Math.max(0.62 * r, 0.2 * r + 1.6 * c);
  const back = -0.36 * l,
    muzzle = 0.6 * l,
    throat = fixed ? 0.02 * l : Math.max(0.5 * r, 0.06 * l);
  if (!fixed) {
    base(pen, size);
    // A round housing, low at the front.
    drum(
      pen,
      [
        [0.12 * r, 0.86 * r],
        [0.3 * r, 0.9 * r],
        [axis * 0.85, 0.78 * r],
        [axis + 0.5 * c, 0.5 * r],
      ],
      [dark, shell, shell],
      { ends: 'last', cap: dark, n: pen.near ? 20 : 6 },
    );
  } else block(pen, [back + 0.04 * l, 0.3 * l], [-1.1 * c, 1.1 * c], [-0.02 * l, 0.5 * c], dark);
  // The bottle: two round tanks with a lit band where they meet.
  tube(
    pen,
    [
      [back, 0.5 * c],
      [back + 0.5 * c, 1.15 * c],
      [back + 1.8 * c, 1.5 * c],
      [back + 2.05 * c, 1.5 * c],
      [back + 3.4 * c, 1.15 * c],
      [throat, 0.95 * c],
    ],
    [dark, shell, plasma, shell, dark],
    { z: axis, glow: [0, 0, 0.8, 0, 0], cap: joint, n: pen.near ? pen.steps : 5 },
  );
  // The barrel narrows a little and then opens into a bell.
  tube(
    pen,
    [
      [throat - 0.5 * c, 0.8 * c],
      [muzzle - 1.9 * c, 0.62 * c],
      [muzzle - 1.5 * c, 0.7 * c],
      [muzzle, 1.12 * c],
    ],
    [joint, dark, shell],
    { z: axis, hole: 0.9 * c, deep: 0.7 * c, cap: plasma, shine: 1.3, ends: 'last', n: pen.near ? pen.steps : 5 },
  );
  if (!pen.near) return [[muzzle, 0, axis]];
  // The glow deepens towards a small bright heart.
  tube(
    pen,
    [
      [muzzle - 0.68 * c, 0.5 * c],
      [muzzle - 0.3 * c, 0.12 * c],
    ],
    plasma,
    { z: axis, glow: 2, ends: 'last' },
  );
  const ribs = Math.round(5 + 0.5 * Math.sqrt(l));
  spread(ribs, throat + 0.2 * c, muzzle - 2.2 * c).forEach((x, i) => {
    const wide = 1.22 * c - (0.3 * c * i) / ribs;
    tube(
      pen,
      [
        [x - 0.16 * c, 0.6 * c],
        [x - 0.08 * c, wide],
        [x + 0.08 * c, wide],
        [x + 0.16 * c, 0.6 * c],
      ],
      [dark, plate, dark],
      { z: axis, ends: 'none', n: 14 },
    );
  });
  // Feed pipes from the bottle to the bell.
  for (const side of [-1, 1])
    rod(
      pen,
      [back + 2 * c, side * 1.3 * c, axis - 0.5 * c],
      [muzzle - 1.4 * c, side * 0.75 * c, axis - 0.45 * c],
      0.13 * c,
      steel,
      { n: 6 },
    );
  if (fixed) {
    for (const x of [back + 1.9 * c, throat + 2 * c, 0.27 * l])
      block(pen, [x - 0.3 * c, x + 0.3 * c], [-1.45 * c, 1.45 * c], [-0.02 * l, 0.85 * c], shell);
    return [[muzzle, 0, axis]];
  }
  for (const side of [-1, 1]) {
    extrude(
      pen,
      'y',
      [
        [-0.5 * r, 0.16 * r],
        [0.55 * r, 0.16 * r],
        [0.3 * r, axis + 0.5 * c],
        [-0.3 * r, axis + 0.5 * c],
      ],
      side > 0 ? [0.72 * r, 0.92 * r] : [-0.92 * r, -0.72 * r],
      plate,
      { cut: 0.05 * r },
    );
    if (r < 10) continue;
    door(pen, [0, side * 0.92 * r, 0.17 * r], 'y', side);
    windows(pen, 4, [-0.22 * r, 0.22 * r], side * 0.92 * r, axis);
  }
  if (r > 10)
    railing(
      pen,
      spread(9, 0.6 * Math.PI, 1.4 * Math.PI).map((a): Vec3 => [
        0.62 * r * Math.cos(a),
        0.62 * r * Math.sin(a),
        axis + 0.2 * c,
      ]),
      3,
    );
  return [[muzzle, 0, axis]];
}

/** Four lenses round a sight, in front of a finned block that soaks up the heat. */
export function pulseGun(pen: Pen, length: number, size: Size, fixed: boolean): Vec3[] {
  const l = length,
    r = ringRadius[size],
    h = 0.15 * l;
  const axis = fixed ? 0.8 * h : Math.max(0.75 * r, 0.2 * r + h);
  const back = -0.46 * l,
    face = 0.3 * l,
    muzzle = 0.5 * l;
  if (!fixed) {
    base(pen, size);
    for (const side of [-1, 1])
      extrude(
        pen,
        'y',
        [
          [-0.7 * r, 0.14 * r],
          [0.7 * r, 0.14 * r],
          [0.4 * r, axis + 0.5 * h],
          [-0.4 * r, axis + 0.5 * h],
        ],
        side > 0 ? [0.98 * h, 1.3 * h] : [-1.3 * h, -0.98 * h],
        plate,
        { cut: 0.06 * h },
      );
  }
  const section = (k: number) =>
    [
      [-k * h, -0.55 * k * h],
      [-0.55 * k * h, -k * h],
      [0.55 * k * h, -k * h],
      [k * h, -0.55 * k * h],
      [k * h, 0.55 * k * h],
      [0.55 * k * h, k * h],
      [-0.55 * k * h, k * h],
      [-k * h, 0.55 * k * h],
    ].map(([y, z]) => [y, z + axis]);
  extrude(pen, 'x', section(0.92), [-0.12 * l, face], shell, { cut: 0.12 * h, cap: dark });
  extrude(pen, 'x', section(0.62), [back, -0.1 * l], joint);
  if (pen.near) {
    for (const x of spread(7, back + 0.02 * l, -0.16 * l))
      extrude(pen, 'x', section(0.84), [x - 0.008 * l, x + 0.012 * l], dark);
    tube(
      pen,
      [
        [face - 0.1 * h, 0.2 * h],
        [face + 0.25 * h, 0.16 * h],
      ],
      joint,
      { z: axis, n: 8 },
    );
    block(pen, [-0.02 * l, 0.14 * l], [-0.35 * h, 0.35 * h], [axis + 0.86 * h, axis + 1.06 * h], dark);
  }
  const out: Vec3[] = [];
  for (const y of [-0.44, 0.44])
    for (const z of [-0.44, 0.44]) {
      const at = { y: y * h, z: axis + z * h };
      const lens = 0.36 * h;
      out.push([muzzle, at.y, at.z]);
      if (!pen.near) {
        tube(
          pen,
          [
            [face, lens],
            [muzzle, lens],
          ],
          shell,
          { ...at, n: 4, ends: 'last', cap: pulse, shine: 0.6 },
        );
        continue;
      }
      tube(
        pen,
        [
          [face - 0.05 * l, lens],
          [face + 0.55 * (muzzle - face), lens],
          [face + 0.6 * (muzzle - face), lens * 1.12],
          [muzzle, lens * 1.12],
        ],
        [steel, shell, plate],
        { ...at, hole: lens * 0.86, deep: 0.35 * h, cap: pulse, shine: 1, ends: 'last' },
      );
      // Glass that stands forward in the hood, and a ring that focuses it.
      ball(pen, muzzle - 0.38 * h, at.y, at.z, lens * 0.5, pulse, 1.6, 8);
      hoop(pen, 'x', [face + 0.3 * (muzzle - face), at.y, at.z], lens * 1.05, lens * 0.25, 0.1 * h, joint);
    }
  if (fixed) block(pen, [-0.3 * l, 0.26 * l], [-0.7 * h, 0.7 * h], [-0.1 * h, 0.3 * h], bore);
  return out;
}
