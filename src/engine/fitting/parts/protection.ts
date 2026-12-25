import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  block,
  charge,
  dark,
  door,
  drum,
  extrude,
  hoop,
  joint,
  pipe,
  plate,
  railing,
  shell,
  spread,
  steel,
  windows,
  brass,
  type Pen,
} from '../shapes';

// Shield emitters and generators, and armor.

/** A stud that glows, held by four claws on a low foot. */
export function emitter(pen: Pen, l: number) {
  const r = 0.19 * l;
  extrude(
    pen,
    'z',
    [
      [-0.5 * l, -0.13 * l],
      [-0.26 * l, -0.32 * l],
      [0.26 * l, -0.32 * l],
      [0.5 * l, -0.13 * l],
      [0.5 * l, 0.13 * l],
      [0.26 * l, 0.32 * l],
      [-0.26 * l, 0.32 * l],
      [-0.5 * l, 0.13 * l],
    ],
    [-0.04 * l, 0.07 * l],
    shell,
    { cut: 0.03 * l, cap: dark, foot: true },
  );
  drum(
    pen,
    [
      [0.06 * l, 1.25 * r],
      [0.12 * l, 1.12 * r],
    ],
    joint,
    { ends: 'last' },
  );
  ball(pen, 0, 0, 0.12 * l, r, charge, 0.7);
  if (!pen.near) return;
  hoop(pen, 'z', [0, 0, 0.13 * l], 1.12 * r, 0.2 * r, 0.03 * l, plate);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2,
      at = (d: number, z: number): Vec3 => [d * r * Math.cos(a), d * r * Math.sin(a), z * l];
    pipe(pen, [at(1.35, 0.05), at(1.25, 0.2), at(0.72, 0.31)], 0.022 * l, steel, { n: 5 });
  }
  for (const x of [-0.38 * l, 0.38 * l]) {
    drum(
      pen,
      [
        [0.06 * l, 0.05 * l],
        [0.09 * l, 0.04 * l],
      ],
      steel,
      { x, n: 8 },
    );
    for (const y of [-0.09 * l, 0.09 * l]) pen.b.box(x, y, 0.072 * l, 0.03 * l, 0.03 * l, 0.02 * l, plate);
  }
}

/** Slabs laid over each other like scales, each one tilted onto the next. */
export function plating(pen: Pen, l: number, layers: number) {
  const w = 0.19 * l,
    thick = 0.011 * l;
  const columns = pen.near ? 5 : 3,
    rows = pen.near ? 3 : 1;
  const slab = (x0: number, x1: number, y0: number, y1: number, z: number, paint: number) =>
    // The forward edge stands on the slab ahead, and slopes down behind.
    extrude(
      pen,
      'y',
      [
        [x0, z - 1.4 * thick],
        [x1, z - 0.4 * thick],
        [x1, z + 1.1 * thick],
        [x1 - 0.8 * thick, z + 1.6 * thick],
        [x0, z + 0.5 * thick],
      ],
      [y0, y1],
      paint,
      { cut: 0.35 * thick },
    );
  const deep = (2 * w) / rows;
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      // Rows are laid like bricks, so that no seam runs straight through.
      const shift = j % 2 ? 0.5 : 0,
        step = l / (columns + (rows > 1 ? 0.62 : 0.12));
      const x0 = -0.5 * l + (i + shift) * step,
        y0 = -w + j * deep;
      slab(
        x0,
        x0 + 1.12 * step,
        y0 + 0.012 * deep,
        y0 + 0.988 * deep,
        0.7 * thick + (j % 2) * 0.15 * thick,
        (i * 2 + j) % 3 ? shell : plate,
      );
      if (!pen.near) continue;
      for (const u of [0.24, 0.72])
        for (const v of [0.12, 0.88])
          pen.b.box(
            x0 + u * step,
            y0 + v * deep,
            0.7 * thick + (0.72 + 0.75 * u) * thick,
            0.9 * thick,
            0.9 * thick,
            0.5 * thick,
            dark,
          );
    }
  // A second belt over the middle of the first.
  for (let k = 1; k < layers; k++)
    for (const x of spread(pen.near ? 4 : 2, -0.27 * l, 0.21 * l)) {
      slab(x - 0.075 * l, x + 0.1 * l, -0.62 * w, 0.62 * w, (0.7 + 1.75 * k) * thick, k % 2 ? plate : shell);
      if (pen.near)
        for (const y of [-0.5 * w, 0, 0.5 * w])
          pen.b.box(x, y, (1.95 + 1.75 * k) * thick, 1.2 * thick, 0.8 * thick, 0.5 * thick, joint);
    }
}

/** A generator: a stack of insulators under a wide lit dome, and four studs that shape the field. */
export function shieldGenerator(pen: Pen, l: number) {
  const w = 0.34 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0], dark, { cap: joint, cut: 0.06 * l });
  const discs = pen.near ? Math.round(3 + 0.35 * Math.sqrt(l)) : 1;
  drum(
    pen,
    [
      [0, 0.21 * l],
      [0.05 * l, 0.17 * l],
      [0.34 * l, 0.09 * l],
    ],
    [shell, dark],
    { ends: 'none' },
  );
  for (const [i, z] of spread(discs, 0.08 * l, 0.3 * l).entries()) {
    const r = (0.2 - (0.05 * i) / discs) * l,
      h = (0.09 * l) / discs;
    drum(
      pen,
      [
        [z - h, 0.8 * r],
        [z, r],
        [z + h, 0.8 * r],
      ],
      [dark, plate],
      { ends: 'both' },
    );
  }
  // The dome, with the field starting from the seam round its edge.
  drum(
    pen,
    [
      [0.33 * l, 0.12 * l],
      [0.355 * l, 0.23 * l],
      [0.375 * l, 0.25 * l],
      [0.395 * l, 0.25 * l],
      [0.43 * l, 0.21 * l],
      [0.47 * l, 0.1 * l],
      [0.48 * l, 0.03 * l],
    ],
    [dark, shell, charge, plate, plate, shell],
    { glow: [0, 0, 0.9, 0, 0, 0] },
  );
  if (!pen.near) return;
  for (const x of [-0.39 * l, 0.39 * l])
    for (const y of [-0.24 * l, 0.24 * l]) {
      drum(
        pen,
        [
          [0, 0.06 * l],
          [0.03 * l, 0.045 * l],
          [0.17 * l, 0.035 * l],
          [0.19 * l, 0.05 * l],
        ],
        [shell, dark, steel],
        { x, y, n: 10 },
      );
      ball(pen, x, y, 0.2 * l, 0.038 * l, charge, 0.8, 10);
      pipe(
        pen,
        [
          [x, y, 0.05 * l],
          [0.5 * x, 0.55 * y, 0.05 * l],
          [0.35 * x, 0.35 * y, 0.05 * l],
        ],
        0.014 * l,
        brass,
        { n: 6 },
      );
    }
  // A console, and the way round the machine.
  block(pen, [-0.09 * l, 0.09 * l], [0.27 * l, 0.31 * l], [0, 0.06 * l], shell, { cap: plate });
  pen.b.box(0, 0.29 * l, 0.062 * l, 0.12 * l, 0.02 * l, 0.004 * l, charge, 0.8);
  if (l > 20) {
    for (const y of [-0.97 * w, 0.97 * w])
      railing(
        pen,
        [
          [-0.42 * l, y, 0],
          [0.42 * l, y, 0],
        ],
        8,
      );
    door(pen, [0.21 * l, 0, 0], 'x', 1);
  }
  if (l > 50) windows(pen, 5, [-0.08 * l, 0.08 * l], 0.31 * l, 0.045 * l);
}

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
