import type { Vec3 } from '../../lib/astro/kepler';
import type { Fighter } from '../capitals';
import { black, blue, bronze, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from './mesh';
import { sides } from './shell';

// Local fighter frame. The two singles share the catapult shoes and
// exhaust centers of the Eagle. The much broader Falcon never uses them.
const vermilion = 0xe75431,
  jade = 0x1facb2,
  violet = 0x8663da;
function section(x: number, y: number, z: number, w: number, h: number): Vec3[] {
  return [
    [x, y - 0.55 * w, z + h],
    [x, y + 0.55 * w, z + h],
    [x, y + w, z + 0.26 * h],
    [x, y + 0.85 * w, z - 0.7 * h],
    [x, y + 0.58 * w, z - h],
    [x, y - 0.58 * w, z - h],
    [x, y - 0.85 * w, z - 0.7 * h],
    [x, y - w, z + 0.26 * h],
  ];
}
function rib(y: number, a: number, b: number, z: number, h: number): Vec3[] {
  return [
    [a, y, z - h],
    [b, y, z - h],
    [b, y, z + h],
    [a, y, z + h],
  ];
}
function cockpit(b: HullBuilder, x: number, z: number, scale: number, trim: number) {
  const glass = (u: number, w: number, h: number) =>
    section(x + scale * u, 0, z + scale * h, scale * w, scale * w * 0.74);
  b.loft([glass(-2.2, 0.39, -0.1), glass(-1.3, 1, 0.21), glass(0.38, 0.96, 0.28), glass(2.23, 0.3, -0.17)], navy);
  b.loft([glass(-1.35, 0.8, 0.42), glass(0.25, 0.78, 0.55), glass(1.9, 0.26, 0.06)], 0x156792);
  b.loft([glass(-0.87, 0.4, 0.79), glass(0.15, 0.43, 0.84), glass(1.35, 0.18, 0.38)], ice);
  for (const side of sides) {
    b.box(x - 0.04, side * scale * 0.9, z + 0.08, 2.52 * scale, 0.11, 0.11, trim, 0.45);
    b.box(x - 0.64, side * 0.95 * scale, z - 0.18, 0.67, 0.11, 0.13, ice, 1.4);
  }
}
function engine(b: HullBuilder, x: number, y: number, r: number, trim: number) {
  b.lathe(
    x,
    y,
    0,
    [
      [r, 0.65],
      [r, 0.12],
      [0.8 * r, 0],
      [0.65 * r, 0.2],
      [0, 0.2],
    ],
    slate,
    0,
    'x',
    16,
  );
  b.lathe(
    x - 0.04,
    y,
    0,
    [
      [0.83 * r, 0],
      [0.72 * r, 0],
      [0.58 * r, 0.17],
      [0, 0.17],
    ],
    blue,
    1.2,
    'x',
    16,
  );
  b.lathe(
    x - 0.055,
    y,
    0,
    [
      [0.52 * r, 0],
      [0, 0],
    ],
    ice,
    2,
    'x',
    16,
  );
  for (let j = 0; j < 4; j++)
    b.lathe(
      x + 0.52 + j * 0.31,
      y,
      0,
      [
        [r * 1.03, 0],
        [r * 1.03, 0.15],
      ],
      j === 1 ? trim : steel,
      0,
      'x',
      16,
    );
}
function gun(b: HullBuilder, x: number, y: number, z: number, tone: number) {
  b.box(x - 0.68, y, z, 1.84, 0.39, 0.45, slate);
  b.box(x - 0.49, y, z + 0.23, 0.93, 0.28, 0.05, tone);
  b.lathe(
    x,
    y,
    z,
    [
      [0.14, 0],
      [0.14, 1.44],
      [0.18, 1.48],
      [0.18, 1.76],
      [0, 1.76],
    ],
    steel,
    0,
    'x',
    8,
  );
  b.box(x + 1.79, y, z, 0.05, 0.19, 0.16, ice, 1.17);
}
function corinari(b: HullBuilder) {
  b.loft(
    [
      section(-5.3, 0, 0, 0.83, 0.62),
      section(-2, 0, 0, 1.7, 1.17),
      section(2, 0, 0, 1.4, 0.84),
      section(6.6, 0, -0.17, 0.54, 0.36),
      section(7, 0, -0.17, 0.41, 0.29),
    ],
    pearl,
    navy,
  );
  b.loft(
    [section(5.58, 0, -0.05, 0.81, 0.5), section(6.2, 0, -0.14, 0.68, 0.44), section(7.84, 0, -0.24, 0.19, 0.14)],
    vermilion,
  );
  cockpit(b, 2.52, 0.83, 0.86, vermilion);
  b.box(-2.01, 0, 1.11, 4.18, 1.19, 0.33, slate);
  for (let i = 0; i < 7; i++) b.box(-3.76 + i * 0.52, 0, 1.31, 0.26, 1, 0.12, i < 2 ? gold : steel);
  for (const s of sides) {
    const y = 1.72 * s;
    b.loft(
      [section(-5.39, y, 0, 1, 0.97), section(-2, y, 0, 1.1, 1.12), section(1.75, y, 0.09, 0.65, 0.63)],
      slate,
      black,
    );
    b.loft(
      [section(-4.64, y, 0.55, 0.72, 0.48), section(-0.22, y, 0.48, 0.73, 0.47), section(1.92, y, 0.44, 0.49, 0.3)],
      vermilion,
      navy,
    );
    engine(b, -6.42, y, 0.94, gold);
    // Cranked forward sweep, with a triangular white stripe.
    const wing = (v: number, a: number, c: number, z: number, h: number) => rib(v * s, a, c, z, h);
    b.loft(
      [wing(1.07, -5.24, 0.1, 0, 0.49), wing(2.83, -3.77, 0.81, 0.03, 0.29), wing(4.44, -0.92, 2.51, 0.19, 0.12)],
      silver,
    );
    b.loft([wing(2.63, -3.96, -2.46, 0.33, 0.06), wing(4.47, -1.06, 1.62, 0.31, 0.06)], vermilion);
    b.loft([wing(2.66, -2.23, -1.78, 0.42, 0.04), wing(4.43, 1.58, 1.95, 0.38, 0.03)], white);
    b.loft([wing(1.95, -5.19, -1.39, 0.75, 0.22), wing(2.86, -5.95, -4.41, 2.89, 0.09)], vermilion);
    b.loft([wing(2.62, -5.79, -3.65, 2.42, 0.12), wing(2.76, -5.95, -4.07, 2.68, 0.11)], white);
    b.loft(
      [
        section(-1.78, 4 * s, 0.12, 0.43, 0.47),
        section(2.18, 4 * s, 0.12, 0.49, 0.46),
        section(3.47, 4 * s, 0.08, 0.23, 0.27),
      ],
      pearl,
      black,
    );
    gun(b, 3.37, 4 * s, 0.08, vermilion);
    b.box(1.46, 4 * s, 0.61, 1.25, 0.42, 0.11, vermilion);
    b.box(2.1, s * 4.48, 0.21, 0.56, 0.11, 0.16, ice, 2);
  }
}
function takaran(b: HullBuilder) {
  b.loft(
    [
      section(-5.62, 0, 0, 1.3, 0.57),
      section(-1, 0, 0, 2.93, 1.15),
      section(3.1, 0, 0, 1.03, 0.72),
      section(8, 0, 0.19, 0.11, 0.09),
    ],
    navy,
    black,
  );
  cockpit(b, 1.5, 0.92, 0.97, jade);
  b.loft([section(3.4, 0, 0.07, 1, 0.42), section(5.1, 0, 0.11, 0.62, 0.44), section(8, 0, 0.18, 0.07, 0.07)], pearl);
  for (const s of sides) {
    const y = s * 1.72;
    const blade = (v: number, a: number, c: number, z: number, h: number) => rib(v * s, a, c, z, h);
    b.loft(
      [blade(0.66, -4.62, 5.6, 0.02, 0.47), blade(2.9, -4.24, 2.1, 0.02, 0.29), blade(4.64, -5.76, -3.72, 0.65, 0.06)],
      jade,
    );
    b.loft([blade(2.52, -2.43, 2.85, 0.36, 0.15), blade(4.34, -5.49, -2.72, 0.67, 0.1)], pearl);
    b.loft([blade(2.45, 0.78, 1.2, 0.55, 0.06), blade(4.43, -4.2, -3.96, 0.81, 0.06)], gold);
    b.loft(
      [
        section(-5.7, y, 0, 0.89, 0.76),
        section(-3.62, y, 0, 1.27, 1.28),
        section(0.7, y, 0.08, 0.99, 0.78),
        section(3.65, y, 0.06, 0.17, 0.17),
      ],
      pearl,
      slate,
    );
    engine(b, -6.42, y, 0.84, jade);
    b.loft(
      [section(-5.2, y, 0.66, 0.48, 0.23), section(-3.6, y, 1.19, 0.73, 0.38), section(0.68, y, 0.71, 0.22, 0.21)],
      jade,
    );
    b.box(-3.5, y, 1.57, 1.42, 0.12, 0.07, ice, 1.63);
    b.loft([blade(1.61, -4.5, -1.27, -0.63, 0.19), blade(2.27, -5.4, -3.12, -1.32, 0.08)], navy);
    gun(b, 2.51, y, -0.04, gold);
    b.box(-4.96, s * 4.44, 0.76, 0.98, 0.18, 0.08, ice, 1.8);
    for (let j = 0; j < 4; j++) b.box(-2.92 + j * 0.37, y, 1.49 - j * 0.07, 0.18, 0.85, 0.13, navy);
    b.box(1.48, y, 0.71, 1.53, 0.28, 0.14, gold);
  }
  b.loft(
    [section(-5.45, 0, 1, 0.18, 0.25), section(-4.85, 0, 1.77, 0.12, 0.81), section(-1.11, 0, 1, 0.12, 0.08)],
    navy,
  );
  b.box(-4.71, 0, 2.48, 0.62, 0.2, 0.11, gold);
}
function falcon(b: HullBuilder) {
  b.loft(
    [
      section(-7.3, 0, 0.24, 1.6, 0.93),
      section(-3, 0, 0, 2.36, 1.62),
      section(2.58, 0, 0, 1.79, 1.21),
      section(6.87, 0, -0.28, 1.12, 0.73),
      section(8.7, 0, -0.45, 0.43, 0.32),
    ],
    slate,
    navy,
  );
  b.loft(
    [section(-6.34, 0, 0.82, 1, 0.46), section(-2, 0, 1.23, 1.38, 0.54), section(1.31, 0, 1.04, 0.92, 0.59)],
    silver,
  );
  cockpit(b, 3.35, 1.13, 1.2, violet);
  b.box(6.91, 0, 0.21, 2.38, 0.42, 0.15, gold);
  b.box(-2.51, 0, 1.78, 4.52, 1.21, 0.34, navy);
  for (let j = 0; j < 8; j++) b.box(-4.33 + j * 0.52, 0, 1.98, 0.27, 0.87, 0.13, j < 2 ? violet : steel);
  for (const s of sides) b.box(3.21, s * 1.12, 1.17, 2.39, 0.16, 0.17, ice, 1.4);
  for (const s of sides) {
    const y = s * 3.92;
    b.loft(
      [
        rib(s * 1.3, -5.5, 4.05, 0.2, 0.59),
        rib(y, -6.66, 1.56, 0, 0.65),
        rib(7.2 * s, -5.44, -1.63, -0.63, 0.37),
        rib(8.65 * s, -3.15, -2.03, -0.21, 0.1),
      ],
      steel,
      black,
    );
    b.loft([rib(s * 4.2, -4.03, 1.1, 0.71, 0.12), rib(7.82 * s, -4.2, -1.79, -0.08, 0.1)], violet);
    b.loft([rib(s * 5, -1.46, -0.86, 0.8, 0.11), rib(7.31 * s, -2.73, -2.21, 0.17, 0.08)], white);
    b.loft(
      [
        section(-7.87, y, 0, 1.21, 1.01),
        section(-4.12, y, 0, 1.44, 1.33),
        section(1.65, y, 0.2, 0.98, 1.2),
        section(5.71, y, 0.05, 0.36, 0.69),
      ],
      pearl,
      navy,
    );
    engine(b, -8.71, y, 1.19, violet);
    b.loft(
      [section(-7.22, y, 0.86, 0.75, 0.37), section(-4.82, y, 1.28, 0.97, 0.56), section(2.68, y, 1.08, 0.37, 0.31)],
      navy,
    );
    b.loft(
      [section(-6.34, y, 1.51, 0.56, 0.27), section(-4.52, y, 1.55, 0.64, 0.31), section(1.11, y, 1.27, 0.56, 0.31)],
      slate,
    );
    for (let j = 0; j < 9; j++) {
      const x = -5.89 + j * 0.78;
      b.box(x, y, 1.91 - Math.max(0, x + 4.4) * 0.05, 0.52, 0.9, 0.15, j % 3 ? 0x9a8bff : ice, 1.76);
    }
    for (const a of [-1, 1]) gun(b, 4.94, y + a * 0.43, 0.21, violet);
    b.loft([rib(1.4 * s, -7.2, -2.12, 0.6, 0.21), rib(2.56 * s, -8.3, -6.39, 3.52, 0.11)], violet, navy);
    b.box(-7.34, s * 2.52, 3.48, 1.64, 0.21, 0.14, gold);
    for (let j = 0; j < 3; j++) b.box(-2.87 + j * 0.84, s * 1.72, 1.29, 0.43, 0.63, 0.24, bronze);
    b.box(-3.42, s * 7.9, 0.1, 1.42, 0.29, 0.2, ice, 2);
    b.box(5.65, s * 0.89, 0.45, 1.72, 0.31, 0.29, violet);
  }
}
export function interceptorGeometry(id: Exclude<Fighter, 'eagle'>) {
  const b = new HullBuilder();
  if (id === 'corinari') corinari(b);
  else if (id === 'takaran') takaran(b);
  else falcon(b);
  return b.geometry();
}
