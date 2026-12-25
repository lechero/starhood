import type { Vec3 } from '../../../../lib/astro/kepler';
import {
  block,
  brass,
  dark,
  drum,
  extrude,
  hoop,
  joint,
  pipe,
  plate,
  rod,
  shell,
  spread,
  steel,
  type Pen,
} from '../../shapes';

// What goes over a hull: the skin that hides it, tiles that burst, shell that
// grows, and the shimmer in a hangar door. A skin covers a whole ship, so the
// model is one piece of it on its frame.
const voidBlack = 0x07080b,
  slate = 0x14171d,
  violet = 0x7a5cff,
  bronze = 0x5a4630,
  bark = 0x2d261d,
  leaf = 0x7dff9a,
  field = 0x7fc4ff;

/** Six-sided plates, near black, with a slow violet light in the gaps. */
export function stealthSkin(pen: Pen, l: number) {
  const thick = 0.008 * l,
    columns = pen.near ? 7 : 3,
    r = l / (1.5 * columns + 0.5),
    h = r * Math.sqrt(3),
    rows = pen.near ? 3 : 1;
  const wide = (rows * h) / 2 + h / 4;
  block(pen, [-0.48 * l, 0.48 * l], [-0.9 * wide, 0.9 * wide], [-1.5 * thick, 0.55 * thick], violet, {
    cut: 0.03 * l,
    glow: 0.35,
  });
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const x = -0.5 * l + r + i * 1.5 * r,
        y = (j - (rows - 1) / 2) * h + (i % 2 ? 0.25 : -0.25) * h,
        k = 0.965 * r;
      const hex = Array.from({ length: 6 }, (_, n) => [
        x + k * Math.cos((n * Math.PI) / 3),
        y + k * Math.sin((n * Math.PI) / 3),
      ]);
      const tall = (1.1 + 0.35 * ((i * 2 + j) % 3)) * thick;
      extrude(pen, 'z', hex, [0.2 * thick, tall], (i + 2 * j) % 4 ? voidBlack : slate, {
        cut: 0.3 * thick,
        foot: true,
      });
      if (!pen.near) continue;
      // The field starts from a small node in the middle of every plate.
      drum(
        pen,
        [
          [tall - 0.05 * thick, 0.12 * r],
          [tall + 0.25 * thick, 0.09 * r],
        ],
        slate,
        { x, y, n: 6, cap: violet, shine: 0.5, ends: 'last' },
      );
    }
  if (!pen.near) return;
  for (const side of [-1, 1])
    rod(pen, [-0.44 * l, side * 0.92 * wide, 0], [0.44 * l, side * 0.92 * wide, 0], 0.7 * thick, dark, { n: 6 });
}

/** Rows of bricks. A dark hole is a tile that has done its work. */
export function reactiveTiles(pen: Pen, l: number) {
  const columns = pen.near ? 9 : 4,
    rows = pen.near ? 5 : 2,
    wide = 0.24 * l,
    thick = 0.022 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-wide, wide], [-0.6 * thick, 0.35 * thick], dark, { cap: joint, cut: 0.02 * l });
  const [dx, dy] = [(0.96 * l) / columns, (1.92 * wide) / rows];
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const x = -0.48 * l + (i + 0.5) * dx,
        y = -0.96 * wide + (j + 0.5) * dy;
      const spent = pen.near && (i * 5 + j * 7) % 11 === 3;
      if (spent) {
        // Burnt to the plate, with the stubs of its bolts.
        pen.b.box(x, y, 0.38 * thick, 0.7 * dx, 0.6 * dy, 0.05 * thick, 0x120f0d);
        continue;
      }
      block(
        pen,
        [x - 0.44 * dx, x + 0.44 * dx],
        [y - 0.42 * dy, y + 0.42 * dy],
        [0.3 * thick, 1.35 * thick],
        (i + j) % 5 ? shell : plate,
        { cut: 0.16 * thick },
      );
      if (pen.near) pen.b.box(x, y, 1.37 * thick, 0.5 * dx, 0.12 * dy, 0.06 * thick, brass);
    }
}

/** One scale of shell: a low dome, wider than long, sharp nowhere. */
function scale(pen: Pen, x: number, y: number, z: number, long: number, wide: number, high: number, paint: number) {
  const n = pen.near ? 14 : 5,
    levels = pen.near ? [1, 0.93, 0.76, 0.48, 0.02] : [1, 0.72, 0.02];
  const heights = pen.near ? [0, 0.34, 0.7, 0.93, 1] : [0, 0.75, 1];
  pen.b.shell(
    levels.map((k, i) =>
      Array.from({ length: n }, (_, j): Vec3 => {
        const a = ((j + 0.5) * Math.PI * 2) / n;
        // It leans aft, so that every scale lies on the next one behind it.
        const u = k * long * Math.cos(a);
        return [x + u, y + k * wide * Math.sin(a), z + high * heights[i] + 0.16 * high * (u / long)];
      }),
    ),
    paint,
  );
}
/** Bronze scales over a dark bed. Nothing about it is straight. */
export function shellArmor(pen: Pen, l: number) {
  const columns = pen.near ? 6 : 3,
    rows = pen.near ? 3 : 1,
    thick = 0.045 * l,
    wide = 0.2 * l;
  scale(pen, 0, 0, -0.5 * thick, 0.5 * l, 1.08 * wide, 0.9 * thick, bark);
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const x = -0.36 * l + (0.72 * l * i) / (columns - 1),
        inward = 1 - 0.55 * Math.abs(x / (0.5 * l)) ** 2,
        y = rows > 1 ? (j - 1) * 0.6 * wide * inward + (i % 2 ? 0.08 : -0.08) * wide : 0;
      scale(
        pen,
        x,
        y,
        0.1 * thick + 0.12 * thick * ((i + j) % 2),
        (0.64 * l) / columns,
        (rows > 1 ? 0.46 : 0.9) * wide * inward,
        thick,
        (i + j) % 3 ? bronze : 0x6b5439,
      );
    }
  if (!pen.near) return;
  // A little light leaks out along the edge, where it is still growing.
  for (const side of [-1, 1])
    pipe(
      pen,
      spread(7, 0.15 * Math.PI, 0.85 * Math.PI).map((a): Vec3 => [
        0.48 * l * Math.cos(a),
        side * 1.03 * wide * Math.sin(a),
        0.06 * thick,
      ]),
      0.1 * thick,
      leaf,
      { n: 5, glow: 0.7 },
    );
}

/** A frame round a thin blue pane, and the two boxes that keep it up. */
export function hangarField(pen: Pen, l: number) {
  const x = 0.42 * l,
    high = 0.5 * l,
    bar = 0.05 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-0.13 * l, 0.13 * l], [-0.03 * l, 0.05 * l], dark, { cap: shell });
  for (const side of [-1, 1]) {
    block(pen, [side * x - bar, side * x + bar], [-0.07 * l, 0.07 * l], [0.04 * l, high], shell, { cut: 0.2 * bar });
    if (!pen.near) continue;
    for (const z of spread(5, 0.12 * l, 0.44 * l))
      hoop(pen, 'z', [side * x, 0, z], 1.5 * bar, 0.4 * bar, 0.02 * l, dark, { n: 10 });
    pen.b.box(side * (x - 1.06 * bar), 0, 0.27 * l, 0.1 * bar, 0.05 * l, 0.38 * l, field, 1.3);
    block(pen, [side * x - 1.2 * bar, side * x + 1.2 * bar], [0.06 * l, 0.15 * l], [0.04 * l, 0.16 * l], plate, {
      cap: dark,
    });
  }
  block(pen, [-x - bar, x + bar], [-0.06 * l, 0.06 * l], [high - bar, high + 0.6 * bar], plate, { cut: 0.2 * bar });
  // The pane itself, brighter in the middle, seen from both sides.
  for (const y of [-0.004 * l, 0.004 * l])
    pen.b.quad([-x, y, 0.05 * l], [x, y, 0.05 * l], [x, y, high - bar], [-x, y, high - bar], field, 0.55);
  if (!pen.near) return;
  for (const r of [0.06, 0.11, 0.16])
    hoop(pen, 'y', [0.05 * l, 0, 0.27 * l], r * l, 0.004 * l, 0.014 * l, field, { glow: 1.2, n: 18 });
  pipe(
    pen,
    [
      [-0.3 * l, 0.12 * l, 0.07 * l],
      [0, 0.12 * l, 0.07 * l],
      [0.3 * l, 0.12 * l, 0.07 * l],
    ],
    0.014 * l,
    steel,
    { n: 6 },
  );
}
