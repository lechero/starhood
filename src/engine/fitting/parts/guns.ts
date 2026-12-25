import type { Vec3 } from '../../../lib/astro/kepler';
import { ball, base, block, bore, dark, drum, eye, joint, shell, steel, tube, type Pen } from '../shapes';

// Chain guns, autocannon and point defense: small mounts on a low ring.

/** A rotary gun: barrels round a spindle inside a finned cooling sleeve. */
function rotary(pen: Pen, x0: number, x1: number, y: number, z: number, r: number, barrels: number): Vec3 {
  const l = x1 - x0;
  tube(
    pen,
    [
      [x0, r * 0.9],
      [x0 + l * 0.06, r * 1.15],
      [x0 + l * 0.2, r * 1.15],
      [x0 + l * 0.24, r * 0.75],
    ],
    dark,
    { y, z, cap: joint },
  );
  if (!pen.near) {
    tube(
      pen,
      [
        [x0 + l * 0.2, r * 0.8],
        [x1, r * 0.7],
      ],
      steel,
      { y, z, cap: bore },
    );
    return [x1, y, z];
  }
  for (let i = 0; i < barrels; i++) {
    const a = (i * Math.PI * 2) / barrels + Math.PI / 2;
    const [v, w] = [y + 0.6 * r * Math.cos(a), z + 0.6 * r * Math.sin(a)];
    tube(
      pen,
      [
        [x0 + l * 0.2, r * 0.26],
        [x1 - l * 0.01, r * 0.26],
        [x1, r * 0.31],
      ],
      steel,
      { y: v, z: w, cap: bore, n: 8 },
    );
  }
  // Fins of the cooling sleeve, open towards the muzzle.
  const fins = 7;
  for (let i = 0; i < fins; i++) {
    const x = x0 + l * (0.28 + 0.05 * i);
    tube(
      pen,
      [
        [x, r * 1.1],
        [x + l * 0.018, r * 1.1],
      ],
      i % 3 ? shell : dark,
      { y, z },
    );
  }
  tube(
    pen,
    [
      [x1 - l * 0.14, r * 1.02],
      [x1 - l * 0.09, r * 1.02],
    ],
    dark,
    { y, z },
  );
  return [x1, y, z];
}

export function chainGun(pen: Pen, length: number, twin = false): Vec3[] {
  const k = length / (twin ? 16 : 8);
  base(pen, twin ? 'M' : 'S');
  const w = twin ? 2 : 1;
  const breech = -0.32 * length,
    muzzle = breech + length,
    axis = (twin ? 2.6 : 1.45) * k;
  // A yoke either side, and the housing with its ammunition drum between.
  for (const side of [-1, 1])
    block(
      pen,
      [-1.1 * k * w, 0.7 * k * w],
      [side * 1.35 * k * w - 0.22 * k * w, side * 1.35 * k * w + 0.22 * k * w],
      [0.2 * k, axis + 0.55 * k * w],
      shell,
    );
  block(
    pen,
    [breech + 0.2 * k, 0.9 * k * w],
    [-0.95 * k * w, 0.95 * k * w],
    [axis - 0.75 * k * w, axis + 0.85 * k * w],
    shell,
    { cap: dark },
  );
  if (pen.near) {
    drum(
      pen,
      [
        [axis + 0.7 * k * w, 0.62 * k * w],
        [axis + 1.15 * k * w, 0.62 * k * w],
        [axis + 1.25 * k * w, 0.5 * k * w],
      ],
      dark,
      { x: -1.2 * k * w },
    );
    pen.b.box(0.95 * k * w, 0.55 * k * w, axis + 0.62 * k * w, 0.12 * k, 0.34 * k * w, 0.2 * k * w, eye, 1.1);
  }
  const lanes = twin ? [-1, 1] : [0];
  return lanes.map((side) =>
    rotary(pen, 0.4 * k, muzzle, side * 1.0 * k, axis, (twin ? 0.72 : 0.62) * k, twin ? 6 : 5),
  );
}

/** One 50 mm gun in a sleeve, half sunk in the skin of a fighter or on a small ring. */
export function autocannon(pen: Pen, length: number, fixed: boolean): Vec3[] {
  const axis = fixed ? 0.12 : 0.75;
  if (!fixed) {
    base(pen, 'S');
    block(pen, [-1.1, 0.9], [-0.7, 0.7], [0.1, 1.25], shell, { cap: dark });
  }
  const from = -0.35 * length,
    to = 0.65 * length;
  tube(
    pen,
    [
      [from, 0.2],
      [from + 0.3, 0.34],
      [from + 1.7, 0.34],
      [from + 1.9, 0.2],
    ],
    dark,
    { z: axis },
  );
  tube(
    pen,
    [
      [from + 1.8, 0.1],
      [to - 0.5, 0.1],
      [to - 0.48, 0.17],
      [to, 0.17],
    ],
    steel,
    { z: axis, cap: bore, n: pen.near ? 10 : 6 },
  );
  if (pen.near)
    for (let i = 0; i < 5; i++)
      tube(
        pen,
        [
          [from + 2.1 + i * 0.22, 0.2],
          [from + 2.18 + i * 0.22, 0.2],
        ],
        shell,
        { z: axis, n: 10 },
      );
  return [[to, 0, axis]];
}

/** A small ball turret with a glass eye. */
export function laser(pen: Pen, length: number): Vec3[] {
  const r = length * 0.27;
  base(pen, 'S');
  drum(
    pen,
    [
      [0.1, r * 1.15],
      [r * 0.55, r * 1.08],
      [r * 0.7, r * 0.9],
    ],
    shell,
  );
  ball(pen, 0, 0, r * 1.15, r, dark);
  tube(
    pen,
    [
      [r * 0.6, r * 0.52],
      [r * 1.02, r * 0.5],
      [r * 1.16, r * 0.42],
    ],
    shell,
    { z: r * 1.25, cap: joint },
  );
  tube(
    pen,
    [
      [r * 1.12, r * 0.33],
      [r * 1.2, r * 0.26],
    ],
    eye,
    { z: r * 1.25, glow: 1.6 },
  );
  return [[r * 1.22, 0, r * 1.25]];
}

/** Four emitters on one plate that share their targets. */
export function laserGrid(pen: Pen, length: number): Vec3[] {
  const h = length / 2;
  block(pen, [-h, h], [-h * 0.62, h * 0.62], [-0.5, h * 0.12], dark, { cap: shell });
  const out: Vec3[] = [];
  for (const x of [-0.55, 0.55])
    for (const y of [-0.32, 0.32]) {
      const r = h * 0.17;
      drum(
        pen,
        [
          [h * 0.1, r * 1.3],
          [h * 0.2, r * 1.2],
        ],
        joint,
        { x: x * h, y: y * h },
      );
      ball(pen, x * h, y * h, h * 0.24, r, shell);
      tube(
        pen,
        [
          [x * h + r * 0.6, r * 0.5],
          [x * h + r * 1.1, r * 0.42],
        ],
        eye,
        { y: y * h, z: h * 0.28, glow: 1.5 },
      );
      out.push([x * h + r * 1.12, y * h, h * 0.28]);
    }
  return out;
}
