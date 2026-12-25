import {
  dark,
  door,
  drum,
  extrude,
  flame,
  joint,
  plate,
  railing,
  rod,
  shell,
  spread,
  steel,
  tube,
  axle,
  warning,
  windows,
  type Pen,
  type Span,
} from '../shapes';

/** A block of maneuvering nozzles: aft, to both sides and out of the hull. */
export function thrusters(pen: Pen, l: number) {
  const w = 0.24 * l,
    top = 0.25 * l;
  // A wedge that parts the way ahead, with the nozzles behind it.
  extrude(
    pen,
    'y',
    [
      [-0.33 * l, -0.03 * l],
      [0.5 * l, -0.03 * l],
      [0.5 * l, 0.02 * l],
      [0.2 * l, top],
      [-0.26 * l, top],
      [-0.33 * l, 0.19 * l],
    ],
    [-w, w],
    shell,
    { cut: 0.03 * l },
  );
  const n = pen.near ? pen.steps : 6;
  const bell = (r: number, from: number, to: number) => [
    [from, 0.62 * r],
    [from + 0.35 * (to - from), 0.7 * r],
    [to, r],
  ];
  const glow = { cap: flame, shine: pen.near ? 1.1 : 0.7, n, ends: 'last' as const };
  for (const y of [-0.115 * l, 0.115 * l]) {
    const r = 0.088 * l;
    tube(pen, bell(r, -0.3 * l, -0.5 * l), [dark, steel], {
      y,
      z: 0.11 * l,
      ...glow,
      hole: pen.near ? 0.86 * r : 0,
      deep: -0.09 * l,
      floor: 0.55 * r,
    });
  }
  const many = pen.near ? [-0.13 * l, 0.07 * l] : [-0.03 * l];
  for (const side of [-1, 1])
    for (const x of many) {
      const r = 0.068 * l;
      axle(pen, bell(r, side * 0.9 * w, side * (w + 0.075 * l)), [dark, steel], {
        x,
        z: 0.1 * l,
        ...glow,
        hole: pen.near ? 0.84 * r : 0,
        deep: side * 0.05 * l,
        floor: 0.6 * r,
      });
    }
  if (!pen.near) return;
  const r = 0.06 * l;
  drum(pen, bell(r, top - 0.02 * l, top + 0.055 * l), [dark, steel], {
    x: -0.05 * l,
    ...glow,
    hole: 0.84 * r,
    deep: 0.045 * l,
    floor: 0.6 * r,
  });
  // Plates over the wedge, tanks at the foot, and a stripe that warns the crew.
  for (const side of [-1, 1]) {
    const wide = (a: number, b: number): Span => (side > 0 ? [a, b] : [-b, -a]);
    extrude(
      pen,
      'y',
      [
        [0.16 * l, 0.0],
        [0.44 * l, 0.0],
        [0.44 * l, 0.03 * l],
        [0.2 * l, 0.2 * l],
        [0.16 * l, 0.2 * l],
      ],
      wide(w - 0.01 * l, w + 0.02 * l),
      plate,
      { cut: 0.008 * l },
    );
    tube(
      pen,
      [
        [-0.24 * l, 0.018 * l],
        [-0.22 * l, 0.03 * l],
        [0.12 * l, 0.03 * l],
        [0.14 * l, 0.018 * l],
      ],
      [steel, dark, steel],
      { y: side * (w + 0.02 * l), z: 0.005 * l, n: 8 },
    );
    // Plates lie on the slope of the wedge, two either side of a gap.
    for (const [a, b] of [
      [0.1, 0.46],
      [0.52, 0.9],
    ]) {
      const on = (t: number, off: number) => [(0.5 - 0.3 * t + 0.61 * off) * l, (0.02 + 0.23 * t + 0.79 * off) * l];
      extrude(pen, 'y', [on(a, -0.01), on(b, -0.01), on(b, 0.012), on(a, 0.012)], wide(0.02 * l, 0.21 * l), plate, {
        cut: 0.005 * l,
      });
    }
    pen.b.box(-0.2 * l, side * 0.17 * l, top, 0.1 * l, 0.03 * l, 0.008 * l, warning);
    rod(pen, [-0.31 * l, side * 0.2 * l, 0.2 * l], [0.1 * l, side * 0.2 * l, top], 0.012 * l, joint, { n: 5 });
    if (l < 50) continue;
    door(pen, [0.3 * l, side * (w + 0.02 * l), 0.01 * l], 'y', side);
    windows(pen, 6, [0.18 * l, 0.27 * l], side * (w + 0.02 * l), 0.09 * l);
    railing(
      pen,
      [
        [-0.24 * l, side * 0.9 * w, top],
        [0.16 * l, side * 0.9 * w, top],
      ],
      10,
    );
  }
  for (const y of spread(4, -0.6 * w, 0.6 * w)) pen.b.box(0.08 * l, y, top, 0.12 * l, 0.05 * l, 0.012 * l, dark);
}
