import type { Vec3 } from '../../../../lib/astro/kepler';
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
  plate,
  rod,
  shell,
  spread,
  steel,
  tube,
  warning,
  type Pen,
} from '../../shapes';

// The launchers of The Black Ship. All of them are low boxes, and the doors
// tell them apart: five large round ones, a grid of small ones, or a lid.

/** Five tubes behind five round doors, with a belt behind each. */
export function hawkPod(pen: Pen, l: number): Vec3[] {
  const w = 0.3 * l,
    top = 0.135 * l,
    axis = 0.062 * l,
    r = 0.042 * l,
    mouth = 0.48 * l;
  extrude(
    pen,
    'y',
    [
      [-0.5 * l, -0.05 * l],
      [0.43 * l, -0.05 * l],
      [0.45 * l, 0.03 * l],
      [0.38 * l, top],
      [-0.3 * l, top],
      [-0.5 * l, 0.05 * l],
    ],
    [-w, w],
    shell,
    { cut: 0.014 * l },
  );
  const lanes = spread(5, -0.23 * l, 0.23 * l);
  for (const [i, y] of lanes.entries()) {
    tube(
      pen,
      [
        [0.38 * l, 1.2 * r],
        [mouth, 1.2 * r],
      ],
      dark,
      {
        y,
        z: axis,
        hole: pen.near ? r : 0,
        deep: 0.05 * l,
        ends: 'last',
        cap: pen.near ? plate : bore,
        n: pen.near ? 14 : 5,
      },
    );
    if (!pen.near) continue;
    // The nose of a Hawk looks out of every tube. They stand ready at all times.
    tube(
      pen,
      [
        [mouth - 0.05 * l, 0.72 * r],
        [mouth - 0.02 * l, 0.52 * r],
        [mouth - 0.004 * l, 0.12 * r],
      ],
      [steel, warning],
      { y, z: axis, ends: 'last', n: 10 },
    );
    // Its door is a disc, swung up over the tube.
    hoop(pen, 'x', [0.415 * l, y, axis + 1.45 * r], 0.3 * r, 0.6 * r, 0.008 * l, i % 2 ? plate : steel, { n: 14 });
    // The belt that brings the next five.
    block(pen, [-0.26 * l, 0.3 * l], [y - 0.62 * r, y + 0.62 * r], [top - 0.01 * l, top + 0.008 * l], dark);
    for (const x of spread(5, -0.2 * l, 0.24 * l))
      pen.b.box(x, y, top + 0.009 * l, 0.02 * l, 0.95 * r, 0.004 * l, steel);
  }
  if (pen.near)
    for (const side of [-1, 1]) {
      pen.b.box(0.05 * l, side * (w + 0.002 * l), 0.06 * l, 0.5 * l, 0.008 * l, 0.014 * l, warning);
      for (const x of spread(4, -0.4 * l, 0.32 * l))
        block(
          pen,
          [x - 0.014 * l, x + 0.014 * l],
          side > 0 ? [w - 0.006 * l, w + 0.016 * l] : [-w - 0.016 * l, 0.006 * l - w],
          [-0.05 * l, 0.09 * l],
          dark,
        );
    }
  return lanes.map((y) => [mouth, y, axis]);
}

/** Two rows of four small tubes, tilted together on one block. */
export function counterTubes(pen: Pen, l: number): Vec3[] {
  const w = 0.22 * l,
    r = 0.034 * l,
    mouth = 0.47 * l;
  block(pen, [-0.5 * l, 0.36 * l], [-w, w], [-0.05 * l, 0.03 * l], dark, { cap: joint });
  extrude(
    pen,
    'y',
    [
      [-0.42 * l, 0.02 * l],
      [0.4 * l, 0.02 * l],
      [0.4 * l, 0.13 * l],
      [0.2 * l, 0.145 * l],
      [-0.32 * l, 0.145 * l],
      [-0.42 * l, 0.09 * l],
    ],
    [-0.94 * w, 0.94 * w],
    shell,
    { cut: 0.012 * l },
  );
  const out: Vec3[] = [];
  for (const z of [0.05 * l, 0.106 * l])
    for (const y of spread(4, -0.14 * l, 0.14 * l)) {
      tube(
        pen,
        [
          [0.38 * l, r],
          [mouth, r],
        ],
        steel,
        { y, z, hole: pen.near ? 0.76 * r : 0, deep: 0.04 * l, cap: bore, ends: 'last', n: pen.near ? 10 : 4 },
      );
      out.push([mouth, y, z]);
      if (pen.near)
        tube(
          pen,
          [
            [mouth - 0.036 * l, 0.5 * r],
            [mouth - 0.008 * l, 0.1 * r],
          ],
          ember,
          { y, z, ends: 'last', n: 8 },
        );
    }
  if (!pen.near) return out;
  // A sensor of its own: it has to find a missile before the ship does.
  drum(
    pen,
    [
      [0.14 * l, 0.05 * l],
      [0.148 * l, 0.05 * l],
    ],
    plate,
    { x: -0.18 * l, cap: joint, n: 14 },
  );
  pen.b.box(-0.18 * l, 0, 0.1485 * l, 0.05 * l, 0.03 * l, 0.003 * l, eye, 1);
  for (const x of spread(4, -0.06 * l, 0.16 * l)) pen.b.box(x, 0, 0.1465 * l, 0.02 * l, 1.6 * w, 0.004 * l, dark);
  for (const side of [-1, 1]) pen.b.box(-0.05 * l, side * 0.95 * w, 0.075 * l, 0.5 * l, 0.012 * l, 0.02 * l, warning);
  return out;
}

/** One mine in two arms under a hull: a flat drum with a ring of contacts. */
export function mineClip(pen: Pen, l: number): Vec3[] {
  const r = 0.2 * l,
    axis = 0.34 * l,
    nose = 0.48 * l;
  extrude(
    pen,
    'y',
    [
      [-0.34 * l, -0.02 * l],
      [0.28 * l, -0.02 * l],
      [0.16 * l, 0.14 * l],
      [-0.24 * l, 0.14 * l],
    ],
    [-0.09 * l, 0.09 * l],
    dark,
    { cut: 0.02 * l },
  );
  tube(
    pen,
    [
      [-0.48 * l, 0.5 * r],
      [-0.4 * l, 0.92 * r],
      [-0.05 * l, r],
      [0.05 * l, r],
      [0.4 * l, 0.92 * r],
      [nose, 0.4 * r],
    ],
    [joint, dark, warning, dark, joint],
    { z: axis, cap: bore, n: pen.near ? pen.steps : 6 },
  );
  if (!pen.near) return [[nose, 0, axis]];
  for (const x of [-0.24 * l, 0.24 * l]) {
    hoop(pen, 'x', [x, 0, axis], 1.02 * r, 0.12 * r, 0.05 * l, steel);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.4;
      ball(pen, x * 1.35, 0.92 * r * Math.cos(a), axis + 0.92 * r * Math.sin(a), 0.1 * r, brass, 0, 6);
    }
  }
  for (const side of [-1, 1])
    rod(pen, [0, side * 0.08 * l, 0.06 * l], [0, side * 0.9 * r, axis - 0.35 * r], 0.022 * l, plate, { n: 5 });
  pen.b.box(-0.3 * l, 0, axis + 0.94 * r, 0.04 * l, 0.05 * l, 0.02 * l, lamp, 1.1);
  return [[nose, 0, axis]];
}

/** Four round probes in a tray, and a lid that stands half open. */
export function probeRack(pen: Pen, l: number) {
  const w = 0.22 * l,
    top = 0.09 * l,
    r = 0.075 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.06 * l, 0.05 * l], shell, { cap: joint });
  for (const [i, x] of spread(4, -0.36 * l, 0.36 * l).entries()) {
    if (!pen.near) {
      block(pen, [x - r, x + r], [-r, r], [0.04 * l, top], dark, { cut: 0 });
      continue;
    }
    hoop(pen, 'z', [x, 0, 0.055 * l], 1.12 * r, 0.02 * l, 0.02 * l, plate);
    ball(pen, x, 0, 0.055 * l, r, dark, 0, 12);
    ball(pen, x + 0.5 * r, 0, 0.055 * l + 0.62 * r, 0.3 * r, eye, 1.1, 6);
    // Three folded legs that hold a camera each.
    for (const a of [0.4, 1.1, 1.75])
      rod(
        pen,
        [x + 0.6 * r * Math.cos(a * Math.PI), 0.6 * r * Math.sin(a * Math.PI), 0.055 * l + 0.8 * r],
        [x + 1.05 * r * Math.cos(a * Math.PI), 1.05 * r * Math.sin(a * Math.PI), 0.05 * l],
        0.008 * l,
        steel,
        { n: 4 },
      );
    pen.b.box(x, -0.9 * w, 0.052 * l, 0.1 * l, 0.02 * l, 0.012 * l, i % 2 ? lamp : warning, 0.8);
  }
  if (!pen.near) return;
  extrude(
    pen,
    'x',
    [
      [0.94 * w, 0.03 * l],
      [1.06 * w, 0.03 * l],
      [1.3 * w, 0.135 * l],
      [1.18 * w, 0.14 * l],
    ],
    [-0.47 * l, 0.47 * l],
    plate,
  );
}

/** Eight short missiles in a box on a foot, four over four. The front is open. */
export function dartPod(pen: Pen, l: number): Vec3[] {
  const w = 0.24 * l,
    foot = 0.09 * l,
    top = 0.34 * l,
    mouth = 0.4 * l,
    r = 0.044 * l;
  extrude(
    pen,
    'y',
    [
      [-0.22 * l, -0.02 * l],
      [0.2 * l, -0.02 * l],
      [0.1 * l, foot + 0.01 * l],
      [-0.12 * l, foot + 0.01 * l],
    ],
    [-0.12 * l, 0.12 * l],
    dark,
    { cut: 0.014 * l },
  );
  extrude(
    pen,
    'y',
    [
      [-0.46 * l, foot],
      [mouth - 0.05 * l, foot],
      [mouth - 0.01 * l, top],
      [-0.36 * l, top],
      [-0.46 * l, top - 0.08 * l],
    ],
    [-w, w],
    shell,
    { cut: 0.018 * l },
  );
  const out: Vec3[] = [];
  for (const z of [foot + 0.065 * l, foot + 0.18 * l])
    for (const y of spread(4, -0.165 * l, 0.165 * l)) {
      tube(pen, [[mouth - 0.09 * l, r], [mouth, r]], dark, { y, z, hole: pen.near ? 0.8 * r : 0, deep: 0.05 * l, cap: bore, ends: 'last', n: pen.near ? 10 : 4 }); // prettier-ignore
      if (pen.near)
        tube(pen, [[mouth - 0.045 * l, 0.6 * r], [mouth - 0.008 * l, 0.12 * r]], [warning], { y, z, ends: 'last', n: 8 }); // prettier-ignore
      out.push([mouth, y, z]);
    }
  if (!pen.near) return out;
  for (const x of [-0.24 * l, 0.02 * l, 0.2 * l])
    block(pen, [x, x + 0.03 * l], [-w - 0.012 * l, w + 0.012 * l], [foot + 0.02 * l, top + 0.01 * l], plate, { cut: 0.008 * l }); // prettier-ignore
  pen.b.box(-0.1 * l, 0, top + 0.012 * l, 0.12 * l, 0.1 * l, 0.02 * l, lamp, 0.9);
  return out;
}
