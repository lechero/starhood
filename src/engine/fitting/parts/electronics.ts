import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  block,
  bore,
  brass,
  dark,
  drum,
  ember,
  extrude,
  eye,
  hoop,
  joint,
  lamp,
  pipe,
  plate,
  rod,
  shell,
  spread,
  steel,
  tube,
  warning,
  type Pen,
} from '../shapes';

// Decoys, which sit in the skin of a ship, and the small machines of her
// machine rooms: the link, the mind and the baffles.

/** Rows of short tubes under foil caps. Two have been fired. */
export function decoys(pen: Pen, l: number) {
  const w = 0.3 * l,
    top = 0.075 * l;
  extrude(
    pen,
    'x',
    [
      [-w, -0.05 * l],
      [w, -0.05 * l],
      [w - 0.05 * l, top],
      [0.05 * l - w, top],
    ],
    [-0.5 * l, 0.5 * l],
    shell,
    { cut: 0.03 * l, cap: plate },
  );
  const columns = spread(pen.near ? 5 : 3, -0.34 * l, 0.34 * l),
    rows = pen.near ? spread(3, -0.155 * l, 0.155 * l) : [0];
  for (const [i, x] of columns.entries())
    for (const [j, y] of rows.entries()) {
      if (!pen.near) {
        block(pen, [x - 0.08 * l, x + 0.08 * l], [-0.2 * l, 0.2 * l], [top, 0.1 * l], dark);
        continue;
      }
      const r = 0.058 * l,
        fired = (i === 1 && j === 0) || (i === 3 && j === 2);
      if (fired)
        drum(
          pen,
          [
            [top, 1.12 * r],
            [0.115 * l, 1.12 * r],
          ],
          dark,
          { x, y, hole: 0.9 * r, deep: 0.039 * l, ends: 'last', n: 10 },
        );
      else
        drum(
          pen,
          [
            [top, 1.12 * r],
            [0.115 * l, 1.12 * r],
            [0.128 * l, 0.8 * r],
          ],
          [dark, brass],
          { x, y, ends: 'last', cap: brass, n: 10 },
        );
    }
  if (!pen.near) return;
  for (const side of [-1, 1]) pen.b.box(0, side * 0.24 * l, top, 0.8 * l, 0.02 * l, 0.014 * l, warning);
}

/** One pack of flares for a small craft: a box of square cells, open to the front and up. */
export function flareBox(pen: Pen, l: number) {
  const w = 0.26 * l;
  extrude(
    pen,
    'y',
    [
      [-0.49 * l, -0.04 * l],
      [0.49 * l, -0.04 * l],
      [0.49 * l, 0.02 * l],
      [0.24 * l, 0.27 * l],
      [-0.3 * l, 0.27 * l],
      [-0.49 * l, 0.1 * l],
    ],
    [-w, w],
    shell,
    { cut: 0.03 * l },
  );
  // The sloping face carries the cells.
  const at = (u: number, v: number, off: number): Vec3 => [
    (0.47 - 0.21 * v) * l + off * 0.7,
    u * w,
    (0.04 + 0.21 * v) * l + off * 0.7,
  ];
  const [nu, nv] = pen.near ? [4, 3] : [1, 1];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const [a, b, c, d] = [
        -0.86 + (1.72 * i) / nu,
        -0.86 + (1.72 * (i + 0.86)) / nu,
        0.06 + (0.9 * j) / nv,
        0.06 + (0.9 * (j + 0.84)) / nv,
      ];
      const spent = (i + 2 * j) % 5 === 0,
        off = 0.03 * l;
      const lid = [at(a, c, off), at(b, c, off), at(b, d, off), at(a, d, off)] as const;
      const foot = [at(a, c, 0), at(b, c, 0), at(b, d, 0), at(a, d, 0)] as const;
      pen.b.quad(...lid, spent && pen.near ? bore : brass);
      for (let k = 0; k < 4; k++) pen.b.quad(foot[k], foot[(k + 1) % 4], lid[(k + 1) % 4], lid[k], dark);
    }
  if (!pen.near) return;
  block(pen, [-0.42 * l, 0.36 * l], [-1.12 * w, 1.12 * w], [-0.05 * l, 0.02 * l], dark);
  for (const side of [-1, 1]) {
    pen.b.box(-0.06 * l, side * (w + 0.006 * l), 0.13 * l, 0.34 * l, 0.012 * l, 0.04 * l, warning);
    for (const x of [-0.36 * l, 0.3 * l])
      drum(
        pen,
        [
          [0.02 * l, 0.02 * l],
          [0.045 * l, 0.02 * l],
        ],
        steel,
        { x, y: side * 1.05 * w, n: 6 },
      );
  }
  pipe(
    pen,
    [
      [-0.47 * l, 0, 0.06 * l],
      [-0.36 * l, 0, 0.3 * l],
      [-0.2 * l, 0, 0.29 * l],
    ],
    0.016 * l,
    joint,
    { n: 6 },
  );
}

/** A rack of radios beside a plotting table, with a small map in the air over it. */
export function tacLink(pen: Pen, l: number) {
  const w = 0.32 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.03 * l, 0], dark, { cap: joint, cut: 0.02 * l });
  for (const x of [-0.4 * l, -0.24 * l]) {
    block(pen, [x - 0.07 * l, x + 0.07 * l], [-0.28 * l, -0.06 * l], [0, 0.42 * l], shell, { cap: dark });
    if (!pen.near) continue;
    for (const [i, z] of spread(7, 0.06 * l, 0.36 * l).entries()) {
      pen.b.box(x, -0.058 * l, z, 0.11 * l, 0.006 * l, 0.032 * l, bore);
      for (const k of [0, 1, 2])
        pen.b.box(
          x - 0.035 * l + k * 0.03 * l,
          -0.054 * l,
          z,
          0.014 * l,
          0.004 * l,
          0.008 * l,
          (i + k) % 3 ? eye : lamp,
          1.1,
        );
    }
  }
  drum(
    pen,
    [
      [0, 0.09 * l],
      [0.03 * l, 0.06 * l],
      [0.15 * l, 0.06 * l],
      [0.18 * l, 0.19 * l],
      [0.21 * l, 0.2 * l],
    ],
    [dark, joint, dark, shell],
    { x: 0.2 * l, cap: bore },
  );
  if (!pen.near) return;
  hoop(pen, 'z', [0.2 * l, 0, 0.212 * l], 0.18 * l, 0.02 * l, 0.012 * l, eye, { rim: eye, glow: 0.8 });
  // The fleet on the map: friends in one line, contacts beyond.
  for (const [x, y, z, paint] of [
    [0.12, -0.05, 0.27, eye],
    [0.13, 0.04, 0.28, eye],
    [0.17, 0.0, 0.3, eye],
    [0.28, -0.06, 0.31, ember],
    [0.3, 0.05, 0.27, ember],
  ]) {
    ball(pen, x * l, y * l, z * l, 0.011 * l, paint, 1.4, 6);
    rod(pen, [x * l, y * l, 0.212 * l], [x * l, y * l, z * l], 0.002 * l, paint, { n: 3, glow: 0.6, open: true });
  }
  rod(pen, [-0.4 * l, -0.2 * l, 0.42 * l], [-0.4 * l, -0.2 * l, 0.6 * l], 0.008 * l, steel, { n: 6 });
  hoop(pen, 'x', [-0.4 * l, -0.2 * l, 0.56 * l], 0.05 * l, 0.01 * l, 0.012 * l, steel, { n: 12 });
  pipe(
    pen,
    [
      [-0.24 * l, -0.17 * l, 0.42 * l],
      [-0.24 * l, -0.17 * l, 0.47 * l],
      [-0.4 * l, -0.12 * l, 0.47 * l],
      [-0.4 * l, -0.12 * l, 0.42 * l],
    ],
    0.012 * l,
    brass,
    { n: 6 },
  );
}

/** The ship's mind: a dark column with threads of light, held in a cage and well cooled. */
export function shipsMind(pen: Pen, l: number) {
  const w = 0.32 * l,
    high = 0.62 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.03 * l, 0], dark, { cap: joint, cut: 0.05 * l });
  drum(
    pen,
    [
      [0, 0.24 * l],
      [0.05 * l, 0.21 * l],
    ],
    shell,
    { n: 12, ends: 'last', cap: dark },
  );
  drum(
    pen,
    [
      [0.05 * l, 0.13 * l],
      [high, 0.13 * l],
    ],
    bore,
    { n: 6 },
  );
  drum(
    pen,
    [
      [high, 0.17 * l],
      [high + 0.04 * l, 0.15 * l],
    ],
    shell,
    { n: 12, cap: plate },
  );
  if (!pen.near) return;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      at = (d: number, z: number, turn = 0): Vec3 => [d * l * Math.cos(a + turn), d * l * Math.sin(a + turn), z * l];
    // Threads on every face, each broken in another place.
    for (const [k, side] of [-0.24, 0, 0.24].entries()) {
      const gap = 0.12 + ((i * 7 + k * 5) % 11) * 0.036;
      rod(pen, at(0.118, 0.07, side), at(0.118, gap, side), 0.0035 * l, eye, { n: 4, glow: 1.3 });
      rod(pen, at(0.118, gap + 0.03, side), at(0.118, 0.6, side), 0.0035 * l, eye, { n: 4, glow: 0.7 });
    }
    if (i % 2) pipe(pen, [at(0.215, 0.04), at(0.2, 0.3), at(0.15, 0.64)], 0.012 * l, steel, { n: 6 });
  }
  for (const z of [0.2, 0.4]) hoop(pen, 'z', [0, 0, z * l], 0.2 * l, 0.014 * l, 0.02 * l, plate);
  // Cooling on one side, and a desk for whoever talks to it.
  for (const y of spread(5, -0.18 * l, 0.18 * l))
    block(pen, [-0.46 * l, -0.32 * l], [y - 0.012 * l, y + 0.012 * l], [0, 0.34 * l], steel);
  pipe(
    pen,
    [
      [-0.39 * l, 0, 0.34 * l],
      [-0.39 * l, 0, 0.5 * l],
      [-0.12 * l, 0, 0.5 * l],
    ],
    0.022 * l,
    brass,
    { n: 8 },
  );
  extrude(
    pen,
    'y',
    [
      [0.33 * l, 0],
      [0.45 * l, 0],
      [0.47 * l, 0.17 * l],
      [0.35 * l, 0.23 * l],
    ],
    [-0.13 * l, 0.13 * l],
    shell,
    { cut: 0.012 * l },
  );
  pen.b.quad(
    [0.46 * l, -0.1 * l, 0.18 * l],
    [0.46 * l, 0.1 * l, 0.18 * l],
    [0.37 * l, 0.1 * l, 0.226 * l],
    [0.37 * l, -0.1 * l, 0.226 * l],
    eye,
    0.5,
  );
}

/** Wedges that swallow heat and noise, stacked in a frame. */
export function baffles(pen: Pen, l: number) {
  const w = 0.24 * l,
    n = pen.near ? 9 : 3;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0], dark, { cap: joint, cut: 0.012 * l });
  const step = (0.92 * l) / n;
  for (const [i, x] of spread(n, -0.46 * l + step / 2, 0.46 * l - step / 2).entries()) {
    // Upright wedges, with the point to port and to starboard by turns.
    for (const side of [-1, 1])
      extrude(
        pen,
        'z',
        [
          [x - 0.46 * step, side * 0.04 * l],
          [x + 0.46 * step, side * 0.04 * l],
          [x + 0.08 * step, side * 0.92 * w],
          [x - 0.08 * step, side * 0.92 * w],
        ],
        [0.015 * l, 0.3 * l],
        i % 2 ? 0x5a646f : dark,
        { cut: 0.008 * l },
      );
  }
  block(pen, [-0.48 * l, 0.48 * l], [-0.045 * l, 0.045 * l], [0, 0.33 * l], shell, { cap: plate });
  if (!pen.near) return;
  for (const side of [-1, 1]) {
    for (const x of [-0.48 * l, 0.48 * l])
      block(pen, [x - 0.012 * l, x + 0.012 * l], [side * w - 0.03 * l, side * w], [0, 0.33 * l], shell);
    pen.b.box(0, side * (w - 0.015 * l), 0.322 * l, 0.98 * l, 0.03 * l, 0.018 * l, plate);
    for (const x of [-0.48 * l, 0, 0.48 * l]) pen.b.box(x, side * 0.12 * l, 0.322 * l, 0.024 * l, w, 0.018 * l, plate);
    tube(
      pen,
      [
        [-0.46 * l, 0.012 * l],
        [0.46 * l, 0.012 * l],
      ],
      brass,
      { y: side * 0.07 * l, z: 0.35 * l, n: 6 },
    );
  }
}
