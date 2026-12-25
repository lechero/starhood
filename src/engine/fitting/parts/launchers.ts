import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  block,
  bore,
  brass,
  coaming,
  dark,
  door,
  drum,
  ember,
  extrude,
  eye,
  hoop,
  joint,
  lamp,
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
} from '../shapes';

// Launchers and what stands ready in them. A pylon, a box, torpedo tubes and
// a mine rail send their load ahead. Cells and traps open upwards.

/** A missile lying along x, tail to nose. */
export function missile(pen: Pen, [tail, nose]: Span, y: number, z: number, r: number, band = warning) {
  const l = nose - tail;
  tube(
    pen,
    [
      [tail, 0.7 * r],
      [tail + 0.05 * l, r],
      [tail + 0.62 * l, r],
      [tail + 0.66 * l, r],
      [tail + 0.8 * l, r],
      [tail + 0.93 * l, 0.62 * r],
      [nose, 0.12 * r],
    ],
    [dark, steel, band, steel, plate, joint],
    { y, z, cap: bore },
  );
  if (!pen.near) return;
  for (const [x, long, reach] of [
    [tail + 0.02 * l, 0.12 * l, 2.4 * r],
    [tail + 0.5 * l, 0.1 * l, 1.8 * r],
  ])
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2,
        at = (d: number, k: number): Vec3 => [x + k * long, y + d * Math.cos(a), z + d * Math.sin(a)];
      pen.b.quad(at(0.9 * r, 0), at(reach, 0), at(reach, 0.45), at(0.9 * r, 1), dark);
    }
}

/** One missile on a pylon: under a wing, or on a flank. */
export function pylon(pen: Pen, l: number): Vec3[] {
  const r = 0.048 * l,
    axis = 0.24 * l,
    nose = 0.49 * l;
  extrude(
    pen,
    'y',
    [
      [-0.3 * l, -0.02 * l],
      [0.24 * l, -0.02 * l],
      [0.12 * l, axis - r],
      [-0.24 * l, axis - r],
    ],
    [-0.035 * l, 0.035 * l],
    shell,
    { cut: 0.012 * l },
  );
  missile(pen, [-0.49 * l, nose], 0, axis, r);
  if (pen.near) {
    block(pen, [-0.34 * l, 0.28 * l], [-0.07 * l, 0.07 * l], [-0.03 * l, 0.02 * l], dark);
    block(pen, [-0.28 * l, 0.2 * l], [-0.028 * l, 0.028 * l], [axis - 1.5 * r, axis - 0.8 * r], joint);
    for (const x of [-0.16 * l, 0.08 * l]) {
      hoop(pen, 'x', [x, 0, axis], 1.06 * r, 0.16 * r, 0.03 * l, dark);
      block(pen, [x - 0.02 * l, x + 0.02 * l], [-0.05 * l, 0.05 * l], [0.08 * l, 0.12 * l], plate);
    }
    rod(pen, [-0.2 * l, 0.03 * l, 0.1 * l], [-0.3 * l, 0.02 * l, axis - 0.8 * r], 0.008 * l, brass, { n: 5 });
  }
  return [[nose, 0, axis]];
}

/** Four missiles in one low armored box. */
export function rack(pen: Pen, l: number): Vec3[] {
  const w = 0.27 * l,
    top = 0.142 * l,
    axis = 0.066 * l,
    r = 0.046 * l,
    mouth = 0.48 * l;
  extrude(
    pen,
    'y',
    [
      [-0.49 * l, -0.05 * l],
      [0.44 * l, -0.05 * l],
      [0.44 * l, 0.09 * l],
      [0.38 * l, top],
      [-0.4 * l, top],
      [-0.49 * l, 0.07 * l],
    ],
    [-w, w],
    shell,
    { cut: 0.014 * l },
  );
  const lanes = spread(4, -0.195 * l, 0.195 * l);
  for (const y of lanes) {
    if (!pen.near) {
      tube(
        pen,
        [
          [0.42 * l, r],
          [mouth, r],
        ],
        dark,
        { y, z: axis, cap: bore, ends: 'last' },
      );
      continue;
    }
    tube(
      pen,
      [
        [0.42 * l, 1.24 * r],
        [mouth, 1.24 * r],
      ],
      dark,
      { y, z: axis, hole: 1.02 * r, deep: 0.05 * l, ends: 'last' },
    );
    tube(
      pen,
      [
        [mouth - 0.05 * l, 0.8 * r],
        [mouth - 0.025 * l, 0.6 * r],
        [mouth - 0.006 * l, 0.15 * r],
      ],
      [warning, steel],
      { y, z: axis, ends: 'last' },
    );
    // Every tube has its own lid, turned up out of the way.
    extrude(
      pen,
      'x',
      [
        [y - r, 0.105 * l],
        [y + r, 0.105 * l],
        [y + 0.8 * r, 0.149 * l],
        [y - 0.8 * r, 0.149 * l],
      ],
      [0.41 * l, 0.43 * l],
      plate,
    );
    block(pen, [-0.47 * l, -0.4 * l], [y - 0.7 * r, y + 0.7 * r], [0.0, 0.118 * l], joint);
    pen.b.box(0.3 * l, y, top, 0.05 * l, 0.02 * l, 0.012 * l, lamp, 0.8);
  }
  if (pen.near) {
    for (const x of [-0.32 * l, 0, 0.3 * l]) {
      pen.b.box(x, 0, top, 0.035 * l, 2 * w + 0.02 * l, 0.014 * l, dark);
      for (const side of [-1, 1])
        block(
          pen,
          [x - 0.0175 * l, x + 0.0175 * l],
          [side * w - 0.012 * l, side * w + 0.012 * l],
          [-0.05 * l, top],
          dark,
        );
    }
    for (const y of lanes.slice(1)) pen.b.box(0, y - 0.065 * l, top, 0.7 * l, 0.008 * l, 0.006 * l, joint);
    for (const side of [-1, 1])
      pen.b.box(0.15 * l, side * (w + 0.004 * l), 0.05 * l, 0.16 * l, 0.01 * l, 0.02 * l, warning);
  }
  return lanes.map((y) => [mouth, y, axis]);
}

/** A frame of cells under sliding doors. One door stands half open over its missile. */
export function cells(pen: Pen, l: number, tubes: number): Vec3[] {
  const w = 0.32 * l,
    top = 0.085 * l,
    pitch = 0.176 * l,
    lid = 0.076 * l;
  const columns = spread(5, -2 * pitch, 2 * pitch),
    rows = spread(3, -pitch, pitch);
  if (!pen.near) {
    extrude(
      pen,
      'x',
      [
        [-w, -0.04 * l],
        [w, -0.04 * l],
        [w - 0.04 * l, top],
        [0.04 * l - w, top],
      ],
      [-0.5 * l, 0.5 * l],
      shell,
    );
    for (const x of columns)
      for (const y of rows)
        pen.b.quad(
          [x - lid, y - lid, 1.08 * top],
          [x + lid, y - lid, 1.08 * top],
          [x + lid, y + lid, 1.08 * top],
          [x - lid, y + lid, 1.08 * top],
          dark,
        );
  } else {
    // A sloped rim all round, a floor, and bars that part the cells.
    coaming(
      pen,
      [0.5 * l, w],
      { foot: -0.04 * l, top, floor: 0.02 * l, lean: 0.03 * l, wide: 0.024 * l, cut: 0.03 * l },
      shell,
      dark,
    );
    for (const x of spread(6, -2.5 * pitch, 2.5 * pitch))
      pen.b.box(x, 0, 0.05 * l, 0.024 * l, 0.53 * l, 0.066 * l, dark);
    for (const y of spread(4, -1.5 * pitch, 1.5 * pitch))
      pen.b.box(0, y, 0.049 * l, 0.88 * l, 0.024 * l, 0.066 * l, dark);
    for (const [i, x] of columns.entries())
      for (const [j, y] of rows.entries()) {
        const open = i === 3 && j === 1;
        // The open door slides under its neighbor, towards port.
        const [y0, y1] = open ? [y + 0.25 * lid, y + 2.2 * lid] : [y - lid, y + lid],
          z = open ? 0.062 * l : 0.078 * l;
        block(pen, [x - lid, x + lid], [y0, y1], [z, z + 0.019 * l], (i + j) % 2 ? plate : shell, { cut: 0.008 * l });
        pen.b.box(x - 0.5 * lid, y0 + 0.65 * lid, z + 0.02 * l, 0.3 * lid, 0.5 * lid, 0.004 * l, warning);
        if (!open) continue;
        pen.b.box(x, y - 0.3 * lid, 0.022 * l, 1.9 * lid, 1.4 * lid, 0.004 * l, ember, 0.25);
        drum(
          pen,
          [
            [0.02 * l, 0.5 * lid],
            [0.045 * l, 0.5 * lid],
            [0.066 * l, 0.34 * lid],
            [0.08 * l, 0.06 * lid],
          ],
          [steel, plate, warning],
          { x, y: y - 0.38 * lid },
        );
      }
    if (l > 20)
      for (const side of [-1, 1])
        railing(
          pen,
          [
            [-0.45 * l, side * (w - 0.034 * l), top],
            [0.45 * l, side * (w - 0.034 * l), top],
          ],
          10,
        );
  }
  return [
    [columns[3], rows[1] - 0.38 * lid, 0.1 * l],
    [columns[1], rows[1], 0.102 * l],
  ].slice(0, tubes) as Vec3[];
}

/** Two great tubes in a low hood, with their doors swung aside. */
export function torpedoTubes(pen: Pen, l: number): Vec3[] {
  const w = 0.19 * l,
    axis = 0.068 * l,
    r = 0.05 * l,
    mouth = 0.47 * l;
  const hood = [
    [-0.49 * l, -0.03 * l],
    [0.4 * l, -0.03 * l],
    [0.43 * l, 0.03 * l],
    [0.36 * l, 0.13 * l],
    [-0.16 * l, 0.13 * l],
    [-0.44 * l, 0.09 * l],
    [-0.49 * l, 0.03 * l],
  ];
  extrude(pen, 'y', hood, [-w, w], shell, { cut: 0.022 * l });
  const lanes = [-0.09 * l, 0.09 * l];
  for (const y of lanes) {
    if (!pen.near) {
      tube(
        pen,
        [
          [0.34 * l, r],
          [mouth, r],
        ],
        dark,
        { y, z: axis, cap: bore, ends: 'last' },
      );
      continue;
    }
    tube(
      pen,
      [
        [0.32 * l, 1.12 * r],
        [mouth - 0.012 * l, 1.12 * r],
        [mouth, 1.04 * r],
      ],
      [dark, steel],
      { y, z: axis, hole: 0.88 * r, deep: 0.09 * l, ends: 'last' },
    );
    tube(
      pen,
      [
        [mouth - 0.09 * l, 0.72 * r],
        [mouth - 0.05 * l, 0.68 * r],
        [mouth - 0.02 * l, 0.4 * r],
        [mouth - 0.008 * l, 0.1 * r],
      ],
      [warning, steel, eye],
      { y, z: axis, ends: 'last' },
    );
    hoop(pen, 'x', [0.42 * l, y, axis], 1.12 * r, 0.16 * r, 0.014 * l, plate);
    // The door, on its hinge outboard.
    const side = Math.sign(y);
    tube(
      pen,
      [
        [mouth - 0.012 * l, 0.92 * r],
        [mouth + 0.004 * l, 0.92 * r],
        [mouth + 0.016 * l, 0.5 * r],
      ],
      [plate, shell],
      { y: y + side * 2.2 * r, z: axis },
    );
    rod(
      pen,
      [mouth - 0.004 * l, y + side * 1.0 * r, axis],
      [mouth - 0.004 * l, y + side * 1.5 * r, axis],
      0.18 * r,
      joint,
      { n: 6 },
    );
    // A rib of the hood runs back over each tube.
    extrude(
      pen,
      'y',
      [
        [-0.4 * l, 0.085 * l],
        [0.33 * l, 0.125 * l],
        [0.28 * l, 0.143 * l],
        [-0.18 * l, 0.143 * l],
      ],
      [y - 0.4 * r, y + 0.4 * r],
      plate,
      { cut: 0.005 * l },
    );
  }
  if (pen.near) {
    block(pen, [-0.14 * l, 0.12 * l], [-0.03 * l, 0.03 * l], [0.125 * l, 0.137 * l], dark);
    for (const side of [-1, 1]) {
      for (const x of [-0.3 * l, -0.05 * l, 0.2 * l])
        extrude(
          pen,
          'y',
          [
            [x - 0.02 * l, -0.03 * l],
            [x + 0.02 * l, -0.03 * l],
            [x + 0.02 * l, 0.09 * l],
            [x - 0.02 * l, 0.075 * l],
          ],
          side > 0 ? [w - 0.01 * l, w + 0.014 * l] : [-w - 0.014 * l, 0.01 * l - w],
          dark,
        );
      door(pen, [0.07 * l, side * w, 0.2], 'y', side);
      windows(pen, 5, [-0.24 * l, -0.1 * l], side * w, 0.05 * l);
      railing(
        pen,
        [
          [-0.14 * l, side * 0.86 * w, 0.13 * l],
          [0.3 * l, side * 0.86 * w, 0.13 * l],
        ],
        10,
      );
    }
  }
  return lanes.map((y) => [mouth + 0.002 * l, y, axis]);
}

/** A mine: a ball with horns, r to the skin. */
function mine(pen: Pen, x: number, y: number, z: number, r: number) {
  ball(pen, x, y, z, r, dark, 0, pen.near ? 10 : 4);
  if (!pen.near) return;
  hoop(pen, 'z', [x, y, z], r, 0.14 * r, 0.22 * r, warning, { n: 10 });
  for (const [u, v, w] of [
    [0.6, 0.6, 0.53],
    [-0.6, 0.6, 0.53],
    [0.6, -0.6, 0.53],
    [-0.6, -0.6, 0.53],
  ])
    rod(
      pen,
      [x + 0.9 * r * u, y + 0.9 * r * v, z + 0.9 * r * w],
      [x + 1.3 * r * u, y + 1.3 * r * v, z + 1.3 * r * w],
      0.12 * r,
      steel,
      { n: 5 },
    );
  drum(
    pen,
    [
      [z + 0.93 * r, 0.24 * r],
      [z + 1.08 * r, 0.18 * r],
    ],
    ember,
    { x, y, glow: 1.1, n: 8 },
  );
}

/** Mines on a pair of rails, and the ramp they leave by. */
export function mineRail(pen: Pen, l: number, holds: number): Vec3[] {
  const r = 0.056 * l,
    axis = 0.082 * l,
    w = 0.16 * l;
  block(pen, [-0.5 * l, 0.42 * l], [-w, w], [-0.05 * l, 0.012 * l], dark, { cap: joint, cut: 0.01 * l });
  for (const side of [-1, 1]) {
    extrude(
      pen,
      'x',
      [
        [side * w, -0.05 * l],
        [side * 0.105 * l, -0.05 * l],
        [side * 0.105 * l, 0.06 * l],
        [side * 0.13 * l, 0.06 * l],
      ],
      [-0.5 * l, 0.36 * l],
      shell,
      { cut: 0.012 * l },
    );
    if (pen.near) pen.b.box(-0.01 * l, side * 0.045 * l, 0.024 * l, 0.96 * l, 0.014 * l, 0.026 * l, steel);
  }
  for (const x of spread(holds, -0.42 * l, 0.3 * l)) mine(pen, x, 0, axis, r);
  if (pen.near) {
    for (const x of spread(11, -0.46 * l, 0.46 * l)) pen.b.box(x, 0, 0.012 * l, 0.016 * l, 0.15 * l, 0.014 * l, shell);
    // A winch at the back pushes them along.
    block(pen, [-0.5 * l, -0.485 * l], [-0.08 * l, 0.08 * l], [0, 0.12 * l], plate);
    for (const side of [-1, 1]) {
      extrude(
        pen,
        'x',
        [
          [side * 0.075 * l, 0],
          [side * 0.1 * l, 0],
          [side * 0.1 * l, 0.1 * l],
          [side * 0.085 * l, 0.1 * l],
        ],
        [0.4 * l, 0.43 * l],
        warning,
      );
      pen.b.box(0.43 * l, side * 0.092 * l, 0.108 * l, 0.03 * l, 0.02 * l, 0.012 * l, lamp, 1);
    }
  }
  return [[0.49 * l, 0, axis]];
}

/** Four coffins with spring lids. One has let go. */
export function trapRack(pen: Pen, l: number, holds: number) {
  const w = 0.2 * l,
    top = 0.085 * l,
    half = (0.44 * l) / holds;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.05 * l, 0.01 * l], dark, { cut: 0.01 * l });
  spread(holds, -0.49 * l + 1.12 * half, 0.49 * l - 1.12 * half).forEach((x, i) => {
    const open = i === 1 && pen.near;
    if (!open) {
      block(pen, [x - half, x + half], [-0.88 * w, 0.88 * w], [0, top], shell, { cut: 0.02 * l, cap: plate });
      if (!pen.near) return;
      pen.b.box(x, 0, top, 2.04 * half, 0.03 * l, 0.014 * l, warning);
      for (const side of [-1, 1]) {
        pen.b.box(x, side * 0.6 * w, top, 0.05 * l, 0.03 * l, 0.018 * l, joint);
        pen.b.box(x + 0.6 * half, side * 0.3 * w, top + 0.002 * l, 0.014 * l, 0.014 * l, 0.012 * l, ember, 1);
      }
      return;
    }
    // Four walls round a mine, and the lid thrown back.
    for (const side of [-1, 1]) {
      pen.b.box(x + side * 0.94 * half, 0, 0.5 * top, 0.12 * half, 1.76 * w, top, shell);
      pen.b.box(x, side * 0.84 * w, 0.5 * top, 2 * half, 0.08 * w, top, shell);
      extrude(
        pen,
        'x',
        [
          [side * 0.86 * w, 0.8 * top],
          [side * 1.02 * w, 0.8 * top],
          [side * 1.28 * w, 0.148 * l],
          [side * 1.18 * w, 0.148 * l],
        ],
        [x - 0.96 * half, x + 0.96 * half],
        plate,
      );
    }
    pen.b.box(x, 0, 0.016 * l, 1.8 * half, 1.6 * w, 0.006 * l, ember, 0.4);
    mine(pen, x, 0.38 * w, 0.07 * l, 0.05 * l);
    mine(pen, x, -0.38 * w, 0.07 * l, 0.05 * l);
  });
}

/** Three more missiles behind armor. A machine room part, never seen on a hull. */
export function magazine(pen: Pen, l: number, holds: number) {
  const w = 0.26 * l,
    high = 0.34 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0], dark, { cap: joint, cut: 0.008 * l });
  // Thick walls at both ends and one side. The other side is cut away.
  for (const side of [-1, 1])
    block(pen, side > 0 ? [0.42 * l, 0.5 * l] : [-0.5 * l, -0.42 * l], [-w, w], [0, high], shell, { cap: plate });
  block(pen, [-0.42 * l, 0.42 * l], [-w, -0.86 * w], [0, high - 0.03 * l], shell);
  block(pen, [-0.42 * l, 0.42 * l], [-w, -0.2 * w], [high - 0.03 * l, high], plate, { cut: 0 });
  const shelves = spread(holds, 0.075 * l, 0.26 * l);
  shelves.forEach((z, i) => {
    const y = 0.1 * w - i * 0.24 * w;
    missile(pen, [-0.4 * l, 0.4 * l], y, z, 0.034 * l);
    for (const x of pen.near ? [-0.28 * l, 0.02 * l, 0.3 * l] : []) {
      block(pen, [x - 0.012 * l, x + 0.012 * l], [-0.9 * w, y + 0.05 * l], [z - 0.05 * l, z - 0.026 * l], dark);
      hoop(pen, 'x', [x, y, z], 0.036 * l, 0.006 * l, 0.018 * l, brass);
    }
  });
  if (!pen.near) return;
  for (const x of [-0.28 * l, 0.02 * l, 0.3 * l])
    rod(pen, [x, -0.8 * w, 0], [x, -0.8 * w, high], 0.012 * l, steel, { n: 6 });
  door(pen, [0.46 * l, w, 0], 'y', 1);
  for (const x of spread(4, -0.34 * l, 0.34 * l))
    pen.b.box(x, -0.85 * w, high - 0.06 * l, 0.08 * l, 0.02 * l, 0.012 * l, lamp, 1.2);
  railing(
    pen,
    [
      [-0.4 * l, 0.92 * w, 0],
      [0.4 * l, 0.92 * w, 0],
    ],
    8,
  );
}
