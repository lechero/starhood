import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  base,
  block,
  bore,
  brass,
  dark,
  drum,
  extrude,
  eye,
  hoop,
  joint,
  plate,
  rod,
  shell,
  spread,
  steel,
  tube,
  type Pen,
  type Span,
} from '../shapes';

// Chain guns, autocannon and point defense: small mounts on a low ring.

/** A rotary gun: barrels round a spindle inside a finned cooling sleeve. */
function rotary(pen: Pen, x0: number, x1: number, y: number, z: number, r: number, barrels: number): Vec3 {
  const l = x1 - x0;
  tube(
    pen,
    [
      [x0, r * 0.95],
      [x0 + l * 0.05, r * 1.18],
      [x0 + l * 0.2, r * 1.18],
      [x0 + l * 0.24, r * 0.8],
    ],
    dark,
    { y, z, cap: joint, ends: 'last', n: pen.near ? 12 : 6 },
  );
  if (!pen.near) {
    tube(
      pen,
      [
        [x0 + l * 0.2, r * 0.8],
        [x1, r * 0.7],
      ],
      steel,
      { y, z, cap: bore, ends: 'last' },
    );
    return [x1, y, z];
  }
  // Fins of the cooling sleeve, open towards the muzzle. They stand still.
  for (const [i, x] of spread(6, x0 + l * 0.29, x0 + l * 0.58).entries())
    hoop(pen, 'x', [x, y, z], r * 1.0, r * 0.22, l * 0.022, i % 2 ? shell : dark, { n: 12 });
  const muzzle: Vec3 = [x1, y, z];
  if (pen.rotor) {
    pen.rotor.at.push([0, y, z]);
    if (pen.rotor.at.length > 1) return muzzle;
    pen = { ...pen, b: pen.rotor.b };
    y = z = 0;
  }
  tube(
    pen,
    [
      [x0 + l * 0.2, r * 0.3],
      [x1 - l * 0.1, r * 0.3],
    ],
    joint,
    { y, z, n: 6 },
  );
  for (let i = 0; i < barrels; i++) {
    const a = (i * Math.PI * 2) / barrels + Math.PI / 2;
    tube(
      pen,
      [
        [x0 + l * 0.2, r * 0.25],
        [x1 - l * 0.06, r * 0.25],
        [x1 - l * 0.05, r * 0.31],
        [x1, r * 0.31],
      ],
      [steel, dark, dark],
      { y: y + 0.6 * r * Math.cos(a), z: z + 0.6 * r * Math.sin(a), cap: bore, n: 6, ends: 'last' },
    );
  }
  hoop(pen, 'x', [x1 - l * 0.12, y, z], r * 0.94, r * 0.2, l * 0.05, dark, { n: 12 });
  return muzzle;
}

export function chainGun(pen: Pen, length: number, twin = false): Vec3[] {
  const k = length / (twin ? 16 : 8);
  base(pen, twin ? 'M' : 'S');
  const w = twin ? 2 : 1;
  const breech = -0.34 * length,
    muzzle = breech + 0.98 * length,
    axis = (twin ? 2.7 : 1.5) * k;
  const low = 0.2 * k * w;
  // A yoke either side, and the housing between them.
  for (const side of [-1, 1])
    extrude(
      pen,
      'y',
      [
        [-1.35 * k * w, low],
        [1.05 * k * w, low],
        [0.55 * k * w, axis + 0.5 * k * w],
        [-0.55 * k * w, axis + 0.5 * k * w],
      ],
      (side > 0 ? [1.08, 1.46] : [-1.46, -1.08]).map((v) => v * k * w) as Span,
      plate,
      { cut: 0.08 * k * w },
    );
  extrude(
    pen,
    'y',
    [
      [breech + 0.1 * k, axis - 0.7 * k * w],
      [0.75 * k * w, axis - 0.7 * k * w],
      [1.0 * k * w, axis - 0.3 * k * w],
      [0.55 * k * w, axis + 0.8 * k * w],
      [breech + 0.6 * k, axis + 0.8 * k * w],
      [breech + 0.1 * k, axis + 0.2 * k * w],
    ],
    [-0.98 * k * w, 0.98 * k * w],
    shell,
    { cut: 0.1 * k * w },
  );
  if (pen.near) {
    drum(
      pen,
      [
        [0.14 * k * w, 0.8 * k * w],
        [axis - 0.6 * k * w, 0.7 * k * w],
      ],
      joint,
      { ends: 'none' },
    );
    // The ammunition drum, its feed, and the eye that aims.
    drum(
      pen,
      [
        [axis + 0.7 * k * w, 0.66 * k * w],
        [axis + 1.15 * k * w, 0.66 * k * w],
        [axis + 1.25 * k * w, 0.54 * k * w],
      ],
      [dark, steel],
      { x: -1.15 * k * w, cap: dark, ends: 'last' },
    );
    for (const x of spread(4, -0.35 * k * w, 0.4 * k * w))
      block(
        pen,
        [x - 0.1 * k * w, x + 0.1 * k * w],
        [-0.32 * k * w, 0.32 * k * w],
        [axis + 0.6 * k * w, axis + 0.96 * k * w],
        brass,
      );
    block(
      pen,
      [0.25 * k * w, 0.72 * k * w],
      [0.45 * k * w, 0.9 * k * w],
      [axis + 0.4 * k * w, axis + 1.05 * k * w],
      dark,
    );
    pen.b.box(0.72 * k * w, 0.67 * k * w, axis + 0.82 * k * w, 0.1 * k * w, 0.28 * k * w, 0.2 * k * w, eye, 1.1);
  }
  const lanes = twin ? [-1, 1] : [0];
  return lanes.map((side) =>
    rotary(pen, 0.5 * k * w, muzzle, side * 0.95 * k, axis, (twin ? 0.74 : 0.64) * k, twin ? 6 : 5),
  );
}

/** One 50 mm gun in a sleeve, half sunk in the skin of a fighter or in a low cupola. */
export function autocannon(pen: Pen, length: number, fixed: boolean): Vec3[] {
  const axis = fixed ? 0.12 : 0.95;
  const from = -0.35 * length,
    to = 0.65 * length;
  if (!fixed) {
    base(pen, 'S');
    extrude(
      pen,
      'y',
      [
        [-1.7, 0.3],
        [1.55, 0.3],
        [1.7, 0.6],
        [0.7, 1.7],
        [-1.0, 1.7],
        [-1.75, 1.1],
      ],
      [-0.95, 0.95],
      shell,
      { cut: 0.16 },
    );
    if (pen.near) {
      for (const side of [-1, 1])
        extrude(
          pen,
          'y',
          [
            [-1.3, 0.3],
            [1.1, 0.3],
            [0.5, 1.4],
            [-0.8, 1.4],
          ],
          side > 0 ? [0.9, 1.25] : [-1.25, -0.9],
          plate,
          { cut: 0.07 },
        );
      drum(
        pen,
        [
          [1.6, 0.45],
          [1.85, 0.45],
          [1.92, 0.36],
        ],
        dark,
        { x: -0.45, ends: 'last' },
      );
      pen.b.box(0.95, 0.5, 1.5, 0.3, 0.3, 0.22, eye, 1);
    }
  }
  tube(
    pen,
    [
      [from, 0.2],
      [from + 0.3, 0.34],
      [from + 2.5, 0.34],
      [from + 2.7, 0.2],
    ],
    [steel, dark, steel],
    { z: axis },
  );
  tube(
    pen,
    [
      [from + 2.6, 0.11],
      [to - 0.5, 0.11],
      [to - 0.48, 0.18],
      [to, 0.18],
    ],
    [steel, dark, dark],
    { z: axis, hole: pen.near ? 0.09 : 0, n: pen.near ? 10 : 6, ends: 'last', cap: bore },
  );
  if (pen.near) {
    for (const x of spread(6, from + 2.85, to - 0.75)) hoop(pen, 'x', [x, 0, axis], 0.17, 0.1, 0.07, shell, { n: 10 });
    if (fixed) block(pen, [from + 0.7, from + 1.7], [-0.28, 0.28], [axis + 0.2, axis + 0.46], brass);
  }
  return [[to, 0, axis]];
}

/** A small ball turret with a glass eye. */
export function laser(pen: Pen, length: number): Vec3[] {
  const r = length * 0.21,
    axis = r * 1.5,
    out = length * 0.49;
  base(pen, 'S');
  if (pen.near)
    drum(
      pen,
      [
        [0.1, r * 1.35],
        [r * 0.55, r * 1.3],
        [r * 0.75, r * 1.1],
      ],
      [shell, plate],
      { ends: 'last', cap: joint },
    );
  ball(pen, 0, 0, axis, r, dark);
  for (const side of [-1, 1])
    extrude(
      pen,
      'y',
      [
        [-0.75 * r, 0.4 * r],
        [0.75 * r, 0.4 * r],
        [0.35 * r, axis + 0.4 * r],
        [-0.35 * r, axis + 0.4 * r],
      ],
      side > 0 ? [0.95 * r, 1.2 * r] : [-1.2 * r, -0.95 * r],
      plate,
      { cut: 0.05 * r },
    );
  // The hood, with the glass a little way in.
  tube(
    pen,
    [
      [r * 0.6, r * 0.62],
      [r * 1.3, r * 0.56],
      [r * 1.4, r * 0.66],
      [out, r * 0.6],
    ],
    [shell, dark, steel],
    { z: axis, hole: r * 0.46, deep: r * 0.4, cap: eye, shine: 0.7, ends: 'last' },
  );
  if (pen.near) {
    ball(pen, out - 0.42 * r, 0, axis, 0.3 * r, eye, 1.4, 10);
    for (const x of spread(5, -length * 0.4, -0.95 * r))
      block(pen, [x - 0.07 * r, x + 0.07 * r], [-0.6 * r, 0.6 * r], [axis - 0.55 * r, axis + 0.55 * r], shell);
  }
  tube(
    pen,
    [
      [-length * 0.43, r * 0.4],
      [-0.8 * r, r * 0.4],
    ],
    joint,
    { z: axis, n: pen.near ? 10 : 4 },
  );
  return [[out, 0, axis]];
}

/** Four emitters on one stepped plate that share their targets. */
export function laserGrid(pen: Pen, length: number): Vec3[] {
  const h = length / 2,
    r = h * 0.17;
  block(pen, [-h, h], [-h * 0.62, h * 0.62], [-0.05 * h, h * 0.1], dark, { cap: shell });
  // The rear pair stands higher, so it sees over the pair in front.
  const step = h * 0.38;
  extrude(
    pen,
    'y',
    [
      [-0.92 * h, 0.08 * h],
      [0.12 * h, 0.08 * h],
      [-0.12 * h, step],
      [-0.84 * h, step],
    ],
    [-h * 0.54, h * 0.54],
    shell,
    {
      cut: 0.03 * h,
    },
  );
  const out: Vec3[] = [];
  for (const [x, floor] of [
    [-0.5 * h, step],
    [0.62 * h, h * 0.1],
  ])
    for (const y of [-0.32 * h, 0.32 * h]) {
      const z = floor + r * 1.05,
        end = x + r * 1.45;
      out.push([end, y, z]);
      if (!pen.near) {
        drum(
          pen,
          [
            [floor, r * 1.1],
            [z + 0.6 * r, 0.8 * r],
          ],
          dark,
          { x, y, ends: 'last' },
        );
        pen.b.quad(
          [end, y - r / 2, z - r / 2],
          [end, y + r / 2, z - r / 2],
          [end, y + r / 2, z + r / 2],
          [end, y - r / 2, z + r / 2],
          eye,
          0.8,
        );
        continue;
      }
      drum(
        pen,
        [
          [floor, r * 1.3],
          [floor + 0.35 * r, r * 1.2],
        ],
        joint,
        { x, y, ends: 'last' },
      );
      ball(pen, x, y, z, r, dark, 0, 12);
      tube(
        pen,
        [
          [x + 0.6 * r, 0.6 * r],
          [end, 0.55 * r],
        ],
        plate,
        { y, z, hole: 0.42 * r, deep: 0.3 * r, cap: eye, shine: 1, ends: 'last', n: 12 },
      );
      ball(pen, end - 0.35 * r, y, z, 0.26 * r, eye, 1.4, 6);
      // Cables run to the box they share.
      rod(pen, [x - r, y, floor + 0.12 * r], [-0.5 * h, y * 0.35, step + 0.12 * r], 0.12 * r, bore, { n: 5 });
    }
  if (pen.near) {
    block(pen, [-0.68 * h, -0.32 * h], [-0.13 * h, 0.13 * h], [step, step + 0.13 * h], plate, { cap: dark });
    for (const y of spread(5, -0.4 * h, 0.4 * h))
      block(pen, [0.2 * h, 0.4 * h], [y - 0.03 * h, y + 0.03 * h], [0.1 * h, 0.17 * h], dark);
  }
  return out;
}
