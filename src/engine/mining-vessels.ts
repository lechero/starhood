import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { HullBuilder, silver, gold, ice, bronze, steel, slate, red, black, navy, pearl } from './aurora/mesh';
const sides = [-1, 1];
const hazard = 0xff8627;
const glass = 0x106482;
const teal = 0x28c4c6;
// A rounded section across the hull: full beam at the waist, squared
// enough at the shoulders to read as plated structure.
function rib(x: number, y: number, z: number, r: number, h: number, n = 16): Vec3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (TAU * i) / n,
      c = Math.cos(a),
      s = Math.sin(a);
    return [x, y + r * Math.sign(c) * Math.abs(c) ** 0.62, z + h * Math.sign(s) * Math.abs(s) ** 0.62];
  });
}
// The same outline laid flat, for parts that stack along Z.
function hoop(z: number, l: number, w: number, n = 16): Vec3[] {
  return rib(0, 0, 0, l, w, n).map(([, y, x]) => [y, x, z]);
}
function cab(b: HullBuilder, x: number, z: number, size: number) {
  const rc = (dx: number, dz: number, r: number, h: number) => rib(x + dx * size, 0, z + dz * size, r * size, h * size);
  b.skin(
    [
      rc(-3, 0, 2.05, 1.6),
      rc(-2.5, 0, 2.4, 1.9),
      rc(0.7, 0, 2.7, 1.94),
      rc(2.3, -0.3, 2.45, 1.7),
      rc(3, -0.48, 2.14, 1.47),
    ],
    pearl,
    steel,
  );
  b.skin(
    [rc(-1.6, 0.68, 2.7, 0.74), rc(1, 0.63, 2.78, 0.74), rc(2.4, 0.34, 2.55, 0.7), rc(3.13, 0.14, 2.24, 0.64)],
    navy,
    glass,
  );
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      b.box(
        x + (i * 0.85 - 1.11) * size,
        s * 2.75 * size,
        z + 0.77 * size,
        0.68 * size,
        0.12 * size,
        0.65 * size,
        glass,
        1.4,
      );
    b.box(x + 3.16 * size, s * 0.94 * size, z + 0.12 * size, 0.08 * size, 1.7 * size, 0.56 * size, ice, 0.87);
    b.box(x - 2 * size, s * 1.72 * size, z + 2.94 * size, 0.14 * size, 0.14 * size, 2.42 * size, slate);
    b.box(
      x - 2 * size,
      s * 1.72 * size,
      z + 4.16 * size,
      0.22 * size,
      0.22 * size,
      0.37 * size,
      s > 0 ? red : ice,
      1.9,
    );
  }
  b.box(x, 0, z + 1.93 * size, size, 3 * size, 0.3 * size, slate);
}
const ball = (r: number, n = 8) =>
  Array.from({ length: n + 1 }, (_, i) => [r * Math.sin((Math.PI * i) / n), -r * Math.cos((Math.PI * i) / n)]);
// Local +X is the nose. A common annular drive and cab tie the three
// very different profiles to the same industrial fleet.
function drive(b: HullBuilder, x: number, y: number, z: number, r: number) {
  const tube = (p: number[][], color: number, glow = 0) =>
    b.lathe(
      x,
      y,
      z,
      p.map(([w, d]) => [r * w, r * d]),
      color,
      glow,
      'x',
      20,
    );
  tube(
    [
      [0.69, -0.82],
      [0.9, -0.42],
      [1, 0],
      [1, 0.9],
      [0.96, 1.4],
      [0.82, 2],
      [0.59, 2.4],
    ],
    steel,
  );
  tube(
    [
      [0.74, -1.2],
      [0.86, -1],
      [0.85, -0.56],
      [0.6, -0.46],
    ],
    navy,
  );
  tube(
    [
      [0, -0.86],
      [0.42, -1.06],
      [0.71, -1.19],
    ],
    ice,
    1.7,
  );
  tube(
    [
      [0.9, -0.47],
      [0.94, -0.32],
    ],
    teal,
    1.4,
  );
  tube(
    [
      [1.03, 0.22],
      [1.02, 0.57],
    ],
    bronze,
  );
}
export function kestrelGeometry() {
  const b = new HullBuilder();
  b.skin(
    [
      rib(-13, 0, 0, 3.3, 3.2),
      rib(-12.2, 0, 0, 4, 3.8),
      rib(-6, 0, 0, 6, 4.35),
      rib(-1, 0, 0, 5.9, 4.1),
      rib(4, 0, 0, 5.25, 3.54),
      rib(8, 0, -0.45, 3.9, 2.7),
      rib(10, 0, -0.65, 3, 2.15),
      rib(10.9, 0, -0.7, 1.7, 1.2),
    ],
    steel,
    slate,
  );
  cab(b, 3.8, 4, 1.39);
  for (const s of sides) {
    const y = 8.7 * s;
    b.skin(
      [
        rib(-10.6, 6 * s, 0, 2.8, 3),
        rib(-10, 6 * s, 0, 3.28, 3.5),
        rib(-3, y, 0.6, 3.1, 3.3),
        rib(4, y, 0.2, 2.6, 2.8),
        rib(8, y, 0, 2.22, 2.48),
        rib(8.7, y, 0, 1.6, 1.8),
      ],
      hazard,
      navy,
    );
    drive(b, -11, 6 * s, 0, 2.77);
    b.box(-2, y, 4.04, 9, 1.71, 0.31, slate);
    for (let j = 0; j < 5; j++)
      b.box(-5 + j * 1.56, y, 4.3, 0.59, 1.97, 0.25, j === 0 ? ice : steel, j === 0 ? 1.38 : 0);
    b.skin([rib(4.15, s * 5.2, -1, 3.5, 1.65), rib(7.85, s * 5.2, -1, 3.5, 1.65)], slate);
    b.skin([rib(1, y, 0.06, 1.12, 1.15, 12), rib(17, y, 0.06, 1.12, 1.15, 12)], pearl);
    for (const k of sides) b.box(10, y + k * 1.56, 0, 13, 0.67, 1.64, navy);
    b.lathe(
      15,
      y,
      0,
      [
        [2, -3],
        [2.5, -2],
        [2.5, 2],
        [1.67, 3],
        [0.99, 3],
        [0, 2],
      ],
      bronze,
      0,
      'x',
      20,
    );
    for (let j = 0; j < 3; j++)
      b.lathe(
        14 + j * 1.2,
        y,
        0,
        [
          [2.56, 0],
          [2.56, 0.5],
        ],
        navy,
        0,
        'x',
        20,
      );
    b.lathe(
      18,
      y,
      0,
      [
        [1.65, 0.05],
        [0, 0.05],
      ],
      gold,
      2,
      'x',
      20,
    );
    b.box(-5, s * 6, -3.3, 9, 0.9, 0.72, black);
    b.box(7, s * 3.5, 2.1, 2.3, 0.57, 0.46, ice, 1.4);
  }
  b.box(-4, 0, 4.4, 6, 5, 0.9, navy);
  for (let i = 0; i < 4; i++) b.box(-6 + i * 1.36, 0, 5, 0.7, 4, 0.5, silver);
  return b.geometry();
}
export function mammothGeometry() {
  const b = new HullBuilder();
  // A rounded keel, a dorsal conduit and a faired engine block replace
  // the old slab sides. Decks, cradles and couplers stay square.
  b.skin([rib(-24, 0, -2.5, 3.3, 3), rib(-23, 0, -2.5, 4, 3.65), rib(23, 0, -2.5, 4, 3.65), rib(24, 0, -2.5, 3.3, 3)], slate);
  b.skin(
    [rib(-19.5, 0, 1.7, 1.7, 1.2), rib(-18.6, 0, 1.7, 2.15, 1.6), rib(18.6, 0, 1.7, 2.15, 1.6), rib(19.5, 0, 1.7, 1.7, 1.2)],
    steel,
  );
  b.skin(
    [
      rib(16.5, 0, 1, 5.9, 5.4),
      rib(17.4, 0, 1, 6.52, 6),
      rib(21, 0, 1, 7.3, 6.3),
      rib(25, 0, 0.35, 6.5, 5.5),
      rib(27.2, 0, -0.1, 5.5, 4.55),
      rib(28, 0, -0.22, 4.3, 3.5),
    ],
    pearl,
    slate,
  );
  cab(b, 21.5, 7, 1.51);
  b.skin(
    [
      rib(-25.95, 0, 0, 9.5, 4.7),
      rib(-25, 0, 0, 10.5, 5.5),
      rib(-18.4, 0, 0, 10.5, 5.5),
      rib(-17.45, 0, 0, 9.5, 4.7),
    ],
    slate,
    navy,
  );
  for (const s of sides) {
    // Propellant lines and a pair of spherical pressurant bottles.
    b.skin([rib(-17, s * 2.9, 2.6, 0.5, 0.5, 8), rib(15.5, s * 2.9, 2.6, 0.5, 0.5, 8)], bronze);
    b.lathe(-14.5, s * 4.6, 4.2, ball(2.1), pearl, 0, 'x', 14);
  }
  for (const s of sides) {
    b.box(0, s * 7, -5.7, 48, 9, 2, navy);
    b.box(-1, s * 11.47, -5.5, 48, 1.2, 1.33, teal);
    for (const z of [-2.64, 2.64]) drive(b, -26, s * 6.66, z, 2.6);
    for (let i = 0; i < 4; i++) {
      b.box(i * 11 - 17, s * 6.4, -5, 1.1, 10.7, 3.2, pearl);
      b.box(i * 11 - 17, s * 11.8, -4.88, 0.8, 0.42, 1.6, ice, 1.8);
    }
    b.box(19.2, s * 7.02, 1.3, 5.12, 1.21, 7.74, teal);
    b.box(23.5, s * 4.2, -3.85, 3.3, 1.3, 0.76, gold, 1.12);
    b.box(-21, s * 10.8, 1, 6, 1.5, 13, pearl);
    for (let j = 0; j < 4; j++) b.box(-21, s * 11.63, j * 1.46, 4, 0.21, 0.9, navy);
  }
  for (let i = 0; i < 7; i++) b.box(-14 + i * 4.5, 0, 3.3, 2.26, 3, 0.36, i % 2 ? teal : pearl);
  return b.geometry();
}
export function binGeometry(trim: number) {
  const b = new HullBuilder();
  b.skin([hoop(-4.9, 4.15, 3.3), hoop(-4.4, 4.6, 3.75), hoop(4.4, 4.6, 3.75), hoop(4.9, 4.15, 3.3)], slate, navy);
  for (const s of sides) {
    b.box(0, s * 3.88, 0, 8.2, 0.52, 8.2, trim);
    for (let j = -2; j <= 2; j++) b.box(j * 1.71, s * 4.2, 0, 0.53, 0.42, 8.38, bronze);
    b.box(0, s * 4.38, 0, 6.8, 0.26, 1.2, navy);
    b.box(0, s * 4.54, 0, 3.34, 0.1, 0.52, ice, 1.35);
    b.box(s * 4.75, 0, 0, 0.6, 8.6, 10.4, steel);
    b.box(s * 3, 0, 5, 0.7, 8, 0.41, silver);
  }
  b.box(0, 0, 5.11, 4.8, 5.42, 0.51, navy);
  b.box(0, 0, 5.48, 3.7, 1.22, 0.31, gold);
  return b.geometry();
}
export function miteGeometry() {
  const b = new HullBuilder();
  b.skin(
    [
      rib(-5.5, 0, 0, 5.5, 2.8),
      rib(-4.6, 0, 0, 6.5, 3.35),
      rib(2.6, 0, 0, 6.5, 3.35),
      rib(4.8, 0, 0, 5.7, 3),
      rib(5.5, 0, 0, 4.6, 2.4),
    ],
    bronze,
    slate,
  );
  cab(b, 1, 3.4, 1);
  for (const s of sides) {
    b.skin(
      [
        rib(-9.6, 6.28 * s, 0.3, 2.1, 2.6),
        rib(-9, 6.28 * s, 0.3, 2.55, 3.1),
        rib(-2, 6 * s, 0.3, 3.12, 3.77),
        rib(3, 5.4 * s, 0.3, 2.3, 3.1),
        rib(6, 5 * s, 0.3, 1.43, 2.4),
        rib(6.6, 5 * s, 0.3, 0.9, 1.5),
      ],
      gold,
      steel,
    );
    drive(b, -10, s * 6.3, 0, 2.2);
    b.skin([rib(0, 4.8 * s, -1, 0.92, 0.85, 10), rib(12, 4.8 * s, -1, 0.92, 0.85, 10)], slate);
    b.skin(
      [
        rib(9.67, 4 * s, -1, 1.15, 1.8),
        rib(10.2, 4 * s, -1, 1.44, 2.18),
        rib(11.8, 4 * s, -1, 1.44, 2.18),
        rib(12.33, 4 * s, -1, 1.15, 1.8),
      ],
      pearl,
      navy,
    );
    for (let j = 0; j < 3; j++) b.box(-6 + j * 1.8, s * 6.3, 4.08, 0.88, 2.3, 0.52, black);
    b.box(0, s * 8.7, 0.3, 2.2, 0.3, 0.34, ice, 1.5);
  }
  b.skin([rib(-6.5, 0, 0.7, 2.6, 2.5), rib(-6, 0, 0.7, 3, 2.85), rib(-4, 0, 0.7, 3, 2.85), rib(-3.5, 0, 0.7, 2.6, 2.5)], slate);
  return b.geometry();
}
export function tankGeometry() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [0, -11],
      [3.3, -10.7],
      [5, -8.7],
      [5.3, -7],
      [5.3, 7],
      [5, 8.7],
      [3.3, 10.7],
      [0, 11],
    ],
    pearl,
    0,
    'x',
    28,
  );
  for (const side of sides) {
    b.lathe(
      0,
      0,
      0,
      [
        [5.57, side * 3.5],
        [5.57, side * 6.7],
      ],
      hazard,
      0,
      'x',
      28,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [5.65, side * 4.8],
        [5.65, side * 5.4],
      ],
      slate,
      0,
      'x',
      28,
    );
  }
  return b.geometry();
}
