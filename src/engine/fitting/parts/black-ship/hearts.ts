import type { Vec3 } from '../../../../lib/astro/kepler';
import {
  ball,
  block,
  bore,
  brass,
  charge,
  dark,
  door,
  drum,
  ember,
  extrude,
  eye,
  flame,
  hoop,
  hot,
  joint,
  lamp,
  pipe,
  plasma,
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
  type Span,
} from '../../shapes';

// Machinery of The Black Ship. The glow shows how much power runs through a
// part, and its color what kind of part it is.

/** A cell a pilot can carry in two hands: a lit rod between two caps. */
export function powerCell(pen: Pen, l: number) {
  const r = 0.17 * l,
    axis = 1.3 * r;
  block(pen, [-0.46 * l, 0.46 * l], [-0.95 * r, 0.95 * r], [0, 0.45 * r], dark, { cap: joint });
  tube(
    pen,
    [
      [-0.5 * l, 0.6 * r],
      [-0.46 * l, r],
      [-0.27 * l, r],
      [-0.25 * l, 0.72 * r],
      [0.25 * l, 0.72 * r],
      [0.27 * l, r],
      [0.46 * l, r],
      [0.5 * l, 0.6 * r],
    ],
    [steel, shell, dark, charge, dark, shell, steel],
    { z: axis, glow: [0, 0, 0, 1.1, 0, 0, 0], cap: joint },
  );
  for (const x of spread(4, -0.18 * l, 0.18 * l)) hoop(pen, 'x', [x, 0, axis], 0.82 * r, 0.16 * r, 0.018 * l, dark);
  for (const side of [-1, 1]) {
    pipe(
      pen,
      [
        [side * 0.42 * l, 0, axis + 0.95 * r],
        [side * 0.42 * l, 0, axis + 1.5 * r],
        [side * 0.3 * l, 0, axis + 1.5 * r],
        [side * 0.3 * l, 0, axis + 0.95 * r],
      ],
      0.07 * r,
      steel,
      { n: 5 },
    );
    pen.b.box(side * 0.36 * l, -0.98 * r, axis, 0.1 * l, 0.06 * r, 0.3 * r, warning, 0.6);
  }
}

/** One ball of plasma in a cage of coils. */
function heart(pen: Pen, x: number, z: number, r: number, paint: number) {
  ball(pen, x, 0, z, 0.62 * r, paint, 1.5, pen.near ? 14 : 6);
  if (!pen.near) return;
  for (const [axis, k] of [
    ['x', 1],
    ['y', 0.94],
    ['z', 1.04],
  ] as const)
    hoop(pen, axis, [x, 0, z], k * r, 0.14 * r, 0.16 * r, axis === 'z' ? shell : dark, { n: 20 });
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2,
      at = (d: number, h: number): Vec3 => [x + d * r * Math.cos(a), d * r * Math.sin(a), h];
    rod(pen, at(1.12, 0.02 * z), at(0.98, z), 0.09 * r, plate, { n: 6 });
    rod(pen, at(0.98, z), at(0.42, z + 1.15 * r), 0.07 * r, steel, { n: 5 });
  }
}
/** A plasma core: one heart, or three that share a casing. */
export function plasmaCore(pen: Pen, l: number, hearts: number, paint = plasma) {
  const w = 0.27 * l,
    r = hearts > 1 ? 0.145 * l : 0.23 * l,
    z = 1.35 * r;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.01 * l], dark, { cap: joint, cut: 0.05 * l });
  const places = spread(hearts, hearts > 1 ? -0.32 * l : 0, 0.32 * l * +(hearts > 1));
  for (const x of places) {
    drum(
      pen,
      [
        [0, 1.2 * r],
        [0.16 * r, 1.15 * r],
        [0.26 * r, 0.7 * r],
      ],
      [dark, shell],
      { x, ends: 'last', cap: joint, n: pen.near ? 18 : 6 },
    );
    heart(pen, x, z, r, paint);
  }
  if (!pen.near) return;
  // A main as thick as a bus carries the power away on either side.
  for (const side of [-1, 1]) {
    tube(
      pen,
      [
        [-0.45 * l, 0.022 * l],
        [0.45 * l, 0.022 * l],
      ],
      brass,
      { y: side * 0.8 * w, z: 0.04 * l, n: 10 },
    );
    for (const x of places)
      pipe(
        pen,
        [
          [x, side * 0.8 * w, 0.04 * l],
          [x, side * 0.8 * w, z],
          [x, side * 1.06 * r, z],
        ],
        0.014 * l,
        steel,
        { n: 6 },
      );
  }
  railing(
    pen,
    [
      [-0.46 * l, 0.95 * w, 0.01 * l],
      [0.46 * l, 0.95 * w, 0.01 * l],
    ],
    12,
  );
  block(pen, [-0.06 * l, 0.06 * l], [-0.98 * w, -0.85 * w], [0.01 * l, 0.075 * l], shell, { cap: plate });
  pen.b.box(0, -0.845 * w, 0.055 * l, 0.09 * l, 0.004 * l, 0.02 * l, charge, 0.8);
  door(pen, [0.04 * l, -0.98 * w, 0.01 * l], 'y', -1);
}

/** A point of light that nothing may touch, held inside a great ring. */
export function antimatterCore(pen: Pen, l: number) {
  const z = 0.3 * l,
    r = 0.25 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-0.3 * l, 0.3 * l], [-0.02 * l, 0.01 * l], dark, { cap: joint, cut: 0.06 * l });
  hoop(pen, 'y', [0, 0, z], r, 0.07 * l, 0.12 * l, shell, { n: 32 });
  hoop(pen, 'y', [0, 0, z], 0.87 * r, 0.012 * l, 0.05 * l, charge, { glow: 1, n: 32 });
  ball(pen, 0, 0, z, 0.035 * l, 0xffffff, 2.4, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.26;
    const at = (d: number): Vec3 => [d * Math.cos(a), 0, z + d * Math.sin(a)];
    rod(pen, at(0.84 * r), at(0.26 * r), 0.012 * l, steel, { n: 6 });
    ball(pen, ...at(0.26 * r), 0.018 * l, brass, 0, 8);
    hoop(pen, 'y', at(r), 0.055 * l, 0.02 * l, 0.15 * l, i % 2 ? dark : plate, { n: 10 });
  }
  for (const x of [-0.38 * l, 0.38 * l])
    for (const y of [-0.17 * l, 0.17 * l])
      drum(
        pen,
        [
          [0, 0.075 * l],
          [0.04 * l, 0.06 * l],
          [0.19 * l, 0.06 * l],
          [0.24 * l, 0.03 * l],
        ],
        [dark, shell, plate],
        { x, y, n: 12, ends: 'last' },
      );
  for (const side of [-1, 1]) {
    extrude(
      pen,
      'y',
      [
        [side * 0.24 * l - 0.06 * l, 0],
        [side * 0.24 * l + 0.06 * l, 0],
        [side * 0.24 * l + 0.02 * l, 0.17 * l],
        [side * 0.24 * l - 0.02 * l, 0.17 * l],
      ],
      [-0.08 * l, 0.08 * l],
      plate,
      { cut: 0.01 * l },
    );
    railing(
      pen,
      [
        [-0.45 * l, side * 0.28 * l, 0.01 * l],
        [0.45 * l, side * 0.28 * l, 0.01 * l],
      ],
      14,
    );
  }
  windows(pen, 6, [-0.05 * l, 0.05 * l], 0.082 * l, 0.03 * l);
}

/** Slabs of metal in a rack that soak up heat: the more they glow, the less room is left. */
export function heatBank(pen: Pen, l: number) {
  const w = 0.26 * l,
    high = 0.36 * l,
    n = pen.near ? Math.round(9 + 0.6 * Math.sqrt(l)) : 5;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.03 * l], dark, { cap: joint, cut: 0.02 * l });
  for (const [i, x] of spread(n, -0.4 * l, 0.4 * l).entries()) {
    const full = i / (n - 1);
    // Heat comes in at the stern end, so the slabs there are the hottest.
    block(
      pen,
      [x - (0.3 * l) / n, x + (0.3 * l) / n],
      [-0.86 * w, 0.86 * w],
      [0.03 * l, high],
      full < 0.25 ? hot : full < 0.5 ? 0x7a4240 : shell,
      { cut: 0.004 * l, glow: full < 0.25 ? 0.8 : full < 0.5 ? 0.25 : 0 },
    );
  }
  for (const side of [-1, 1]) {
    block(
      pen,
      [-0.45 * l, 0.45 * l],
      side > 0 ? [0.8 * w, 0.94 * w] : [-0.94 * w, -0.8 * w],
      [high - 0.01 * l, high + 0.03 * l],
      dark,
    );
    if (!pen.near) continue;
    pipe(
      pen,
      [
        [-0.46 * l, side * 0.6 * w, 0.06 * l],
        [-0.46 * l, side * 0.6 * w, high + 0.06 * l],
        [0.46 * l, side * 0.6 * w, high + 0.06 * l],
        [0.46 * l, side * 0.6 * w, 0.06 * l],
      ],
      0.018 * l,
      brass,
      { n: 8 },
    );
  }
  if (!pen.near) return;
  block(pen, [0.44 * l, 0.5 * l], [-0.3 * w, 0.3 * w], [0.03 * l, 0.2 * l], plate, { cap: dark });
  for (const [i, z] of spread(5, 0.07 * l, 0.17 * l).entries())
    pen.b.box(0.502 * l, 0, z, 0.004 * l, 0.3 * w, 0.012 * l, i < 2 ? ember : joint, i < 2 ? 1 : 0);
  if (l > 20)
    railing(
      pen,
      [
        [-0.46 * l, 0.98 * w, 0.03 * l],
        [0.46 * l, 0.98 * w, 0.03 * l],
      ],
      8,
    );
}

/** Six tall cells round a bus bar. They hold what a broken shield needs to stand again. */
export function capacitor(pen: Pen, l: number) {
  const w = 0.28 * l,
    r = 0.105 * l,
    high = 0.42 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.03 * l], dark, { cap: joint, cut: 0.03 * l });
  for (const x of spread(3, -0.33 * l, 0.33 * l))
    for (const y of [-0.55 * w, 0.55 * w]) {
      drum(
        pen,
        [
          [0.03 * l, r],
          [0.12 * l, r],
          [0.13 * l, 0.9 * r],
          [0.29 * l, 0.9 * r],
          [0.3 * l, r],
          [high - 0.04 * l, r],
          [high, 0.5 * r],
        ],
        [shell, dark, charge, dark, shell, plate],
        { x, y, glow: [0, 0, 0.75, 0, 0, 0], cap: brass, ends: 'last', n: pen.near ? 12 : 6 },
      );
      if (!pen.near) continue;
      for (const z of spread(3, 0.16 * l, 0.26 * l))
        hoop(pen, 'z', [x, y, z], 0.95 * r, 0.1 * r, 0.012 * l, dark, { n: 12 });
      rod(pen, [x, y, high], [x, 0, high + 0.03 * l], 0.018 * l, brass, { n: 6 });
    }
  if (!pen.near) return;
  block(pen, [-0.42 * l, 0.42 * l], [-0.05 * l, 0.05 * l], [high, high + 0.055 * l], brass, { cap: steel });
  block(pen, [0.4 * l, 0.49 * l], [-0.08 * l, 0.08 * l], [0.03 * l, 0.2 * l], shell, { cap: dark });
  pen.b.box(0.492 * l, 0, 0.16 * l, 0.004 * l, 0.1 * l, 0.04 * l, eye, 0.9);
}

/** A bottle of fuel and a bell: twenty seconds, once. */
export function burner(pen: Pen, l: number) {
  const r = 0.16 * l,
    axis = 1.25 * r;
  tube(
    pen,
    [
      [0.5 * l, 0.3 * r],
      [0.42 * l, 0.85 * r],
      [0.02 * l, r],
      [-0.06 * l, 0.6 * r],
      [-0.12 * l, 0.42 * r],
      [-0.3 * l, 0.85 * r],
      [-0.5 * l, 1.2 * r],
    ].reverse(),
    [dark, steel, joint, dark, warning, plate],
    { z: axis, cap: joint },
  );
  tube(
    pen,
    [
      [-0.5 * l, 0.95 * r],
      [-0.505 * l, 0.4 * r],
    ],
    flame,
    { z: axis, glow: 1.4, cap: 0xffffff, shine: 1.8 },
  );
  for (const x of [0.1 * l, 0.34 * l]) {
    hoop(pen, 'x', [x, 0, axis], 1.03 * r, 0.14 * r, 0.03 * l, dark);
    block(pen, [x - 0.03 * l, x + 0.03 * l], [-0.8 * r, 0.8 * r], [0, 0.5 * r], shell);
  }
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2;
    rod(
      pen,
      [0, 0.95 * r * Math.cos(a), axis + 0.95 * r * Math.sin(a)],
      [-0.28 * l, 0.8 * r * Math.cos(a), axis + 0.8 * r * Math.sin(a)],
      0.06 * r,
      brass,
      { n: 5 },
    );
  }
}

/** Three rings that swing inside each other, with a weight in the middle that never moves. */
export function dampers(pen: Pen, l: number) {
  const z = 0.44 * l;
  drum(
    pen,
    [
      [0, 0.34 * l],
      [0.05 * l, 0.32 * l],
      [0.08 * l, 0.14 * l],
      [0.14 * l, 0.1 * l],
    ],
    [dark, shell, joint],
    { ends: 'last' },
  );
  hoop(pen, 'z', [0, 0, z], 0.46 * l, 0.05 * l, 0.06 * l, shell, { n: 24 });
  hoop(pen, 'y', [0, 0, z], 0.37 * l, 0.045 * l, 0.05 * l, plate, { n: 22 });
  hoop(pen, 'x', [0, 0, z], 0.28 * l, 0.04 * l, 0.05 * l, brass, { n: 20 });
  ball(pen, 0, 0, z, 0.15 * l, dark);
  hoop(pen, 'z', [0, 0, z], 0.155 * l, 0.02 * l, 0.02 * l, charge, { glow: 1, n: 16 });
  for (const side of [-1, 1]) {
    rod(pen, [side * 0.3 * l, 0, 0.04 * l], [side * 0.45 * l, 0, z], 0.022 * l, steel, { n: 6 });
    rod(pen, [0, side * 0.35 * l, z], [0, side * 0.44 * l, z], 0.025 * l, steel, { n: 6 });
  }
}

/** Louvres over a drive that is not to be seen, and a cold breath between them. */
export function quietDrive(pen: Pen, l: number) {
  const w = 0.2 * l,
    high = 0.14 * l;
  extrude(
    pen,
    'y',
    [
      [-0.5 * l, -0.03 * l],
      [0.5 * l, -0.03 * l],
      [0.34 * l, high],
      [-0.3 * l, high],
      [-0.48 * l, 0.06 * l],
    ],
    [-w, w],
    pen.near ? dark : shell,
    { cut: 0.02 * l },
  );
  const slats = pen.near ? 8 : 3;
  for (const x of spread(slats, -0.24 * l, 0.26 * l)) {
    const step = (0.5 * l) / slats;
    extrude(
      pen,
      'y',
      [
        [x - 0.52 * step, high - 0.004 * l],
        [x + 0.36 * step, high + 0.03 * l],
        [x + 0.42 * step, high + 0.03 * l],
        [x + 0.2 * step, high - 0.004 * l],
      ],
      [-0.86 * w, 0.86 * w],
      plate,
    );
    if (pen.near) pen.b.box(x + 0.32 * step, 0, high + 0.002 * l, 0.1 * step, 1.6 * w, 0.004 * l, charge, 0.5);
  }
  if (!pen.near) return;
  for (const side of [-1, 1]) {
    tube(
      pen,
      [
        [-0.52 * l, 0.052 * l],
        [-0.36 * l, 0.06 * l],
        [0.2 * l, 0.045 * l],
        [0.3 * l, 0.02 * l],
      ],
      [joint, shell, dark],
      { y: side * 0.7 * w, z: 0.05 * l, cap: bore },
    );
    pen.b.box(-0.521 * l, side * 0.7 * w, 0.05 * l, 0.003 * l, 0.05 * l, 0.03 * l, charge, 0.5);
    windows(pen, 4, [0.12 * l, 0.3 * l], side * (w + 0.02), 0.02 * l);
  }
}

/** A drum of spines that fills every channel with noise. */
export function scrambler(pen: Pen, l: number) {
  const r = 0.2 * l,
    high = 0.5 * l;
  block(pen, [-0.42 * l, 0.42 * l], [-0.28 * l, 0.28 * l], [-0.03 * l, 0.05 * l], dark, { cap: shell });
  drum(
    pen,
    [
      [0.05 * l, r],
      [0.12 * l, 0.8 * r],
      [high - 0.1 * l, 0.42 * r],
      [high, 0.2 * r],
    ],
    [dark, shell, plate],
    { ends: 'last', n: pen.near ? 12 : 6 },
  );
  const spines = pen.near ? 10 : 4;
  for (const [k, z] of (pen.near ? [0.16, 0.27, 0.38] : [0.27]).entries())
    for (let i = 0; i < spines; i++) {
      const a = ((i + k / 2) * Math.PI * 2) / spines,
        far = (0.5 - 0.09 * k) * l;
      rod(
        pen,
        [0.3 * r * Math.cos(a), 0.3 * r * Math.sin(a), z * l],
        [far * Math.cos(a), far * Math.sin(a), (z + 0.05) * l],
        0.011 * l,
        steel,
        { n: pen.near ? 5 : 3, open: true },
      );
      if (pen.near)
        pen.b.box(far * Math.cos(a), far * Math.sin(a), (z + 0.05) * l, 0.03 * l, 0.03 * l, 0.03 * l, warning, 0.9);
    }
  if (pen.near)
    for (const x of [-0.34 * l, 0.34 * l])
      block(pen, [x - 0.05 * l, x + 0.05 * l], [-0.2 * l, 0.2 * l], [0.05 * l, 0.13 * l], plate);
}

/** Cabinets with their backs to each other, and four desks where people try doors. */
export function cyberSuite(pen: Pen, l: number) {
  const w = 0.32 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.01 * l], dark, { cap: joint, cut: 0.02 * l });
  for (const [i, x] of spread(6, -0.42 * l, 0.42 * l).entries())
    for (const side of [-1, 1]) {
      const y: Span = side > 0 ? [0.01 * l, 0.1 * l] : [-0.1 * l, -0.01 * l];
      block(pen, [x - 0.07 * l, x + 0.07 * l], y, [0.01 * l, 0.17 * l], i % 2 ? shell : plate, { cap: dark });
      for (const z of [0.05, 0.09, 0.13])
        pen.b.box(x, side * 0.102 * l, z * l, 0.1 * l, 0.004 * l, 0.012 * l, (i + z * 100) % 3 < 1 ? charge : eye, 0.9);
    }
  for (const x of [-0.28 * l, 0.28 * l])
    for (const side of [-1, 1]) {
      const y = side * 0.24 * l;
      block(pen, [x - 0.08 * l, x + 0.08 * l], [y - 0.03 * l, y + 0.03 * l], [0.01 * l, 0.05 * l], steel, {
        cap: dark,
      });
      pen.b.box(x, y + side * 0.024 * l, 0.075 * l, 0.12 * l, 0.004 * l, 0.045 * l, eye, 0.8);
      block(
        pen,
        [x - 0.018 * l, x + 0.018 * l],
        [y - side * 0.07 * l - 0.016 * l, y - side * 0.07 * l + 0.016 * l],
        [0.01 * l, 0.035 * l],
        shell,
      );
    }
  door(pen, [0.499 * l, 0.2 * l, 0.01 * l], 'x', 1);
}

/** A wide flat dish on a fork. When it shouts, everyone hears it. */
export function activeScanner(pen: Pen, l: number) {
  const r = 0.46 * l,
    z = 0.4 * l;
  drum(
    pen,
    [
      [-0.03 * l, 0.24 * l],
      [0.03 * l, 0.24 * l],
      [0.06 * l, 0.18 * l],
      [0.12 * l, 0.1 * l],
    ],
    [dark, shell, dark],
    { ends: 'last', cap: joint, n: pen.near ? pen.steps : 6 },
  );
  // It leans a little toward the bow.
  const lean = 0.35,
    n = pen.near ? 24 : 7;
  const ring = (k: number, up: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI * 2) / n,
        x = k * r * Math.cos(a);
      return [
        x * Math.cos(lean) + up * Math.sin(lean),
        k * r * Math.sin(a),
        z - x * Math.sin(lean) + up * Math.cos(lean),
      ];
    });
  pen.b.shell(
    [
      ring(0.1, -0.07 * l),
      ring(1, 0.02 * l),
      ring(1.02, 0.04 * l),
      ring(0.96, 0.04 * l),
      ring(0.1, -0.02 * l),
      ring(0.01, -0.02 * l),
    ],
    (j) => (j === 0 ? dark : j < 3 ? plate : j === 3 ? shell : charge),
    { glow: (j) => (j === 4 ? 1 : 0) },
  );
  for (const side of [-1, 1])
    extrude(
      pen,
      'y',
      [
        [-0.1 * l, 0.05 * l],
        [0.08 * l, 0.05 * l],
        [0.04 * l, z - 0.03 * l],
        [-0.03 * l, z - 0.03 * l],
      ],
      side > 0 ? [0.1 * l, 0.14 * l] : [-0.14 * l, -0.1 * l],
      dark,
      { cut: 0.006 * l },
    );
  if (!pen.near) return;
  for (const k of [0.35, 0.6, 0.82])
    pen.b.shell(
      [ring(k - 0.012, -0.005 * l + 0.04 * l * (k - 0.2)), ring(k + 0.012, -0.004 * l + 0.04 * l * (k - 0.2))],
      charge,
      { glow: 0.8 },
    );
  const tip: Vec3 = [Math.sin(lean) * 0.24 * l, 0, z + Math.cos(lean) * 0.24 * l];
  for (const a of [0.3, 0.97, 1.63]) {
    const x = 0.7 * r * Math.cos(a * Math.PI);
    rod(
      pen,
      [x * Math.cos(lean), 0.7 * r * Math.sin(a * Math.PI), z - x * Math.sin(lean) + 0.01 * l],
      tip,
      0.006 * l,
      steel,
      { n: 5 },
    );
  }
  ball(pen, ...tip, 0.028 * l, lamp, 1, 8);
}

/** A high black chair on a round step, with a ring of light where a head goes. Nothing touches the one who sits. */
export function captainsChair(pen: Pen, l: number) {
  const black = 0x14171d,
    violet = 0x7a5cff;
  drum(
    pen,
    [
      [0, 0.5 * l],
      [0.04 * l, 0.5 * l],
      [0.05 * l, 0.46 * l],
      [0.09 * l, 0.36 * l],
      [0.1 * l, 0.34 * l],
    ],
    [dark, violet, joint, dark],
    { glow: [0, 0.5, 0, 0], ends: 'last', cap: joint, n: 24 },
  );
  // The seat, 45 cm over the step, and a back that leans a little.
  block(pen, [-0.12 * l, 0.12 * l], [-0.12 * l, 0.12 * l], [0.1 * l, 0.17 * l], dark);
  extrude(
    pen,
    'y',
    [
      [-0.14 * l, 0.17 * l],
      [0.15 * l, 0.19 * l],
      [0.15 * l, 0.25 * l],
      [-0.12 * l, 0.25 * l],
    ],
    [-0.13 * l, 0.13 * l],
    black,
    { cut: 0.012 * l },
  );
  extrude(
    pen,
    'y',
    [
      [-0.12 * l, 0.22 * l],
      [-0.06 * l, 0.22 * l],
      [-0.13 * l, 0.6 * l],
      [-0.19 * l, 0.62 * l],
      [-0.2 * l, 0.4 * l],
    ],
    [-0.12 * l, 0.12 * l],
    black,
    { cut: 0.014 * l },
  );
  for (const side of [-1, 1]) {
    block(
      pen,
      [-0.1 * l, 0.14 * l],
      [side * 0.155 * l - 0.022 * l, side * 0.155 * l + 0.022 * l],
      [0.3 * l, 0.335 * l],
      dark,
      { cap: plate },
    );
    rod(pen, [0.06 * l, side * 0.155 * l, 0.3 * l], [0.02 * l, side * 0.14 * l, 0.2 * l], 0.014 * l, steel, { n: 6 });
    pen.b.box(0.1 * l, side * 0.155 * l, 0.337 * l, 0.05 * l, 0.03 * l, 0.004 * l, violet, 1);
    rod(pen, [-0.16 * l, side * 0.1 * l, 0.56 * l], [-0.12 * l, side * 0.125 * l, 0.635 * l], 0.01 * l, steel, {
      n: 5,
    });
  }
  hoop(pen, 'z', [-0.06 * l, 0, 0.645 * l], 0.14 * l, 0.02 * l, 0.03 * l, plate, { n: 24 });
  hoop(pen, 'z', [-0.06 * l, 0, 0.645 * l], 0.126 * l, 0.006 * l, 0.014 * l, violet, { glow: 1.3, n: 24 });
}

/** A box with one lit eye, small enough to sit behind a pilot's seat. */
export function fighterMind(pen: Pen, l: number) {
  block(pen, [-0.5 * l, 0.5 * l], [-0.3 * l, 0.3 * l], [0, 0.08 * l], dark, { cap: joint });
  block(pen, [-0.42 * l, 0.36 * l], [-0.24 * l, 0.24 * l], [0.08 * l, 0.36 * l], shell, { cap: plate });
  for (const x of spread(6, -0.36 * l, 0.12 * l))
    block(pen, [x - 0.018 * l, x + 0.018 * l], [-0.22 * l, 0.22 * l], [0.35 * l, 0.42 * l], dark);
  tube(
    pen,
    [
      [0.34 * l, 0.12 * l],
      [0.42 * l, 0.12 * l],
    ],
    dark,
    { z: 0.22 * l, hole: 0.095 * l, deep: 0.03 * l, cap: steel, ends: 'last' },
  );
  ball(pen, 0.385 * l, 0, 0.22 * l, 0.06 * l, eye, 1.4, 12);
  for (const side of [-1, 1]) {
    pipe(
      pen,
      [
        [-0.3 * l, side * 0.24 * l, 0.2 * l],
        [-0.3 * l, side * 0.31 * l, 0.2 * l],
        [0.1 * l, side * 0.31 * l, 0.14 * l],
        [0.1 * l, side * 0.24 * l, 0.14 * l],
      ],
      0.02 * l,
      brass,
      { n: 6 },
    );
    for (const x of [-0.44 * l, 0.44 * l])
      drum(
        pen,
        [
          [0.08 * l, 0.03 * l],
          [0.11 * l, 0.024 * l],
        ],
        steel,
        { x, y: side * 0.24 * l, n: 6 },
      );
  }
}
