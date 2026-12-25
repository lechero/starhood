import {
  ball,
  block,
  brass,
  charge,
  dark,
  door,
  drum,
  joint,
  pipe,
  plate,
  railing,
  shell,
  spread,
  type Pen,
} from '../../shapes';

/** Two generators on one bed. The far dome stands higher, so the fields lie one inside the other. */
export function twinShield(pen: Pen, l: number) {
  const w = 0.26 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.01 * l], dark, { cap: joint, cut: 0.05 * l });
  for (const [side, high] of [
    [-1, 0.42 * l],
    [1, 0.3 * l],
  ]) {
    const x = side * 0.25 * l,
      r = 0.19 * l;
    const discs = pen.near ? 6 : 2;
    drum(
      pen,
      [
        [0, 0.8 * r],
        [0.12 * high, 0.6 * r],
        [0.8 * high, 0.34 * r],
      ],
      [shell, dark],
      { x, ends: 'none', n: pen.near ? 18 : 6 },
    );
    for (const z of spread(discs, 0.2 * high, 0.68 * high))
      drum(
        pen,
        [
          [z - 0.012 * l, 0.5 * r],
          [z, 0.72 * r],
          [z + 0.012 * l, 0.5 * r],
        ],
        [dark, plate],
        { x, n: pen.near ? 18 : 6 },
      );
    drum(
      pen,
      [
        [0.78 * high, 0.4 * r],
        [0.84 * high, 0.94 * r],
        [0.88 * high, r],
        [0.93 * high, r],
        [high, 0.8 * r],
        [1.08 * high, 0.3 * r],
      ],
      [dark, shell, charge, plate, shell],
      { x, glow: [0, 0, 1, 0, 0], ends: 'last', n: pen.near ? 20 : 6 },
    );
    if (!pen.near) continue;
    for (const y of [-0.8 * w, 0.8 * w]) {
      drum(
        pen,
        [
          [0, 0.05 * l],
          [0.03 * l, 0.035 * l],
          [0.13 * l, 0.028 * l],
        ],
        [shell, dark],
        { x: x + side * 0.12 * l, y, n: 10, ends: 'last' },
      );
      ball(pen, x + side * 0.12 * l, y, 0.15 * l, 0.03 * l, charge, 0.8, 10);
    }
  }
  if (!pen.near) return;
  // The bridge that keeps the two in step.
  pipe(
    pen,
    [
      [-0.25 * l, 0, 0.1 * l],
      [0, 0, 0.13 * l],
      [0.25 * l, 0, 0.1 * l],
    ],
    0.022 * l,
    brass,
    { n: 8 },
  );
  block(pen, [-0.05 * l, 0.05 * l], [0.62 * w, 0.8 * w], [0, 0.07 * l], shell, { cap: plate });
  for (const x of [-0.022 * l, 0.022 * l])
    pen.b.box(x, 0.805 * w, 0.045 * l, 0.03 * l, 0.004 * l, 0.02 * l, charge, 0.9);
  for (const y of [-0.96 * w, 0.96 * w])
    railing(
      pen,
      [
        [-0.44 * l, y, 0.01 * l],
        [0.44 * l, y, 0.01 * l],
      ],
      8,
    );
  door(pen, [0.02 * l, 0.62 * w, 0.01 * l], 'y', -1);
}
