import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { cannonReach, platformRails } from './fleet-arsenal';
import { HullBuilder } from './aurora/mesh';
export { armCount } from './fleet-arsenal';

const sides = [-1, 1];
const steel = 0x4c617a,
  dark = 0x192a40,
  gap = 0x07121e;
const rust = 0x90352e,
  iron = 0x524a52,
  ash = 0x8e8380,
  red = 0xff4a21,
  fire = 0xffad48;

// A chamfered section normal to the bow axis. Width and depth are half spans.
function rib(x: number, y: number, z: number, w: number, h: number): Vec3[] {
  return [
    [x, y - w * 0.63, z + h],
    [x, y + w * 0.63, z + h],
    [x, y + w, z + h * 0.23],
    [x, y + w, z - h * 0.35],
    [x, y + w * 0.66, z - h],
    [x, y - w * 0.66, z - h],
    [x, y - w, z - h * 0.35],
    [x, y - w, z + h * 0.23],
  ];
}
function turret(b: HullBuilder, x: number, y: number, z: number, size: number) {
  b.lathe(
    x,
    y,
    z,
    [
      [size, -size * 0.42],
      [size, 0.18 * size],
      [0.83 * size, 0.31 * size],
      [0, 0.31 * size],
    ],
    dark,
    0,
    'z',
    12,
  );
  b.lathe(
    x,
    y,
    z,
    [
      [size * 1.01, 0],
      [size * 1.01, size * 0.08],
    ],
    red,
    1.35,
    'z',
    12,
  );
  b.loft(
    [
      rib(x - 0.8 * size, y, z + 0.59 * size, size * 0.53, 0.27 * size),
      rib(x - 0.29 * size, y, z + 0.63 * size, size * 0.82, 0.48 * size),
      rib(x + 0.62 * size, y, z + 0.59 * size, size * 0.66, 0.32 * size),
    ],
    ash,
    iron,
  );
  b.box(x - 0.28 * size, y, z + size * 1.08, size * 0.38, size * 0.93, 0.1 * size, rust);
  b.box(x - 0.28 * size, y, z + size * 1.14, size * 0.21, size * 0.69, 0.03 * size, dark);
  for (const side of sides) {
    b.box(x - 0.25 * size, y + side * 0.74 * size, z + 0.59 * size, size * 0.6, size * 0.19, size * 0.53, steel);
    b.box(x - 0.25 * size, y + side * 0.85 * size, z + 0.59 * size, size * 0.44, size * 0.1, size * 0.08, red, 1.66);
  }
  for (const sign of sides) {
    const lane = y + 0.33 * size * sign;
    b.box(x + 1.35 * size, lane, z + 0.6 * size, 2.4 * size, size * 0.24, size * 0.31, dark);
    b.box(x + 1.13 * size, lane, z + 0.76 * size, 1.41 * size, size * 0.25, 0.055 * size, ash);
    b.box(x + 2.35 * size, lane, z + 0.6 * size, 0.46 * size, size * 0.32, size * 0.36, steel);
    b.box(x + (cannonReach - 0.03) * size, lane, z + 0.6 * size, 0.06 * size, size * 0.14, size * 0.19, red, 2);
  }
}
function ports(b: HullBuilder, start: number, y: number, z: number, count: number, step: number, tint: number) {
  for (let i = 0; i < count; i++) {
    if (i % 7 === 5) continue;
    b.box(start + i * step, y, z, step * 0.59, 0.52, 0.78, i % 6 === 0 ? fire : tint, 1.8);
  }
}

// A single radial sector is shared by the eight Jung gun arms. A dark
// central channel exposes the long gun rails and the hangars below them.

export function platformArm() {
  const b = new HullBuilder();
  b.loft(
    [
      rib(27, 0, 0, 12, 10),
      rib(72, 0, 0, 16, 12),
      rib(123, 0, 0, 31, 14),
      rib(158, 0, 0, 27, 11),
      rib(184, 0, 0, 13, 9),
    ],
    iron,
    dark,
  );
  for (const side of sides) {
    const lane = (x: number, y: number, z: number, r: number, h: number) => rib(x, y * side, z, r, h);
    b.loft(
      [
        lane(39, 9, 0, 6, 9),
        lane(86, 19, 0, 10, 14),
        lane(123, 31, 0, 13, 15),
        lane(162, 27, 0, 10, 14),
        lane(191, 14, 0, 5, 8),
      ],
      dark,
    );
    b.loft([lane(67, 14, 0, 8, 2), lane(99, 28, 0, 11, 3)], red, rust);
    b.loft([lane(172, 23, 0, 8, 2), lane(194, 14, 0, 2, 2)], red, rust);
    for (const cap of sides) {
      const layer = (x: number, y: number, z: number, w: number, h: number) => lane(x, y, z * cap, w, h);
      b.loft(
        [
          layer(42, 10, 10, 5, 3),
          layer(83, 18, 11, 11, 6),
          layer(122, 30, 13, 13, 8),
          layer(167, 25, 11, 9, 5),
          layer(191, 14, 8, 6, 4),
        ],
        ash,
        iron,
      );
      b.loft(
        [layer(58, 12, 12, 5, 3), layer(96, 18, 17, 7, 5), layer(132, 24, 17, 7, 6), layer(159, 22, 14, 5, 4)],
        rust,
      );
      b.box(79, side * 6, cap * 14, 71, 5, 3.8, steel);
      b.box(81, side * 6, cap * 16, 60, 1.3, 1, red, 2);
      b.box(136, side * 6, cap * 15, 68, 6, 3, gap);
      for (const rail of sides) b.box(138, side * 6 + rail * 2.7, cap * 17, 68, 0.8, 0.82, fire, 1.63);
      for (let j = 0; j < 7; j++) {
        const x = 113 + j * 7.7;
        b.box(x, side * 14, cap * 16, 5.1, 7, 4.7, j % 2 ? ash : iron);
        b.box(x, side * 14, cap * 18.6, 4.5, 0.9, 0.65, j === 5 ? fire : red, 1.5);
      }
    }
    // Keep the side doors inside this arm's 45-degree sector.
    for (const [j, edge] of [43.6, 42.4, 40.5, 35.8].entries()) {
      const x = 127 + j * 14,
        y = side * edge;
      b.box(x, y - side * 3, 0, 13.8, 8, 13.4, iron);
      b.box(x, y + side * 1.5, 0, 12.6, 1.6, 9.3, dark);
      b.box(x, y + side * 2.4, 0, 10, 1.22, 7, gap);
      for (const rail of sides) {
        b.box(x + rail * 5.82, y + side * 3, 0, 1.28, 3.52, 10, ash);
        b.box(x + rail * 4.96, y + side * 3.33, 0, 0.33, 0.32, 5.32, red, 2);
        b.box(x, y + side * 2.88, rail * 4.13, 11.31, 4.21, 0.93, steel);
        b.box(x, y + side * 5, rail * 4.13, 9, 0.32, 0.49, fire, 2);
        ports(b, x - 4, y + side * 1.24, rail * 5.6, 6, 1.43, fire);
      }
      for (let k = -2; k <= 2; k++) b.box(x + 1.7 * k, y + side * 3.14, -2.36, 1.14, 0.36, 1.11, k % 2 ? steel : rust);
      b.box(x, y + side * 3.22, 2.7, 7, 0.21, 0.23, fire, 1.83);
    }
    for (let j = 0; j < 6; j++) {
      const x = 109 + j * 8;
      b.box(x, side * 32, 17.05, 6.94, 5.4, 7, iron);
      for (let k = 0; k < 3; k++) b.box(x - 2 + k * 2, side * 32, 20.7, 1.25, 4, 0.83, j === 3 ? rust : dark);
    }
    b.box(166, side * 20, 13, 12, 6, 6.14, iron);
    for (let k = 0; k < 3; k++) b.box(162 + k * 3, side * 20, 16.3, 1.9, 4.3, 0.51, red, 0.94);
    turret(b, 95, side * 19, 22, 6.1);
    turret(b, 141, side * 25, 22, 7.1);
    b.box(171, side * 11, 0, 46, 8, 13, dark);
    for (const z of sides) b.box(183, side * 11, z * 6.86, 32, 1, 1.6, red, 2);
    b.box(195, side * 11, 0, 10, 11, 16, ash);
    b.box(200, side * 11, 0, 1, 9, 14, gap);
    for (let i = 0; i < 5; i++) {
      const x = 171 + i * 5.2;
      b.box(x, side * 11, 7.14, 2.34, 7.6, 1.1, steel);
      b.box(x, side * 11, 7.78, 0.78, 5.67, 0.54, i % 2 ? red : fire, 1.5);
    }
  }
  for (const [x, y, z] of platformRails) {
    b.box(x - 0.2, y, z, 0.4, 3, 11, red, 2);
    for (const s of sides) b.box(x - 0.2, y + 2.68 * s, z, 0.34, 1.21, 12.41, rust);
    b.box(x - 0.12, y, z, 0.24, 1.67, 7.34, fire, 2.2);
  }
  for (let i = 0; i < 8; i++) {
    const x = 54 + i * 6;
    b.box(x, 0, 15, 4, 5, 2.8, i % 2 ? steel : dark);
    b.box(x, 0, 16.9, 1, 3, 0.6, fire, 1.8);
  }
  return b.geometry();
}

export function platformCore() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [0, -46],
      [13, -46],
      [24, -30],
      [35, -26],
      [42, -14],
      [44, 12],
      [39, 22],
      [29, 27],
      [21, 39],
      [0, 39],
    ],
    iron,
    0,
    'z',
    48,
  );
  for (const side of sides) {
    const band = (r: number, z: number, h: number, color: number, glow = 0) => {
      b.lathe(
        0,
        0,
        side * z,
        [
          [r - 5, -h],
          [r, -h * 0.67],
          [r, h * 0.67],
          [r - 5, h],
        ],
        color,
        glow,
        'z',
        64,
      );
    };
    band(43, 17, 4, ash);
    band(44, 17, 1.24, red, 1.6);
    band(34, 28, 4.4, dark);
    band(32, 32, 1.1, fire, 1.8);
    band(27, 37, 5, ash);
    band(26, 41, 0.86, red, 1.46);
    band(23, 43, 3.12, rust);
    b.lathe(
      0,
      0,
      side * 46,
      [
        [22, 0],
        [20, side * 3],
        [8, side * 3],
        [4, side * 2],
        [0, side * 2],
      ],
      dark,
      0,
      'z',
      48,
    );
    band(14, 49, 1.2, red, 2);
    b.lathe(
      0,
      0,
      side * 48,
      [
        [10, 0],
        [7, side * 4],
        [4, side * 5],
        [0, side * 5],
      ],
      fire,
      2,
      'z',
      36,
    );
    // Inner transfer belt bridges the valleys between adjacent arms.
    if (side > 0) band(70, 0, 5, dark);
    band(72, 2, 0.68, fire, 1.32);
    band(66, 6, 1.85, ash);
  }
  for (let j = 0; j < 32; j++) {
    const a = (TAU * j) / 32,
      c = Math.cos(a),
      s = Math.sin(a);
    b.box(37 * c, 37 * s, 23, 4, 4, 6, steel);
    b.box(25 * c, 25 * s, 38, 2.51, 2.51, 3.9, dark);
    if (j % 2 === 0) b.box(25 * c, 25 * s, 40, 1.4, 1.4, 1, fire, 2);
    if (j % 4 === 0) {
      b.box(18 * c, 18 * s, 49, 3.2, 3.2, 7, steel);
      b.box(18 * c, 18 * s, 55, 0.74, 0.74, 12, ash);
      b.box(18 * c, 18 * s, 61, 1.32, 1.32, 1.37, red, 2.4);
    }
    b.box(37 * c, 37 * s, 26.24, 2, 2, 1, j % 2 ? red : fire, 2.1);
    if (j % 4 === 2) {
      b.lathe(
        50 * c,
        50 * s,
        0,
        [
          [0, -20],
          [6, -17],
          [8, -13],
          [8, 13],
          [6, 17],
          [0, 20],
        ],
        steel,
        0,
        'z',
        10,
      );
      b.lathe(
        50 * c,
        50 * s,
        0,
        [
          [8.2, 10],
          [8.2, 14],
        ],
        red,
        1.62,
        'z',
        10,
      );
      b.box(44 * c, 44 * s, 0, 13, 13, 16, dark);
    }
  }
  return b.geometry();
}
