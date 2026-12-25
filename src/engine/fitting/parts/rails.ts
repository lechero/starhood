import type { Vec3 } from '../../../lib/astro/kepler';
import type { Size } from '../../../lib/fitting/hardpoints';
import {
  base,
  block,
  brass,
  dark,
  door,
  drum,
  extrude,
  joint,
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
  type Span,
} from '../shapes';

// Rail guns: two flat rails with an open slot between them, held by clamps.
// The two largest are batteries, with two pairs of rails on one ring.

/** One pair of rails. The slug runs in the slot between them, which is open above. */
function rails(pen: Pen, [x0, x1]: Span, y: number, z: number, h: number): Vec3 {
  const thick = 0.26 * h,
    gap = 0.36 * h,
    run = x1 - x0;
  const either = (a: number, b: number): Span[] => [
    [y + a, y + b],
    [y - b, y - a],
  ];
  for (const wide of either(gap, gap + thick))
    // Deep at the breech, and cut to a slant at the muzzle.
    extrude(
      pen,
      'y',
      [
        [x0, z - h],
        [x0 + 0.62 * run, z - 0.8 * h],
        [x1 - 1.6 * h, z - 0.7 * h],
        [x1, z - 0.1 * h],
        [x1, z + 0.35 * h],
        [x1 - 0.4 * h, z + 0.7 * h],
        [x0, z + h],
      ],
      wide,
      plate,
      { cut: 0.07 * h },
    );
  if (!pen.near) return [x1, y, z];
  // Bright contact strips along the inside, a little proud of the rails.
  for (const wide of either(gap * 0.7, gap + 0.02 * h))
    extrude(
      pen,
      'y',
      [
        [x0, z - 0.25 * h],
        [x1 - 0.1 * h, z - 0.2 * h],
        [x1 - 0.1 * h, z + 0.25 * h],
        [x0, z + 0.3 * h],
      ],
      wide,
      brass,
    );
  // Yokes keep the rails from flying apart. They pass under the slot.
  const n = Math.round(2 + 0.45 * Math.sqrt(run)),
    out = gap + thick;
  for (const x of spread(n, x0 + 0.12 * run, x1 - 2.6 * h)) {
    const deep = h * (1 - (0.24 * (x - x0)) / run),
      w = 0.32 * h;
    for (const wide of either(out - 0.04 * h, out + 0.24 * h))
      block(pen, [x - w, x + w], wide, [z - deep - 0.2 * h, z + 0.55 * h], dark);
    pen.b.box(x, y, z - deep - 0.05 * h, 2 * w, 2 * out, 0.3 * h, joint);
  }
  return [x1, y, z];
}

export function railGun(pen: Pen, length: number, size: Size, fixed: boolean): Vec3[] {
  const l = length,
    h = 0.045 * l,
    r = ringRadius[size];
  const twin = !fixed && (size === 'L' || size === 'XL');
  const axis = fixed ? 1.15 * h : Math.max(0.42 * r, 0.16 * r + 1.35 * h);
  const back = -0.3 * l,
    muzzle = 0.69 * l;
  const lanes = twin ? [-1.3 * h, 1.3 * h] : [0];
  const half = (twin ? 2.3 : 1.05) * h;
  if (fixed) {
    block(pen, [back, 0.02 * l], [-half, half], [-0.02 * l, axis + 1.25 * h], shell, { cap: plate });
    if (pen.near) {
      block(pen, [0, 0.42 * l], [-0.6 * h, 0.6 * h], [-0.02 * l, 0.12 * h], dark);
      for (const x of [0.16 * l, 0.38 * l])
        block(pen, [x - 0.3 * h, x + 0.3 * h], [-0.45 * h, 0.45 * h], [0, axis - 0.7 * h], joint);
      for (const side of [-1, 1])
        for (const z of [0.55, 1.5])
          rod(pen, [back + 0.4 * h, side * half, z * h], [-0.5 * h, side * half, z * h], 0.2 * h, dark, { n: 6 });
    }
  } else {
    base(pen, size);
    // A low wedge, all slope, so that it cannot be taken for the box of a MAC.
    const wide = Math.max(0.72 * r, half + 0.12 * r),
      top = axis + 1.15 * h;
    if (pen.near)
      drum(
        pen,
        [
          [0.1 * r, 0.78 * r],
          [0.24 * r, 0.78 * r],
        ],
        joint,
        { ends: 'none' },
      );
    extrude(
      pen,
      'z',
      [
        [0.98 * r, -0.5 * half],
        [0.98 * r, 0.5 * half],
        [0.3 * r, wide],
        [-0.6 * r, wide],
        [-0.95 * r, 0.6 * wide],
        [-0.95 * r, -0.6 * wide],
        [-0.6 * r, -wide],
        [0.3 * r, -wide],
      ],
      [0.18 * r, top],
      shell,
      { cut: 0.3 * (top - 0.18 * r), cap: dark, foot: true },
    );
    block(pen, [back, -0.5 * r], [-half, half], [axis - 1.1 * h, axis + 1.1 * h], dark, { cap: shell });
    if (pen.near) {
      for (const side of [-1, 1])
        tube(
          pen,
          [
            [back + 0.05 * l, 0.42 * h],
            [-0.55 * r, 0.42 * h],
          ],
          steel,
          { y: side * (half + 0.4 * h), z: axis - 0.5 * h, n: 8, cap: joint },
        );
      block(pen, [-0.55 * r, -0.15 * r], [-0.3 * r, 0.3 * r], [top - 0.02 * r, top + 0.1 * r], plate, { cap: dark });
      if (r > 10)
        for (const side of [-1, 1]) {
          door(pen, [-0.2 * r, side * wide, 0.19 * r], 'y', side);
          windows(pen, 5, [-0.5 * r, -0.2 * r], side * wide, 0.19 * r + 4.2);
          railing(
            pen,
            [
              [-0.55 * r, side * wide * 0.6, top],
              [0.1 * r, side * wide * 0.6, top],
            ],
            10,
          );
        }
    }
  }
  return lanes.map((y) => rails(pen, [fixed ? -0.02 * l : 0.2 * r, muzzle], y, axis, h));
}
