import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  block,
  brass,
  dark,
  door,
  drum,
  ember,
  extrude,
  hoop,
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
  windows,
  type Pen,
} from '../shapes';

// FTL drives, and the disruptors that are poor copies of one. A drive is a
// ring of coils round a gap where space is bent. A disruptor has the ring and
// none of the control.
const rift = 0x8f8bff;

function bed(pen: Pen, l: number, w: number) {
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0], dark, { cap: joint, cut: 0.03 * l });
  if (l > 20)
    for (const y of [-0.96 * w, 0.96 * w])
      railing(
        pen,
        [
          [-0.46 * l, y, 0],
          [0.46 * l, y, 0],
        ],
        8,
      );
}
/** Coil packs round a ring that stands across x. */
function packs(pen: Pen, n: number, r: number, z: number, thick: number, wide: number, paint: number) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / n,
      at = (x: number): Vec3 => [x, r * Math.cos(a), z + r * Math.sin(a)];
    rod(pen, at(-wide), at(wide), thick, paint, { n: 6 });
  }
}

export function ftlDrive(pen: Pen, l: number) {
  const r = 0.25 * l,
    z = 0.33 * l;
  bed(pen, l, 0.32 * l);
  hoop(pen, 'x', [0, 0, z], r, 0.08 * l, 0.13 * l, shell, { rim: plate, n: pen.near ? 28 : 6 });
  for (const side of [-1, 1]) {
    // Two spindles point at each other across the gap.
    tube(
      pen,
      [
        [side * 0.44 * l, 0.1 * l],
        [side * 0.3 * l, 0.1 * l],
        [side * 0.18 * l, 0.05 * l],
        [side * 0.05 * l, 0.012 * l],
      ],
      [dark, shell, steel],
      { z, n: pen.near ? 16 : 4 },
    );
    extrude(
      pen,
      'x',
      [
        [-0.11 * l, 0],
        [0.11 * l, 0],
        [0.07 * l, z - 0.06 * l],
        [-0.07 * l, z - 0.06 * l],
      ],
      side > 0 ? [0.32 * l, 0.42 * l] : [-0.42 * l, -0.32 * l],
      shell,
      {
        cut: 0.01 * l,
      },
    );
    extrude(
      pen,
      'y',
      [
        [-0.1 * l, 0],
        [0.1 * l, 0],
        [0.05 * l, 0.17 * l],
        [-0.05 * l, 0.17 * l],
      ],
      side > 0 ? [0.14 * l, 0.26 * l] : [-0.26 * l, -0.14 * l],
      dark,
      { cut: 0.01 * l },
    );
  }
  ball(pen, 0, 0, z, 0.035 * l, rift, 1.6, pen.near ? 12 : 6);
  if (!pen.near) return;
  packs(pen, Math.round(8 + 0.9 * Math.sqrt(l)), 1.02 * r, z, 0.03 * l, 0.088 * l, brass);
  hoop(pen, 'x', [0, 0, z], r - 0.045 * l, 0.008 * l, 0.05 * l, rift, { rim: rift, glow: 1, n: 28 });
  for (const side of [-1, 1]) {
    for (const x of [0.24 * l, 0.36 * l])
      hoop(pen, 'x', [side * x, 0, z], 0.108 * l, 0.022 * l, 0.025 * l, brass, { n: 16 });
    // Coolant all the way, or the drive goes critical.
    pipe(
      pen,
      [
        [-0.38 * l, side * 0.15 * l, 0.0],
        [-0.38 * l, side * 0.15 * l, 0.12 * l],
        [-0.12 * l, side * 0.25 * l, 0.12 * l],
        [0.12 * l, side * 0.25 * l, 0.12 * l],
        [0.38 * l, side * 0.15 * l, 0.12 * l],
        [0.38 * l, side * 0.15 * l, 0],
      ],
      0.014 * l,
      steel,
      { n: 6 },
    );
  }
  if (l > 20) door(pen, [0.421 * l, 0, 0], 'x', 1);
  if (l > 100) windows(pen, 8, [-0.08 * l, 0.08 * l], 0.262 * l, 0.03 * l);
}

/** The human drive for short, exact jumps: three rings, each free to turn inside the next. */
export function preciseDrive(pen: Pen, l: number) {
  const r = 0.3 * l,
    z = 0.36 * l;
  bed(pen, l, 0.34 * l);
  const n = pen.near ? 28 : 8;
  hoop(pen, 'y', [0, 0, z], r, 0.05 * l, 0.07 * l, shell, { rim: plate, n });
  hoop(pen, 'x', [0, 0, z], 0.82 * r, 0.04 * l, 0.055 * l, dark, { rim: steel, n });
  if (pen.near) hoop(pen, 'z', [0, 0, z], 0.65 * r, 0.03 * l, 0.045 * l, shell, { rim: rift, glow: 0.7, n });
  ball(pen, 0, 0, z, 0.075 * l, rift, 1.1, pen.near ? 14 : 6);
  for (const side of [-1, 1])
    extrude(
      pen,
      'y',
      [
        [side * 0.45 * l, 0],
        [side * 0.18 * l, 0],
        [side * 0.27 * l, z],
        [side * 0.34 * l, z],
      ],
      [-0.08 * l, 0.08 * l],
      shell,
      { cut: 0.012 * l },
    );
  if (!pen.near) return;
  for (const side of [-1, 1]) {
    // Bearings where a ring hangs in the next one.
    rod(pen, [side * 0.8 * r, 0, z], [side * 1.12 * r, 0, z], 0.026 * l, brass, { n: 10 });
    rod(pen, [0, side * 0.6 * r, z], [0, side * 0.9 * r, z], 0.022 * l, brass, { n: 10 });
    rod(pen, [0, 0, z + side * 0.72 * r], [0, 0, z + side * 0.98 * r], 0.022 * l, brass, { n: 10 });
    for (const x of [-0.12 * l, 0.12 * l]) {
      drum(
        pen,
        [
          [0, 0.05 * l],
          [0.13 * l, 0.05 * l],
          [0.15 * l, 0.03 * l],
        ],
        [dark, steel],
        { x, y: side * 0.25 * l, n: 12 },
      );
      pipe(
        pen,
        [
          [x, side * 0.25 * l, 0.14 * l],
          [2 * x, side * 0.25 * l, 0.14 * l],
          [2.6 * x, side * 0.085 * l, 0.14 * l],
        ],
        0.012 * l,
        brass,
        { n: 6 },
      );
    }
  }
  door(pen, [0.451 * l, 0, 0], 'x', 1);
}

/** The cheap copy: one split ring, spikes that point at a raw core, and heavy cables. */
export function disruptor(pen: Pen, l: number) {
  const r = 0.25 * l,
    z = 0.32 * l;
  bed(pen, l, 0.32 * l);
  hoop(pen, 'x', [0, 0, z], r, 0.05 * l, 0.2 * l, dark, { rim: shell, n: pen.near ? 18 : 8 });
  ball(pen, 0, 0, z, 0.06 * l, hot, 0.9, pen.near ? 10 : 6);
  const spikes = pen.near ? 9 : 3;
  for (const x of pen.near ? [-0.07 * l, 0.07 * l] : [0])
    for (let i = 0; i < spikes; i++) {
      const a = ((i + 0.5) * Math.PI * 2) / spikes,
        at = (d: number, off: number): Vec3 => [off, d * Math.cos(a), z + d * Math.sin(a)];
      rod(pen, at(1.16 * r, x), at(0.42 * r, 0.3 * x), 0.012 * l, i % 3 ? steel : ember, { n: 5 });
    }
  for (const x of [-0.36 * l, 0.36 * l])
    block(pen, [x - 0.1 * l, x + 0.1 * l], [-0.18 * l, 0.18 * l], [0, 0.22 * l], shell, { cap: dark });
  if (!pen.near) return;
  hoop(pen, 'x', [0.09 * l, 0, z], r, 0.062 * l, 0.02 * l, plate, { n: 18 });
  hoop(pen, 'x', [-0.09 * l, 0, z], r, 0.062 * l, 0.02 * l, plate, { n: 18 });
  for (const side of [-1, 1]) {
    extrude(
      pen,
      'y',
      [
        [-0.15 * l, 0],
        [0.15 * l, 0],
        [0.08 * l, 0.16 * l],
        [-0.08 * l, 0.16 * l],
      ],
      side > 0 ? [0.16 * l, 0.24 * l] : [-0.24 * l, -0.16 * l],
      shell,
      { cut: 0.01 * l },
    );
    for (const y of spread(3, -0.12 * l, 0.12 * l))
      pipe(
        pen,
        [
          [side * 0.36 * l, y, 0.21 * l],
          [side * 0.32 * l, y, 0.42 * l],
          [side * 0.18 * l, 1.2 * y, 0.5 * l],
          [side * 0.08 * l, 1.2 * y, z + 0.92 * r],
        ],
        0.014 * l,
        joint,
        { n: 6 },
      );
    for (const x of spread(4, 0.29 * l, 0.43 * l))
      pen.b.box(side * x, 0.182 * l, 0.11 * l, 0.02 * l, 0.01 * l, 0.12 * l, dark);
    pen.b.box(side * 0.36 * l, 0.18 * l, 0.2 * l, 0.16 * l, 0.012 * l, 0.01 * l, hot, 0.9);
  }
  door(pen, [0.461 * l, 0, 0], 'x', 1);
}

/** A small ring that is left behind. It lies flat in its cradle until then. */
export function buoy(pen: Pen, l: number) {
  const r = 0.43 * l,
    z = 0.075 * l;
  hoop(pen, 'z', [0, 0, z], r, 0.075 * l, 0.075 * l, shell, { rim: dark, n: pen.near ? 24 : 8 });
  drum(
    pen,
    [
      [0, 0.1 * l],
      [0.05 * l, 0.14 * l],
      [0.1 * l, 0.14 * l],
      [0.125 * l, 0.09 * l],
    ],
    [dark, shell, plate],
    { n: pen.near ? 14 : 6, ends: 'last', cap: joint },
  );
  ball(pen, 0, 0, 0.115 * l, 0.033 * l, hot, 1.2, pen.near ? 10 : 4);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3,
      at = (d: number, h: number, turn = 0): Vec3 => [d * Math.cos(a + turn), d * Math.sin(a + turn), h * l];
    rod(pen, at(0.13 * l, 0.07), at(r, 0.075), 0.018 * l, steel, { n: pen.near ? 6 : 3 });
    if (!pen.near) continue;
    // Clamps of the cradle hold the ring between the spokes.
    const c = at(r, 0, Math.PI / 3);
    drum(
      pen,
      [
        [-0.05 * l, 0.075 * l],
        [0.02 * l, 0.075 * l],
        [0.035 * l, 0.05 * l],
      ],
      dark,
      { x: c[0], y: c[1], n: 8 },
    );
    rod(pen, at(r - 0.06 * l, 0.12, Math.PI / 3), at(r + 0.055 * l, 0.12, Math.PI / 3), 0.014 * l, brass, { n: 4 });
    rod(pen, at(r - 0.055 * l, 0.02, Math.PI / 3), at(r - 0.055 * l, 0.125, Math.PI / 3), 0.012 * l, brass, { n: 4 });
    for (const turn of [0.35, -0.35]) ball(pen, ...at(r, 0.112, turn), 0.013 * l, hot, 1.2, 6);
  }
  if (pen.near) hoop(pen, 'z', [0, 0, 0.114 * l], r, 0.02 * l, 0.01 * l, hot, { rim: hot, glow: 0.5, n: 24 });
}
