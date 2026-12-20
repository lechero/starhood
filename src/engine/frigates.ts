import type { Vec3 } from '../lib/astro/kepler';
import { black, bronze, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from './aurora/mesh';
import { frigateBows, frigateReach } from './fleet-arsenal';
import { sides } from './aurora/shell';

const mint = 0x5fffd5,
  marine = 0x196975,
  ember = 0xf07432;
const rib = (x: number, y: number, z: number, w: number, h: number): Vec3[] => [
  [x, y - w, z - 0.52 * h],
  [x, y - w, z + 0.58 * h],
  [x, y - 0.62 * w, z + h],
  [x, y + 0.62 * w, z + h],
  [x, y + w, z + 0.58 * h],
  [x, y + w, z - 0.52 * h],
  [x, y + 0.62 * w, z - h],
  [x, y - 0.62 * w, z - h],
];
function housing(b: HullBuilder, x: number, y: number, z: number, l: number, w: number, h: number, paint: number) {
  b.loft(
    [
      rib(x - l * 0.5, y, z, w * 0.76, h * 0.73),
      rib(x - l * 0.37, y, z, w, h),
      rib(x + l * 0.32, y, z, w, h),
      rib(x + l * 0.5, y, z, w * 0.65, h * 0.66),
    ],
    paint,
    slate,
  );
}
function bridge(b: HullBuilder, x: number, z: number, accent: number) {
  for (let j = 0; j < 3; j++) {
    const u = x + j * 3,
      h = z + 6 * j;
    housing(b, u, 0, h, 42 - j * 6, 18 - 2 * j, 4.6, j === 1 ? steel : pearl);
    b.box(u + 18 - j * 3, 0, h, 5, 21 - j * 3, 3, navy);
    for (let i = -3; i <= 3; i++) b.box(u + 21 - j * 3, i * (2.5 - j * 0.42), h, 1.3, 1.6, 1.6, ice, 1.3);
    for (const s of sides) b.box(u, s * (18 - 2 * j), h, 23, 1.45, 1.3, accent, 1.55);
  }
  for (const s of sides) {
    b.box(x, s * 6, z + 20, 2, 2, 18, slate);
    b.box(x, s * 6, z + 29, 1.6, 1.6, 2, gold, 2);
  }
}
function nozzle(b: HullBuilder, y: number, z: number, r: number, trim: number) {
  b.lathe(
    -200,
    y,
    z,
    [
      [r, 0.5],
      [r, 5],
      [r * 1.21, 17],
      [r * 1.2, 38],
      [r * 0.89, 55],
    ],
    slate,
    0,
    'x',
    20,
  );
  for (let i = 0; i < 5; i++) {
    const u = -197 + i * 6.8,
      w = r * (i < 2 ? 1.05 : 1.24);
    b.lathe(
      u,
      y,
      z,
      [
        [w, 0],
        [w, 2.4],
      ],
      i === 2 ? trim : steel,
      0,
      'x',
      20,
    );
  }
  b.lathe(
    -200,
    y,
    z,
    [
      [r, 0],
      [r * 0.76, 0],
      [r * 0.54, 9],
      [0, 9],
    ],
    steel,
    0,
    'x',
    20,
  );
  b.lathe(
    -200,
    y,
    z,
    [
      [r * 0.75, 0.04],
      [r * 0.68, 0.04],
      [r * 0.48, 8],
      [0, 8],
    ],
    ice,
    2,
    'x',
    20,
  );
}
function battery(b: HullBuilder, x: number, y: number, z: number, accent: number) {
  b.lathe(
    x,
    y,
    z,
    [
      [10, 0],
      [10, 4],
      [8, 6],
      [0, 6],
    ],
    navy,
  );
  b.lathe(
    x,
    y,
    z + 4,
    [
      [9, 0],
      [9, 1.1],
    ],
    accent,
    1,
  );
  housing(b, x, y, z + 8, 15, 7.8, 4.4, silver);
  for (const s of sides) {
    b.box(x + 9, y + s * 3.1, z + 9, 13, 3.8, 3.5, slate);
    b.lathe(
      x + 15,
      y + s * 3.1,
      z + 9,
      [
        [1.86, 0],
        [1.84, 2],
        [1.2, 3],
        [1.2, 14],
        [1.77, 14.6],
        [1.77, frigateReach - 15],
        [1.09, frigateReach - 15],
        [0.94, 15],
        [0, 15],
      ],
      navy,
      0,
      'x',
      8,
    );
    const lane = y + s * 3.1;
    b.lathe(
      x + frigateReach - 0.61,
      lane,
      z + 9,
      [
        [1.84, 0],
        [1.84, 0.52],
      ],
      accent,
      0.96,
      'x',
      8,
    );
    b.lathe(
      x + frigateReach - 1.6,
      lane,
      z + 9,
      [
        [0.99, 0],
        [0, 0],
      ],
      ice,
      1.9,
      'x',
      8,
    );
    for (let n = 0; n < 4; n++) {
      b.lathe(
        x + 18 + n * 2.7,
        lane,
        z + 9,
        [
          [1.56, 0],
          [1.56, 1.05],
        ],
        steel,
        0,
        'x',
        8,
      );
      b.box(x + 5 + n * 2.28, lane, z + 10.92, 1.44, 2.77, 0.52, n === 3 ? accent : navy, n === 3 ? 0.85 : 0);
    }
    b.box(x + 23.1, lane, z + 10.47, 11, 0.48, 0.34, accent, 1.34);
    b.box(x - 1, y + s * 7.7, z + 8, 8.75, 1, 6, navy);
    b.box(x - 1, y + s * 8.27, z + 8, 5.4, 0.43, 1, accent, 1.42);
  }
}
function hangar(b: HullBuilder, x: number, y: number, z: number, s: number) {
  b.box(x, y, z - 6, 64, 28, 2, slate);
  b.box(x, y - 10 * s, z, 57, 3, 16, black);
  for (let j = 0; j < 3; j++) {
    const u = x + (j - 1) * 19;
    b.box(u, y - 7 * s, z, 17, 3, 11, navy);
    b.box(u, y - 5 * s, z + 4, 14, 0.62, 0.66, ice, 2);
    for (let i = 0; i < 6; i++) b.box(u, y - 5.3 * s, z - 4.1 + 1.26 * i, 13, 0.44, 1.08, i === 2 ? steel : slate);
    // Service sled, pod restraints and charging stripes.
    if (j !== 1) {
      housing(b, u, y + s * 3, z - 3.24, 7.61, 4.21, 1.78, j ? bronze : silver);
      b.box(u, y + s * 5, z - 1.6, 4.2, 3.8, 1.27, navy);
      b.box(u, y + s * 6.96, z - 1.43, 3.45, 0.42, 0.52, ice, 1.03);
      for (const side of sides) b.box(u + side * 3.54, y + s * 3, z - 2.67, 1.51, 10.36, 2.34, steel);
    }
    for (const side of sides) {
      b.box(u + side * 7.7, y, z - 4.8, 1, 26, 0.42, gold, 1);
      b.box(u + side * 4, y + 12 * s, z - 4.6, 3, 2, 0.61, ice, 1.7);
    }
    for (let i = 0; i < 4; i++) b.box(u, y + (2 + i * 3) * s, z - 4.7, 0.74, 1.6, 0.38, white);
  }
  for (let j = 0; j < 4; j++) {
    const u = x + (j - 1.5) * 19;
    b.box(u, y - 2 * s, z, 2.2, 16, 16, steel);
    b.box(u, y + 6.12 * s, z, 1.7, 0.64, 10.67, navy);
    b.box(u, y + 6.71 * s, z, 0.77, 0.62, 8.35, ice, 1.32);
  }
  housing(b, x, y - 4 * s, z + 9, 66, 14, 2.85, silver);
  b.box(x, y + 7 * s, z + 7, 51, 2, 1.22, gold, 1);
}
function windows(b: HullBuilder, x: number, y: number, z: number, n: number, s: number, light: number) {
  b.box(x, y, z, 4 * n + 3, 2, 4, black);
  for (let i = 0; i < n; i++)
    b.box(x + (i - (n - 1) * 0.5) * 4, y + 1.01 * s, z, 2.4, 0.51, 1.65, i % 7 ? light : gold, 1.6);
}

// Long picket. Two blade hulls guard the open spine of the sensor ship.
function vigil(b: HullBuilder) {
  b.loft(
    [
      rib(-174, 0, 0, 41, 20),
      rib(-86, 0, 0, 49, 22),
      rib(12, 0, 0, 28, 17),
      rib(167, 0, 0, 14, 9),
      rib(197, 0, 0, 5, 6),
    ],
    slate,
  );
  housing(b, -126, 0, 4, 103, 44, 21, silver);
  housing(b, 76, 0, 5, 144, 24, 13, pearl);
  housing(b, 161, 0, 2, 76, 12, 10, marine);
  for (const s of sides) {
    nozzle(b, s * 20, 0, 16, marine);
    // Faceted booms and offset outboard engines.
    const chord = (x: number, y: number, z: number, w: number, h: number) => rib(x, s * y, z, w, h);
    b.loft(
      [
        chord(-152, 49, -6, 16, 12),
        chord(-115, 58, -4, 20, 17),
        chord(-53, 49, -2, 18, 15),
        chord(90, 25, 0, 9, 10),
        chord(166, 22, 2, 6, 6),
      ],
      marine,
    );
    b.loft(
      [
        chord(-144, 57, 0, 11, 7),
        chord(-113, 63, 0, 15, 14),
        chord(-70, 56, 1, 12, 11),
        chord(60, 33, 1, 5, 9),
        chord(125, 27, 2, 3, 5),
      ],
      pearl,
    );
    b.loft([chord(-142, 56, 11, 4, 2), chord(-108, 62, 14, 5, 1.4), chord(44, 34, 11, 2, 1)], marine);
    housing(b, -143, s * 54, -5, 67, 16, 17, steel);
    nozzle(b, s * 54, -5, 10, marine);
    for (let j = 0; j < 6; j++) {
      const u = -142 + j * 7.1;
      b.box(u, 54 * s, 13, 3.6, 21, 2.2, slate);
      b.box(u, 54 * s, 14.4, 1.3, 15, 0.8, mint, 0.61);
    }
    for (let i = 0; i < 15; i++) {
      const x = -76 + i * 12;
      b.box(x, s * (51 - i * 2), 13 - i * 0.3, 3.5, 4.2, 1.23, i % 4 === 0 ? gold : steel);
    }
    housing(b, -54, s * 63, -5, 74, 14, 6, marine);
    hangar(b, -54, s * 79, 1, s);
    battery(b, -102, 34 * s, 23, mint);
    battery(b, 37, 21 * s, 15, mint);
    housing(b, 89, s * 21, -12, 104, 10, 8, navy);
    windows(b, 96, s * 31, -10, 13, s, mint);
    // Recessed inspection walk along each outboard boom.
    for (let i = 0; i < 15; i++) {
      const x = 12 + i * 7.45,
        y = s * (51.25 - Math.min(i, 10) * 1.71 - Math.max(0, i - 10) * 0.62);
      b.box(x, y, 1, 6.6, 2.8, 3.8, navy);
      b.box(x, y + s * 1.48, 1, 4.9, 0.51, 1.28, i % 6 === 0 ? gold : mint, 1.36);
    }
    b.box(162, 22 * s, 2, 24, 4, 3, slate);
    b.box(175, 22 * s, 2, 3, 3, 2, mint, 1.75);
    for (let i = 0; i < 13; i++) b.box(68 + 5 * i, s * 8, 17, 3.2, 8, 3.4, steel);
  }
  for (const s of sides) {
    // Recessed cooling banks between the command tower and the array.
    for (const x of [-124, -47]) {
      const z = x === -124 ? 29 : 22;
      housing(b, x, 14 * s, z, 36, 9, 3.5, navy);
      for (let j = 0; j < 9; j++) {
        b.box(x - 13.6 + j * 3.4, 14 * s, z + 3.89, 2.24, 14, 0.87, j % 3 ? steel : marine);
        b.box(x - 13.6 + j * 3.4, 14 * s, z + 4.4, 1.02, 9, 0.36, mint, 0.7);
      }
    }
    b.box(61, 14 * s, 18, 68, 1.46, 1.3, marine);
    b.box(159, 5 * s, 12.2, 24, 2.32, 1, gold, 0.5);
    for (let i = 0; i < 7; i++) b.box(136 + 5.4 * i, s * 11, 5, 3.76, 2, 1.76, mint, 1.55);
  }
  bridge(b, 1, 19, mint);
  // Twin phased arrays and the central director.
  b.box(-63, 0, 34, 11, 12, 33, navy);
  b.lathe(
    -63,
    0,
    49,
    [
      [10, 0],
      [10, 6],
      [6, 9],
      [0, 9],
    ],
    silver,
  );
  for (const s of sides) {
    b.box(-63, s * 27, 45, 6, 45, 7, steel);
    for (let i = 0; i < 5; i++) {
      const y = s * (13 + 9 * i);
      b.box(-63, y, 49, 4, 8.85, 23, marine);
      for (const sign of sides) {
        b.box(-63 + sign * 2.7, y, 49, 1.4, 7.45, 21, navy);
        for (let j = 0; j < 6; j++) b.box(-63 + sign * 3.6, y, 41 + j * 3.14, 0.55, 6.45, 0.78, mint, 0.44);
      }
    }
    b.box(-63, s * 53, 51, 1, 1, 38, silver);
    b.box(-63, s * 53, 70, 2, 2, 2, gold, 2);
  }
  for (const [x, y, z] of frigateBows.vigil) battery(b, x, y, z, mint);
}

// Tender. Six pressure vessels and a protected crane rail bridge the gap
// between an armored propulsion block and the horseshoe-shaped forecastle.
function wayfarer(b: HullBuilder) {
  housing(b, -134, 0, 0, 89, 61, 29, slate);
  housing(b, -126, 0, 3, 72, 49, 30, silver);
  housing(b, 12, 0, -6, 266, 16, 14, navy);
  housing(b, 138, 0, 0, 108, 49, 25, pearl);
  b.box(2, 0, 11, 252, 31, 9, steel);
  for (const s of sides) {
    nozzle(b, s * 19, 0, 16, ember);
    nozzle(b, s * 48, -6, 11, ember);
    for (let j = 0; j < 3; j++) {
      const x = -60 + j * 62,
        y = s * 37;
      b.lathe(
        x,
        y,
        0,
        [
          [0, -29],
          [14, -28],
          [19, -22],
          [19, 22],
          [14, 28],
          [0, 29],
        ],
        pearl,
        0,
        'x',
        20,
      );
      for (const a of [-20, -15, 0, 15, 20])
        b.lathe(
          x + a,
          y,
          0,
          [
            [19.9, -1.7],
            [19.9, 1.7],
          ],
          a === 0 ? ember : steel,
          0,
          'x',
          20,
        );
      b.box(x, y, 19, 23, 4, 3, navy);
      b.box(x, y, 20.8, 18, 2, 1, gold, 0.75);
      b.box(x, 57 * s, 0, 19, 2, 7, ember);
      b.box(x, 58 * s, 0, 10, 1, 1.2, white, 1.21);
      // Number the six tanks with one to six raised bars.
      for (let n = 0; n <= j + (s === 1 ? 3 : 0); n++) b.box(x - 8 + n * 2.7, s * 53, 10.6, 1.52, 1.85, 3.42, navy);
      for (const f of [-1, 1]) {
        b.lathe(
          x + f * 10,
          y,
          0,
          [
            [19.14, 0],
            [19.14, 1.04],
          ],
          slate,
          0,
          'x',
          20,
        );
        for (let i = 0; i < 6; i++) b.box(x + f * 25, y + 9 * s, -9 + 3 * i, 2, 7.83, 1.37, bronze);
      }
      for (const a of [-1, 1]) {
        b.box(x + a * 27, y, -14, 5, 48, 8, slate);
        b.box(x + a * 27, s * 58, 0, 4, 6, 35, steel);
        b.box(x + a * 27, s * 58, 15, 4, 7, 5, gold);
      }
    }
    housing(b, 134, s * 53, -8, 67, 13, 6, steel);
    hangar(b, 134, s * 64, -2, s);
    housing(b, 170, s * 37, 2, 59, 15, 17, ember);
    windows(b, 176, s * 52, 3, 7, s, ice);
    windows(b, -132, 60 * s, 2, 12, s, ice);
    battery(b, -124, s * 31, 31, gold);
    b.box(1, s * 10, 20, 207, 4, 9, bronze);
    b.box(1, s * 10, 25, 202, 2, 1, gold, 0.95);
    for (let i = 0; i < 17; i++) b.box(-95 + 12 * i, s * 10, 23, 4, 6, 3, slate);
    housing(b, -137, 51 * s, 14, 32, 8, 8, ember);
  }
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const y = s * (4 + i * 3.3);
      b.box(-128, y, 33.2, 44, 2.7, 0.81, steel);
      b.box(-124, y, 33.7, 30, 1.28, 0.6, i % 2 ? navy : ember);
      b.box(134, s * (22 + i * 1.84), 25, 41, 1.32, 0.82, i % 2 ? steel : ember);
    }
    b.box(-142, s * 55, 30, 21, 5, 3, navy);
    b.box(-142, s * 55, 32, 14, 3, 1, gold, 1);
  }
  for (const [x, y, z] of frigateBows.wayfarer) battery(b, x, y, z, gold);
  bridge(b, 136, 25, gold);
  for (const x of [-47, 44]) {
    for (const s of sides) {
      b.box(x, s * 12, 32, 10, 8, 25, slate);
      b.box(x, s * 20, 46, 6, 27, 6, steel);
      b.box(x, s * 34, 42, 6, 6, 18, bronze);
      b.box(x, s * 34, 30, 1, 1, 17, steel);
      b.box(x, s * 34, 23, 7, 6, 5, gold, 0.7);
    }
    b.box(x, 0, 51, 9, 78, 6, ember);
    for (let i = -8; i <= 8; i++) b.box(x, 4.2 * i, 54, 6, 1.4, 1, white);
    b.box(x, 0, 56, 11, 18, 7, slate);
  }
}
export function frigateGeometry(id: 'vigil' | 'wayfarer') {
  const b = new HullBuilder();
  if (id === 'vigil') vigil(b);
  else wayfarer(b);
  return b.geometry();
}
