import type { Vec3 } from '../../../lib/astro/kepler';
import {
  block,
  brass,
  dark,
  door,
  drum,
  axle,
  extrude,
  hot,
  joint,
  pipe,
  plate,
  railing,
  rod,
  shell,
  spread,
  steel,
  tube,
  warning,
  type Pen,
} from '../shapes';

const frost = 0xbfe4f2;

/** Three long thin fins on a spine, red at the root where the heat comes in. */
export function radiator(pen: Pen, l: number) {
  const r = 0.028 * l,
    high = 0.17 * l;
  extrude(
    pen,
    'x',
    [
      [-0.075 * l, -0.03 * l],
      [0.075 * l, -0.03 * l],
      [0.05 * l, r],
      [-0.05 * l, r],
    ],
    [-0.5 * l, 0.5 * l],
    dark,
    { cut: 0.015 * l },
  );
  for (const lean of [-0.62, 0, 0.62]) {
    const s = Math.sin(lean),
      c = Math.cos(lean),
      reach = lean ? high : 1.1 * high;
    // A place on the fin: along it, and up from the spine.
    const at = (x: number, d: number, side = 0): Vec3 => [
      x,
      0.045 * l * Math.sign(lean) + s * d + c * side,
      r * 0.6 + c * d - s * side,
    ];
    const thick = 0.0028 * l;
    for (const side of pen.near ? [-thick, thick] : [0]) {
      pen.b.quad(
        at(-0.47 * l, 0, side),
        at(0.46 * l, 0, side),
        at(0.455 * l, 0.13 * reach, side),
        at(-0.47 * l, 0.13 * reach, side),
        hot,
        0.55,
      );
      pen.b.quad(
        at(-0.47 * l, 0.13 * reach, side),
        at(0.455 * l, 0.13 * reach, side),
        at(0.445 * l, 0.3 * reach, side),
        at(-0.475 * l, 0.3 * reach, side),
        0x7a4240,
        0.12,
      );
      pen.b.quad(
        at(-0.475 * l, 0.3 * reach, side),
        at(0.445 * l, 0.3 * reach, side),
        at(0.36 * l, reach, side),
        at(-0.49 * l, reach, side),
        shell,
      );
    }
    if (!pen.near) continue;
    // Pipes carry the heat up through the panels.
    for (const x of spread(12, -0.45 * l, 0.36 * l))
      rod(pen, at(x, 0), at(x - 0.006 * l, 0.97 * reach), 0.0042 * l, steel, { n: 4, open: true });
    rod(pen, at(-0.49 * l, reach), at(0.36 * l, reach), 0.006 * l, plate, { n: 6 });
    rod(pen, at(0.36 * l, reach), at(0.46 * l, 0), 0.006 * l, plate, { n: 6 });
    rod(pen, at(-0.47 * l, 0), at(-0.49 * l, reach), 0.006 * l, plate, { n: 6 });
  }
  if (!pen.near) return;
  for (const side of [-1, 1]) {
    tube(
      pen,
      [
        [-0.46 * l, 0.012 * l],
        [0.44 * l, 0.012 * l],
      ],
      brass,
      { y: side * 0.074 * l, z: 0.006 * l, n: 8 },
    );
    for (const x of spread(6, -0.42 * l, 0.42 * l))
      block(
        pen,
        [x - 0.012 * l, x + 0.012 * l],
        [side * 0.075 * l - 0.018 * l, side * 0.075 * l + 0.018 * l],
        [-0.03 * l, 0.022 * l],
        shell,
      );
  }
}

/** A pump, a tank white with frost, and pipes that go back and forth between two headers. */
export function coolantLoop(pen: Pen, l: number) {
  const w = 0.3 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0], dark, { cap: joint, cut: 0.02 * l });
  drum(
    pen,
    [
      [0, 0.12 * l],
      [0.04 * l, 0.15 * l],
      [0.36 * l, 0.15 * l],
      [0.43 * l, 0.06 * l],
    ],
    [dark, frost, plate],
    { x: -0.3 * l, y: -0.06 * l, cap: steel, ends: 'last' },
  );
  axle(
    pen,
    [
      [0.02 * l, 0.075 * l],
      [0.05 * l, 0.1 * l],
      [0.17 * l, 0.1 * l],
      [0.2 * l, 0.075 * l],
    ],
    [dark, shell, dark],
    { x: -0.02 * l, z: 0.11 * l, cap: steel },
  );
  // More turns in a large loop, never thicker walls between them.
  const turns = pen.near ? Math.round(3 + 0.8 * Math.sqrt(l)) : 2;
  const rows = spread(turns, 0.07 * l, 0.4 * l);
  for (const y of pen.near ? [-0.2 * l, 0, 0.2 * l] : [0]) {
    const path = rows.flatMap((z, i): Vec3[] =>
      i % 2
        ? [
            [0.44 * l, y, z],
            [0.14 * l, y, z],
          ]
        : [
            [0.14 * l, y, z],
            [0.44 * l, y, z],
          ],
    );
    if (pen.near)
      for (let i = 1; i < path.length; i++) rod(pen, path[i - 1], path[i], 0.014 * l, i % 2 ? steel : frost, { n: 6 });
    else block(pen, [0.14 * l, 0.44 * l], [-0.2 * l, 0.2 * l], [0.07 * l, 0.4 * l], steel, { cut: 0 });
  }
  if (!pen.near) return;
  for (const x of [0.11 * l, 0.47 * l])
    for (const y of [-0.2 * l, 0, 0.2 * l])
      block(pen, [x - 0.018 * l, x + 0.018 * l], [y - 0.03 * l, y + 0.03 * l], [0, 0.45 * l], shell);
  block(pen, [0.08 * l, 0.5 * l], [-0.25 * l, 0.25 * l], [0.44 * l, 0.47 * l], plate);
  pipe(
    pen,
    [
      [-0.3 * l, -0.06 * l, 0.42 * l],
      [-0.3 * l, -0.06 * l, 0.5 * l],
      [-0.02 * l, -0.06 * l, 0.5 * l],
      [0.11 * l, -0.06 * l, 0.46 * l],
    ],
    0.024 * l,
    frost,
    { n: 8 },
  );
  pipe(
    pen,
    [
      [-0.02 * l, 0.11 * l, 0.2 * l],
      [-0.02 * l, 0.11 * l, 0.32 * l],
      [0.1 * l, 0.11 * l, 0.32 * l],
    ],
    0.024 * l,
    brass,
    { n: 8 },
  );
  for (const z of [0.1 * l, 0.3 * l])
    drum(
      pen,
      [
        [z, 0.156 * l],
        [z + 0.018 * l, 0.156 * l],
      ],
      dark,
      { x: -0.3 * l, y: -0.06 * l },
    );
  block(pen, [-0.44 * l, -0.3 * l], [0.16 * l, 0.24 * l], [0, 0.18 * l], shell, { cap: dark });
  pen.b.box(-0.37 * l, 0.242 * l, 0.13 * l, 0.08 * l, 0.004 * l, 0.03 * l, warning, 0.8);
  if (l > 20) {
    railing(
      pen,
      [
        [-0.48 * l, 0.95 * w, 0],
        [0.48 * l, 0.95 * w, 0],
      ],
      8,
    );
    door(pen, [0.3 * l, 0.251 * l, 0], 'y', 1);
  }
}
