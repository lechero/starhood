import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  base,
  block,
  bore,
  dark,
  door,
  drum,
  extrude,
  eye,
  glass,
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
  type Pen,
  type Span,
} from '../shapes';

// Everything that looks and listens. Dishes, flat arrays and long rods: no
// tube that could be taken for a gun.

/** The eye of a small craft, on a gimbal behind clear glass. */
export function seeker(pen: Pen, l: number) {
  const r = 0.17 * l,
    axis = 0.24 * l;
  block(pen, [-0.42 * l, 0.2 * l], [-0.12 * l, 0.12 * l], [-0.03 * l, 0.1 * l], dark, { cut: 0.03 * l });
  tube(
    pen,
    [
      [-0.49 * l, 0.5 * r],
      [-0.4 * l, 0.9 * r],
      [0.18 * l, r],
      [0.24 * l, r],
    ],
    [shell, shell, steel],
    { z: axis, ends: 'last', cap: joint },
  );
  ball(pen, 0.31 * l, 0, axis, 0.19 * l, glass, 0.15, pen.near ? 14 : 6);
  if (!pen.near) return;
  // What it looks with shows at the front of the glass.
  tube(
    pen,
    [
      [0.47 * l, 0.075 * l],
      [0.507 * l, 0.06 * l],
    ],
    joint,
    { z: axis, n: 12, hole: 0.05 * l, deep: 0.004 * l, cap: eye, shine: 1.2, ends: 'last' },
  );
  for (const x of spread(4, -0.32 * l, 0.08 * l))
    hoop(pen, 'x', [x, 0, axis], 1.0 * r, 0.12 * r, 0.02 * l, x < 0 ? dark : plate);
  hoop(pen, 'x', [0.25 * l, 0, axis], 1.08 * r, 0.2 * r, 0.05 * l, dark);
  for (const side of [-1, 1])
    rod(pen, [-0.1 * l, side * 0.9 * r, axis], [0.12 * l, side * 0.9 * r, axis], 0.012 * l, warning, { n: 5 });
}

/** A round dish on an arm, turned up by an angle. */
function dish(pen: Pen, [x, y, z]: Vec3, r: number, tilt: number, turn: number) {
  const n = pen.near ? 16 : 6;
  const [c, s, u, v] = [Math.cos(tilt), Math.sin(tilt), Math.cos(turn), Math.sin(turn)];
  // Along the way it looks, across it and up it.
  const at = (d: number, w: number, h: number): Vec3 => {
    const f = d * c - h * s;
    return [x + f * u - w * v, y + f * v + w * u, z + d * s + h * c];
  };
  const ring = (d: number, k: number) =>
    Array.from({ length: n }, (_, i) =>
      at(d, k * Math.cos((i * 2 * Math.PI) / n), k * Math.sin((i * 2 * Math.PI) / n)),
    );
  pen.b.shell([ring(0, 0.12 * r), ring(0.12 * r, 0.55 * r), ring(0.38 * r, r)], plate);
  if (!pen.near) return;
  pen.b.shell([ring(-0.06 * r, 0.14 * r), ring(0.05 * r, 0.57 * r), ring(0.36 * r, 1.03 * r), ring(0.42 * r, r)], dark);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + 0.5;
    rod(pen, at(0.2 * r, 0.7 * r * Math.cos(a), 0.7 * r * Math.sin(a)), at(0.85 * r, 0, 0), 0.025 * r, steel, {
      n: 4,
      open: true,
    });
  }
  ball(pen, ...at(0.85 * r, 0, 0), 0.09 * r, eye, 0.9, 6);
}

/** A flat array, leaning back: a panel of tiles in a frame that faces to one side. */
function panel(pen: Pen, [x0, x1]: Span, side: number, y: number, [z0, z1]: Span, lean: number) {
  const deep = 0.05 * (x1 - x0);
  extrude(
    pen,
    'x',
    [
      [side * y, z0],
      [side * (y - deep), z0],
      [side * (y - deep - lean), z1],
      [side * (y - lean), z1],
    ],
    [x0, x1],
    dark,
    { cut: 0.2 * deep },
  );
  if (!pen.near) return;
  const at = (u: number, v: number, off: number): Vec3 => [
    x0 + u * (x1 - x0),
    side * (y - v * lean + off),
    z0 + v * (z1 - z0),
  ];
  const [nu, nv] = [6, 3];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const [a, b, c, d] = [
        0.04 + (0.92 * i) / nu,
        0.04 + (0.92 * (i + 0.88)) / nu,
        0.06 + (0.88 * j) / nv,
        0.06 + (0.88 * (j + 0.86)) / nv,
      ];
      const lit = (i * 5 + j * 3) % 7 === 0;
      pen.b.quad(
        at(a, c, 0.1 * deep),
        at(b, c, 0.1 * deep),
        at(b, d, 0.1 * deep),
        at(a, d, 0.1 * deep),
        lit ? eye : shell,
        lit ? 0.35 : 0,
      );
    }
}

/** A low fairing with a dome, a dish, side arrays and rods that reach ahead. */
export function sensorSuite(pen: Pen, l: number) {
  const w = 0.17 * l;
  extrude(
    pen,
    'z',
    [
      [-0.46 * l, -0.6 * w],
      [-0.36 * l, -w],
      [0.2 * l, -w],
      [0.36 * l, -0.4 * w],
      [0.36 * l, 0.4 * w],
      [0.2 * l, w],
      [-0.36 * l, w],
      [-0.46 * l, 0.6 * w],
    ],
    [-0.03 * l, 0.09 * l],
    shell,
    { cut: 0.03 * l, cap: dark, foot: true },
  );
  // The dome, and the mast with the dish behind it.
  drum(
    pen,
    [
      [0.08 * l, 0.115 * l],
      [0.12 * l, 0.115 * l],
    ],
    dark,
    { x: 0.08 * l, ends: 'none', n: pen.near ? 16 : 6 },
  );
  ball(pen, 0.08 * l, 0, 0.13 * l, 0.11 * l, plate, 0, pen.near ? 16 : 6);
  rod(pen, [-0.24 * l, 0, 0.08 * l], [-0.24 * l, 0, 0.27 * l], 0.022 * l, steel);
  dish(pen, [-0.21 * l, 0, 0.29 * l], 0.11 * l, 0.35, 0);
  for (const side of [-1, 1]) {
    panel(pen, [-0.4 * l, -0.06 * l], side, 1.12 * w, [0.02 * l, 0.15 * l], 0.05 * l);
    rod(pen, [0.18 * l, side * 0.4 * w, 0.075 * l], [0.52 * l, side * 0.4 * w, 0.1 * l], 0.009 * l, steel, {
      n: pen.near ? 6 : 3,
    });
    if (!pen.near) continue;
    for (const x of spread(4, 0.36 * l, 0.5 * l))
      pen.b.box(x, side * 0.4 * w, 0.075 * l + ((x - 0.18 * l) * 0.025) / 0.34, 0.006 * l, 0.06 * l, 0.006 * l, steel);
    ball(pen, 0.52 * l, side * 0.4 * w, 0.1 * l, 0.014 * l, eye, 1, 6);
    rod(pen, [-0.34 * l, side * 0.05 * l, 0.08 * l], [-0.38 * l, side * 0.09 * l, 0.34 * l], 0.006 * l, steel, {
      n: 4,
    });
  }
  if (!pen.near) return;
  block(pen, [-0.3 * l, -0.18 * l], [-0.05 * l, 0.05 * l], [0.08 * l, 0.14 * l], dark);
  pen.b.box(0.24 * l, 0, 0.095 * l, 0.05 * l, 0.07 * l, 0.02 * l, bore);
  pen.b.box(0.266 * l, 0, 0.098 * l, 0.006 * l, 0.05 * l, 0.014 * l, eye, 1);
}

/** Every kind of scanner at once, on a beam that turns on the shared ring. */
export function sensorArray(pen: Pen, l: number) {
  const r = 17,
    deck = 0.13 * l;
  base(pen, 'L');
  drum(
    pen,
    [
      [0.1 * r, 0.62 * r],
      [0.24 * r, 0.62 * r],
      [deck, 0.4 * r],
    ],
    [dark, shell],
    { ends: 'none', n: pen.near ? 20 : 6 },
  );
  // The beam, tapered towards the bow.
  extrude(
    pen,
    'z',
    [
      [-0.46 * l, -0.07 * l],
      [-0.4 * l, -0.1 * l],
      [0.14 * l, -0.1 * l],
      [0.36 * l, -0.045 * l],
      [0.36 * l, 0.045 * l],
      [0.14 * l, 0.1 * l],
      [-0.4 * l, 0.1 * l],
      [-0.46 * l, 0.07 * l],
    ],
    [deck - 0.02 * l, deck + 0.045 * l],
    shell,
    { cut: 0.015 * l, cap: dark },
  );
  for (const side of [-1, 1]) {
    panel(pen, [-0.42 * l, 0.12 * l], side, 0.18 * l, [deck - 0.03 * l, deck + 0.15 * l], 0.06 * l);
    if (pen.near) {
      for (const x of [-0.32 * l, -0.02 * l])
        block(
          pen,
          [x - 0.012 * l, x + 0.012 * l],
          side > 0 ? [0.08 * l, 0.15 * l] : [-0.15 * l, -0.08 * l],
          [deck, deck + 0.03 * l],
          joint,
        );
      railing(
        pen,
        [
          [-0.4 * l, side * 0.055 * l, deck + 0.045 * l],
          [0.1 * l, side * 0.055 * l, deck + 0.045 * l],
        ],
        10,
      );
    }
  }
  if (pen.near)
    drum(
      pen,
      [
        [deck + 0.04 * l, 0.062 * l],
        [deck + 0.07 * l, 0.062 * l],
      ],
      dark,
      { x: 0.12 * l, ends: 'none' },
    );
  ball(pen, 0.12 * l, 0, deck + 0.075 * l, 0.06 * l, plate, 0, pen.near ? 16 : 6);
  const mast = -0.2 * l;
  rod(pen, [mast, 0, deck], [mast, 0, deck + 0.21 * l], 0.014 * l, steel, { n: pen.near ? 8 : 4 });
  dish(pen, [mast + 0.02 * l, 0, deck + 0.18 * l], 0.095 * l, 0.25, 0);
  rod(pen, [0.3 * l, 0, deck + 0.01 * l], [0.52 * l, 0, deck + 0.01 * l], 0.008 * l, steel, { n: pen.near ? 6 : 3 });
  if (!pen.near) return;
  dish(pen, [-0.4 * l, 0, deck + 0.1 * l], 0.055 * l, 0.5, Math.PI);
  rod(pen, [-0.4 * l, 0, deck + 0.04 * l], [-0.4 * l, 0, deck + 0.1 * l], 0.01 * l, steel);
  for (const x of spread(6, 0.38 * l, 0.5 * l))
    pen.b.box(x, 0, deck + 0.01 * l, 0.003 * l, 0.17 * l - 0.24 * (x - 0.38 * l), 0.004 * l, steel);
  // A cabin for the watch, in scale with everything round it.
  block(pen, [-0.12 * l, -0.02 * l], [-0.04 * l, 0.04 * l], [deck + 0.04 * l, deck + 0.095 * l], shell, { cap: plate });
  door(pen, [-0.09 * l, 0.04 * l, deck + 0.046 * l], 'y', 1);
  for (const y of spread(3, -0.022 * l, 0.022 * l)) pen.b.box(-0.02 * l, y, deck + 0.078 * l, 0.12, 0.9, 0.7, lamp, 1);
  pen.b.box(mast, 0, deck + 0.214 * l, 0.5, 0.5, 0.5, warning, 1.2);
}
