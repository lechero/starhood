import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { avendahlBow, avendahlSize, cannonReach, platformRails } from './fleet-arsenal';
import { HullBuilder } from './aurora/mesh';
export { armCount } from './fleet-arsenal';

const sides = [-1, 1];
const pearl = 0xd5e1e9,
  silver = 0x9caec2,
  steel = 0x4c617a,
  dark = 0x192a40,
  gap = 0x07121e;
const gold = 0xe5a44c,
  teal = 0x187c96,
  blue = 0x45ddff,
  white = 0xd6fcff;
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
function turret(b: HullBuilder, x: number, y: number, z: number, size: number, jung = false) {
  const cap = jung ? ash : silver,
    trim = jung ? red : blue;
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
    trim,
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
    cap,
    iron,
  );
  b.box(x - 0.28 * size, y, z + size * 1.08, size * 0.38, size * 0.93, 0.1 * size, jung ? rust : gold);
  b.box(x - 0.28 * size, y, z + size * 1.14, size * 0.21, size * 0.69, 0.03 * size, dark);
  for (const side of sides) {
    b.box(x - 0.25 * size, y + side * 0.74 * size, z + 0.59 * size, size * 0.6, size * 0.19, size * 0.53, steel);
    b.box(x - 0.25 * size, y + side * 0.85 * size, z + 0.59 * size, size * 0.44, size * 0.1, size * 0.08, trim, 1.66);
  }
  for (const sign of sides) {
    const lane = y + 0.33 * size * sign;
    b.box(x + 1.35 * size, lane, z + 0.6 * size, 2.4 * size, size * 0.24, size * 0.31, dark);
    b.box(x + 1.13 * size, lane, z + 0.76 * size, 1.41 * size, size * 0.25, 0.055 * size, cap);
    b.box(x + 2.35 * size, lane, z + 0.6 * size, 0.46 * size, size * 0.32, size * 0.36, steel);
    if (!jung) {
      for (let j = 0; j < 4; j++) {
        b.box(x + (0.91 + j * 0.34) * size, lane, z + 0.81 * size, 0.146 * size, 0.308 * size, 0.066 * size, teal);
        b.box(x + (0.91 + j * 0.34) * size, lane, z + 0.85 * size, 0.077 * size, 0.191 * size, 0.02 * size, blue, 1.54);
      }
      b.box(x + 2.42 * size, lane, z + 0.806 * size, 0.11 * size, 0.32 * size, 0.07 * size, gold);
    }
    b.box(x + (cannonReach - 0.03) * size, lane, z + 0.6 * size, 0.06 * size, size * 0.14, size * 0.19, trim, 2);
  }
}
// Small craft on the launch racks provide a size cue in the bay close-up.
function interceptor(b: HullBuilder, x: number, y: number, z: number) {
  b.loft([rib(x - 3.1, y, z, 1.52, 0.62), rib(x + 0.6, y, z, 1.04, 0.78), rib(x + 4, y, z, 0.12, 0.17)], pearl, steel);
  b.loft(
    [rib(x - 1, y, z + 0.51, 0.69, 0.36), rib(x + 0.4, y, z + 0.75, 0.54, 0.35), rib(x + 2, y, z + 0.38, 0.38, 0.28)],
    teal,
    dark,
  );
  for (const side of sides) {
    b.loft(
      [
        rib(x - 3.42, y + side * 2.35, z, 0.88, 0.14),
        rib(x - 2, y + side * 1.84, z, 1.73, 0.19),
        rib(x + 2, y + side * 0.73, z, 0.26, 0.13),
      ],
      silver,
    );
    b.box(x - 2.31, y + side * 1.36, z, 2.4, 0.69, 0.62, dark);
    b.box(x - 3.61, y + side * 1.36, z, 0.14, 0.53, 0.42, blue, 2.28);
  }
}
function ports(b: HullBuilder, start: number, y: number, z: number, count: number, step: number, tint: number) {
  for (let i = 0; i < count; i++) {
    if (i % 7 === 5) continue;
    b.box(start + i * step, y, z, step * 0.59, 0.52, 0.78, i % 6 === 0 ? fire : tint, 1.8);
  }
}

// Takaran capital ship. Split the main shell at the dark glass belt,
// then layer swept shoulder armor around the hangars and drive pods.
export function avendahlGeometry() {
  const b = new HullBuilder();
  const hull = [
    [-181, 38, 19],
    [-155, 46, 25],
    [-112, 53, 27],
    [-52, 49, 26],
    [4, 43, 23],
    [75, 35, 18],
    [132, 26, 14],
    [185, 13, 9],
    [200, 4, 4],
  ];
  b.loft(
    hull.map(([x, w, h]) => rib(x, 0, 0, w, h * 0.88)),
    dark,
    gap,
  );
  for (let i = 1; i < hull.length; i++) {
    const [x, w, h] = hull[i - 1],
      [u, v, k] = hull[i];
    const start = rib(x, 0, h * 0.53, w + 1, h * 0.49),
      end = rib(u - 0.6, 0, k * 0.53, v + 1, k * 0.49);
    b.loft([start, end], i % 3 === 1 ? silver : pearl, steel);
    b.loft([rib(x, 0, -h * 0.55, w, h * 0.4), rib(u - 0.5, 0, -k * 0.55, v, k * 0.4)], i % 2 ? steel : silver, dark);
    for (const s of sides) {
      const edge = (a: number, r: number, z: number, f: number): Vec3 => [a, s * (r + 1) * f, z];
      const band = (a: number, r: number, t: number): Vec3[] => [
        edge(a, r, t * 1.026, 0.52),
        edge(a, r, t * 1.026, 0.62),
      ];
      b.patch([band(x, w, h), band(u - 0.75, v, k)], i === 5 ? teal : gold);
      b.quad(edge(x, w, 0, 1.006), edge(u, v, 0, 1.006), edge(u, v, -0.94, 1.006), edge(x, w, -0.94, 1.006), blue, 1.6);
      for (let j = 0; j < 13; j++) {
        if (j % 5 === 0) continue;
        const lamp = (f: number, z: number) => edge(x + (u - x) * f, w + (v - w) * f, z, 1.012);
        b.quad(
          lamp(j / 13, -2.3),
          lamp((j + 0.62) / 13, -2.3),
          lamp((j + 0.62) / 13, -3.04),
          lamp(j / 13, -3.04),
          white,
          1.65,
        );
      }
    }
  }
  // Recessed spine, crest, bridge tiers and command windows.
  b.loft(
    [
      rib(-176, 0, 20, 16, 5),
      rib(-119, 0, 27, 23, 9),
      rib(-36, 0, 26, 18, 6),
      rib(38, 0, 22, 10, 3),
      rib(156, 0, 12, 4, 3),
    ],
    dark,
  );
  for (let i = 0; i < 11; i++) {
    const x = -166 + 7 * i;
    b.box(x, 0, 28 + 0.086 * (x + 166), 5, 24, 0.98, i % 4 ? steel : gold);
    b.box(x, 0, 28.69 + 0.086 * (x + 166), 1.2, 18, 0.64, blue, 1.68);
  }
  for (let i = 0; i < 3; i++) {
    const x = -63 - i * 4,
      z = 34 + i * 5,
      w = 20 - i * 3;
    b.loft(
      [rib(x - 27, 0, z, w * 0.76, 3.8), rib(x - 5, 0, z, w, 4), rib(x + 23, 0, z, w * 0.65, 2.6)],
      i === 1 ? teal : pearl,
      dark,
    );
    b.box(x + 23.2, 0, z, 1, w * 1.1, 1.42, blue, 2.4);
    for (const s of sides) ports(b, x - 18, s * (w - 1), z, 8, 3, blue);
  }
  for (const s of sides) {
    const flank = (x: number, y: number, z: number, w: number, h: number) => rib(x, s * y, z, w, h);
    // A negative space between the inner hull and outboard armor houses a
    // full-length flight trench with alternating illuminated doors.
    b.loft(
      [flank(-168, 56, 1, 16, 11), flank(-98, 57, 1, 22, 12), flank(5, 48, 1, 17, 8), flank(100, 30, 1, 8, 5)],
      steel,
    );
    b.loft(
      [flank(-154, 66, 2, 12, 13), flank(-96, 70, 2, 13, 18), flank(-11, 61, 2, 11, 14), flank(88, 33, 1, 6, 8)],
      dark,
    );
    b.loft(
      [
        flank(-177, 86, 2, 7, 5),
        flank(-122, 82, 3, 14, 13),
        flank(-55, 74, 5, 14, 13),
        flank(30, 53, 5, 10, 8),
        flank(110, 31, 2, 4, 4),
      ],
      pearl,
      steel,
    );
    b.loft(
      [flank(-178, 86, 6, 6, 0.86), flank(-122, 82, 16, 8, 1), flank(-55, 74, 18, 7, 1), flank(25, 54, 13, 5, 1)],
      teal,
    );
    for (let j = 0; j < 6; j++) {
      const x = -139 + j * 20;
      b.box(x, s * 55, 15, 19, 11, 3.1, dark);
      b.box(x, s * 55, 16.9, 14, 8, 1, gap);
      for (const edge of sides) b.box(x + edge * 7, s * 55, 17.4, 0.84, 8, 0.35, blue, 2);
      b.box(x, s * 55, 17.48, 10, 7.53, 0.32, steel);
      b.box(x, s * 55, 17.72, 10, 5.74, 0.19, dark);
      for (const edge of sides) {
        b.box(x, s * 55 + edge * 3.47, 17.8, 11, 0.45, 0.21, gold, 0.78);
        for (let n = -2; n <= 2; n++) b.box(x + n * 2, s * 55 + edge * 4.48, 17.52, 0.72, 0.36, 0.33, white, 1.75);
      }
      if (j !== 1 && j !== 4) interceptor(b, x, s * 55, 18.42);
      else for (let n = -2; n <= 2; n++) b.box(x + n * 1.46, s * 55, 17.9, 0.45, 2.2, 0.22, pearl, 0.4);
    }
    for (let i = 0; i < 4; i++) {
      const x = -133 + i * 39,
        y = 81 - i * 4.3;
      b.loft([flank(x - 12, y, 14, 11, 2), flank(x + 12, y - 2, 16, 10, 2)], silver);
      turret(b, x, s * y, 18, 7.3);
    }
    for (let i = 0; i < 2; i++) turret(b, 35 + 40 * i, s * (17 - i * 2), i === 0 ? 23 : i === 1 ? 19 : 16, 6.3);
    for (let i = 0; i < 3; i++) {
      const y = s * (6 + i * 5);
      b.lathe(
        -78,
        y,
        47,
        [
          [1.5, -2],
          [1, 6],
          [0.48, 7],
          [0.32, 14 - i * 3],
        ],
        steel,
      );
      b.box(-78, y, 61 - i * 3, 0.86, 0.86, 1.24, fire, 1.9);
    }
    // Vent shutters and dorsal maintenance lanes beside the bridge.
    for (let j = 0; j < 9; j++) {
      const x = -147 + j * 13,
        z = 27.8 - Math.abs(x + 112) * 0.024;
      b.box(x, s * 23, z - 1.6, 10, 5, 4.6, steel);
      for (let k = 0; k < 4; k++) b.box(x - 3.2 + k * 2, s * 23, z + 0.83, 1.05, 4, 0.63, k === 0 ? gold : dark);
    }
    for (let j = 0; j < 14; j++) {
      const x = 17 + j * 8,
        z = 22.65 - (x - 17) * 0.081;
      b.box(x, s * 9, z - 1, 5.8, 3.54, 2.87, steel);
      b.box(x, s * 9, z + 0.52, 3.77, 0.63, 0.36, blue, 1.5);
    }
    b.loft(
      [
        flank(-173, 92, 3, 0.8, 1),
        flank(-122, 96, 3, 0.75, 1.8),
        flank(-56, 88, 5, 1, 1.3),
        flank(29, 63, 4, 0.6, 0.75),
      ],
      gold,
    );
    for (let i = 0; i < 5; i++) {
      const x = -158 + i * 24,
        y = 92 + Math.min(3, i * 2) - Math.max(0, i - 1) * 2.2;
      b.box(x, s * (y - 1.5), 1, 21, 6.25, 4.1, dark);
      ports(b, x - 9, s * (y + 1.68), 1.2, 9, 2.15, blue);
    }
    // Paired aft thrust chambers, armored nozzles and luminous concentric bells.
    for (const [y, r] of [
      [22, 18],
      [62, 14],
    ]) {
      b.loft(
        [flank(-187, y, 0, r, r * 0.94), flank(-150, y, 0, r * 1.17, r * 1.17), flank(-94, y, 0, r * 0.93, r * 0.9)],
        silver,
        steel,
      );
      for (let j = 0; j < 5; j++) {
        const x = -179 + j * 6;
        b.lathe(
          x,
          y * s,
          0,
          [
            [r * 1.09, -2],
            [r * 1.09, 2],
          ],
          j === 1 ? gold : steel,
          0,
          'x',
        );
      }
      b.lathe(
        -185,
        s * y,
        0,
        [
          [r, 0],
          [r * 0.89, -13],
          [r * 0.74, -13],
          [r * 0.64, -5],
          [0, -5],
        ],
        dark,
        0,
        'x',
        24,
      );
      b.lathe(
        -185,
        s * y,
        0,
        [
          [r * 0.97, 0],
          [r * 0.91, -7],
          [r * 0.75, -7],
          [r * 0.72, -5],
          [0, -5],
        ],
        blue,
        2.1,
        'x',
        24,
      );
      b.lathe(
        -185,
        s * y,
        0,
        [
          [r * 0.9, -13.5],
          [r * 0.8, -13.5],
        ],
        gold,
        0.35,
        'x',
        24,
      );
    }
    b.loft(
      [flank(-152, 24, -14, 12, 6), flank(-76, 32, -21, 14, 11), flank(64, 22, -16, 11, 7), flank(128, 12, -10, 5, 4)],
      dark,
      steel,
    );
    for (let j = 0; j < 13; j++) b.box(-119 + j * 13, s * 29, -25, 7, 8, 3, j % 3 ? steel : gold);
    b.box(-159, s * 88, 9, 13, 1.4, 1.6, s > 0 ? red : blue, 2);
  }
  b.loft([rib(-100, 0, -22, 13, 7), rib(0, 0, -24, 14, 8), rib(141, 0, -12, 6, 3)], steel);
  for (const [x, y, z] of avendahlBow) turret(b, x, y, z, avendahlSize);
  turret(b, -119, 0, 36, 5.4);
  turret(b, -15, 0, 30, 5.4);
  b.loft([rib(18, 0, 23, 6, 2.5), rib(83, 0, 19, 7, 2.8), rib(179, 0, 11, 3, 1.5)], teal);
  b.loft([rib(48, 0, 25.1, 2, 0.61), rib(147, 0, 15.46, 1, 0.6)], gold);
  return b.geometry();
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
    turret(b, 95, side * 19, 22, 6.1, true);
    turret(b, 141, side * 25, 22, 7.1, true);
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
