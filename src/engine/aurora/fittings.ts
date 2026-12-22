import type { Vec3 } from '../../lib/astro/kepler';
import { black, blue, bronze, gold, HullBuilder, ice, navy, red, silver, slate, steel, white } from './mesh';
import { landingMark } from './deck-markings';
import { apronDeck, apronX, apronY, fighterDeck, fighterY, reserveX } from './airframes';
import { cells, tubes, tubeLip, tubeRadius, cellRadius } from './launchers';
import { driveOffsets, launchTubes, section, sides, skin } from './shell';
export { cells, tubes } from './launchers';

// Octagonal transverse sections of the armored fittings.
function rim(x: number, y: number, z: number, r: number, h: number): Vec3[] {
  return [
    [x, y - r * 0.8, z + h],
    [x, y + r * 0.8, z + h],
    [x, y + r, z + h * 0.58],
    [x, y + r, z - h * 0.58],
    [x, y + r * 0.8, z - h],
    [x, y - r * 0.8, z - h],
    [x, y - r, z - h * 0.58],
    [x, y - r, z + h * 0.58],
  ];
}

export const domes = sides.flatMap((side) => [-80, -63].map((x) => ({ x, y: side * 8, z: 17.4, side })));
function engineering(b: HullBuilder) {
  for (const y of driveOffsets) {
    b.loft([rim(-116.77, y, 0, 5.25, 4.5), rim(-114, y, 0, 5.55, 5.4)], silver, navy);
    b.loft([rim(-116.87, y, 0, 4.68, 3.8), rim(-117.37, y, 0, 4.4, 3.5)], steel, black);
    b.box(-117.47, y, 0, 0.2, 7.9, 5.3, blue, 2);
    b.box(-117.67, y, 0, 0.25, 7, 3.8, ice, 2);
    for (const dy of [-2.4, -0.8, 0.8, 2.4]) b.box(-117.87, y + dy, 0, 0.26, 0.4, 4, white, 2);
  }
  for (const side of sides) {
    // Recessed power trunks link each pair of reactor housings to the stern.
    for (const y of [5.5, 16.5]) {
      const track = (x: number, w: number, h: number): Vec3[] => {
        const z = section(x).top + h - (y === 16.5 ? 0.23 : 0);
        return [
          [x, (y - w) * side, z],
          [x, (y + w) * side, z],
        ];
      };
      const rail = (w: number, h: number) => Array.from({ length: 14 }, (_, i) => track(-111 + i * 1.72, w, h));
      b.patch(rail(1.94, 0.28), navy);
      b.patch(rail(1.31, 0.34), steel);
      b.patch(rail(0.13, 0.4), ice, 1.2);
      for (let i = 0; i < 8; i++) {
        const x = -106 + i * 2.11;
        b.patch([track(x, 1.72, 0.46), track(x + 0.84, 1.72, 0.46)], slate);
      }
    }
    // Four shallow, blue reactor radiation domes with armored collars.
    for (const { x, y, z } of domes.filter((d) => d.side === side)) {
      b.lathe(
        x,
        y,
        z,
        [
          [7.6, -1.2],
          [7.3, 0.28],
          [6.5, 0.67],
          [5.5, 0.67],
        ],
        navy,
        0,
        'z',
        32,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [6.9, 0.52],
          [6.6, 0.81],
          [6.18, 0.81],
        ],
        silver,
        0,
        'z',
        32,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [6.1, 0.69],
          [5.8, 1.3],
          [5, 2.1],
          [3.6, 2.8],
          [1.9, 3.16],
          [0, 3.25],
        ],
        0x409de5,
        0.57,
        'z',
        32,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [5.9, 1.19],
          [5.66, 1.49],
        ],
        ice,
        1.35,
        'z',
        32,
      );
      for (let j = 0; j < 24; j++) {
        const arc = (u: number): Vec3[] => {
          const a = ((j + u) * Math.PI) / 12;
          return [5.93, 6.12].map((r) => [x + r * Math.cos(a), y + r * Math.sin(a), z + 1.18]);
        };
        b.patch([arc(0), arc(0.63)], j % 3 ? bronze : ice, 1.1);
      }
      for (const j of sides) b.box(x + j * 5.25, y - 4.9 * side, z + 0.4, 1.45, 1.6, 0.63, bronze);
    }
    for (const x of [-51, -48, -45, -42, -39, -36, -33, -30, -27, -24]) {
      const z = section(x).top;
      // Shingle each transverse fin down the slope towards the waist.
      const fin = (a: number, h: number) => rim(a, side * 7.6, h, 5.4, 0.51);
      b.loft([fin(x - 1.3, section(x - 1.3).top + 0.08), fin(x + 1.3, section(x + 1.3).top + 0.08)], steel, navy);
      b.box(x, side * 7.6, z + 0.57, 0.5, 8, 0.35, silver);
    }
    const y = side * 5.6;
    b.box(1, y, 3.6, 18, 8.7, 0.6, navy);
    for (let i = 0; i < 8; i++) {
      for (const j of [-2.65, 0, 2.65]) {
        const x = i * 2.15 - 6.65;
        b.box(x, y + j, 3.97, 1.7, 2.28, 0.25, bronze);
        b.box(x, y + j, 4.12, 1.32, 1.89, 0.1, slate);
        b.box(x - 0.28, y + j, 4.2, 0.36, 1.77, 0.08, gold, 0.42);
      }
    }
    // Linear cooling plates on the ventral hull.
    for (let i = 0; i < 12; i++) {
      const x = -29 + i * 4;
      b.box(x, side * 7, section(x).bottom + 0.25, 3, 5.3, 0.7, navy);
      b.box(x, side * 7, section(x).bottom - 0.13, 1.15, 4.5, 0.2, steel);
    }
    // Reversing-thruster cowls on the drive shoulders.
    const wing = side * 33.8;
    b.loft([rim(-67, wing, 0, 2, 2), rim(-55, wing, 0, 6.1, 6), rim(-43, wing, 0, 3.9, 5)], silver, slate);
    b.loft([rim(-44, wing, 0, 3.6, 4.8), rim(-42, wing, 0, 3, 4)], steel, black);
    for (let i = -2; i <= 2; i++) b.box(-41.91, wing, 1.18 * i, 0.2, 5, 0.33, steel);
  }
}

export const turrets = sides.flatMap((side) => [1, 21].map((x) => ({ x, y: side * 14, side })));
// Gun geometry and rehearsal tracers use the same local muzzle coordinates.
export const muzzles = sides.flatMap((row) => sides.map((column) => [row * 0.99, 14, 9.25 + column * 0.78] as const));

export const defenses = sides.flatMap((side) =>
  [-104, -90, -67, -50, 44, 60, 79, 99].map((x) => {
    const { top, w, belt } = section(x);
    return { x, y: side * 0.89 * w, z: belt + 0.46 * (top - belt), side };
  }),
);
export const railSlope = 0.09;
function barrel(b: HullBuilder, x: number, y: number, h: number, side: number, detailed = true) {
  // The reference point is the mouth of the accelerator. Build the
  // breech, heat sinks, rails and open bore back towards the turret.
  const at = (d: number, r: number) =>
    rim(y + side * d, x, h + railSlope * d, r, r).map(([v, u, z]): Vec3 => [u, v, z]);
  b.loft([at(-12.4, 0.74), at(-9.2, 0.74), at(-8.6, 0.59)], steel);
  b.loft([at(-8.9, 0.51), at(-0.08, 0.44)], navy, black);
  if (detailed)
    for (const d of [-8.1, -6.82, -5.54, -4.26]) {
      b.loft([at(d - 0.36, 0.58), at(d + 0.12, 0.58)], slate);
      const v = y + d * side;
      b.box(x, v, h + d * railSlope + 0.591, 0.55, 0.158, 0.061, gold, 0.82);
    }
  for (const s of sides) {
    const high = h - 0.46;
    b.loft(
      [at(-8.41, 0.136), at(-1.26, 0.136)].map((row) => row.map(([u, v, z]): Vec3 => [u + 0.54 * s, v, z])),
      silver,
    );
    b.box(x + 0.54 * s, y - 9.17 * side, high - 0.35, 0.25, 1.93, 0.89, navy);
  }
  b.loft([at(-2.01, 0.57), at(-1.22, 0.57)], silver);
  b.loft([at(-0.82, 0.56), at(0, 0.61)], slate, black);
  const ring = (r: number) =>
    Array.from({ length: 9 }, (_, i): Vec3 => [
      x + Math.cos((i * Math.PI) / 4) * r,
      y + side * 0.012,
      h + Math.sin((i * Math.PI) / 4) * r,
    ]);
  b.patch([ring(0.52), ring(0.405)], bronze);
  b.patch([ring(0.354), ring(0.289)], gold, 1.64);
}
function quad(b: HullBuilder, x: number, y: number, side: number, fixed = true) {
  b.loft(
    [
      rim(x - 3.5, y, 7.5, 2.5, 1.9),
      rim(x - 2, y, 7.5, 3.75, 2.55),
      rim(x + 2, y, 7.5, 3.75, 2.55),
      rim(x + 3.5, y, 7.5, 2.5, 1.9),
    ],
    silver,
    slate,
  );
  b.box(x, y - side * 2.1, 9.96, 3.6, 1.6, 0.46, navy);
  b.box(x, y - side * 2.1, 10.22, 2.5, 0.36, 0.15, ice, 1.5);
  for (const s of sides) {
    b.lathe(
      x + s * 3.35,
      y,
      7.61,
      [
        [1.27, -0.28 * s],
        [1.27, 0.28 * s],
        [0.89, 0.52 * s],
        [0, 0.52 * s],
      ],
      navy,
      0,
      'x',
      12,
    );
    b.lathe(
      x + s * 3.89,
      y,
      7.61,
      [
        [0.83, 0],
        [0.65, 0],
      ],
      gold,
      0.86,
      'x',
      12,
    );
    b.box(x + s * 2.15, y - 0.24 * side, 10.03, 0.62, 3.98, 0.51, steel);
    for (let i = 0; i < 5; i++) b.box(x + s * 2.15, y + side * (i * 0.67 - 1.6), 10.32, 0.52, 0.33, 0.13, navy);
    b.box(x + s * 3.51, y - 1.93 * side, 8.52, 0.21, 1.42, 0.39, gold, 0.65);
  }
  b.box(x, y + 0.67 * side, 10.11, 2.77, 1.64, 0.42, slate);
  b.box(x, y + 1.52 * side, 10.16, 1.94, 0.11, 0.21, ice, 1.88);
  if (fixed) for (const [dx, reach, h] of muzzles) barrel(b, x + dx, y + side * reach, h, side, false);
}
function defense(b: HullBuilder, x: number, y: number, z: number) {
  b.box(x + 0.31, y, z + 1.46, 2.21, 1.72, 1.63, steel);
  b.box(x + 0.09, y, z + 2.32, 1.28, 1.22, 0.22, navy);
  b.box(x + 0.71, y, z + 2.34, 0.1, 0.76, 0.14, ice, 1.77);
  b.box(x + 1.65, y, z + 1.36, 4.82, 0.74, 0.72, slate);
  for (const s of sides) {
    b.box(x + 2.42, y + 0.42 * s, z + 1.36, 2.07, 0.15, 0.31, navy);
    b.box(x + 2.42, y + 0.515 * s, z + 1.36, 1.72, 0.092, 0.17, ice, 1.37);
  }
  b.box(x + 4.067, y, z + 1.36, 0.018, 0.55, 0.55, black);
  b.box(x + 3.5, y, z + 1.36, 0.42, 0.8, 0.8, bronze);
}
function cover(b: HullBuilder, x: number, y: number) {
  b.lathe(
    x,
    y,
    13.95,
    [
      [0.58, 0],
      [0.51, 0.19],
      [0, 0.19],
    ],
    navy,
  );
  b.box(x, y, 14.17, 0.54, 0.19, 0.09, gold, 1.68);
  b.lathe(
    x,
    y,
    13.24,
    [
      [cellRadius, 0],
      [1.45, 0.42],
      [0.4, 0.76],
      [0, 0.79],
    ],
    silver,
  );
}
export function mountGeometry(part: 'quad' | 'defense' | 'cover' | 'barrel') {
  const b = new HullBuilder();
  if (part === 'quad') quad(b, 0, 0, 1, false);
  else if (part === 'barrel') barrel(b, 0, 0, 0, 1);
  else if (part === 'defense') defense(b, 0, 0, 0);
  else cover(b, 0, 0);
  const geometry = b.geometry();
  if (part === 'cover') geometry.translate(0, -1.7, -13.24);
  return geometry;
}
// Bow accelerators sit below the fighter tubes, outboard of the keel.
export const plasmaPorts = sides.map((side) => ({ x: 110, y: side * 15, z: 3.24, side }));
function plasmaCannons(b: HullBuilder, detailed: boolean) {
  for (const { x, y, z, side } of plasmaPorts) {
    b.loft([rim(87, y, z - 1, 2.4, 2.2), rim(93, y, z, 3.54, 3.4), rim(101, y, z, 2.84, 2.75)], silver, navy);
    b.lathe(
      x,
      y,
      z,
      [
        [2.63, -10],
        [2.46, -6],
        [2.09, -1.7],
        [2.4, -1.4],
        [2.4, 0],
        [1.81, 0],
        [1.43, -2],
        [0, -2],
      ],
      navy,
      0,
      'x',
      9,
    );
    b.lathe(
      x,
      y,
      z,
      [
        [2.14, 0.02],
        [1.84, 0.02],
      ],
      bronze,
      0,
      'x',
      9,
    );
    b.lathe(
      x,
      y,
      z,
      [
        [1.31, -1.94],
        [0, -1.94],
      ],
      blue,
      1.26,
      'x',
      9,
    );
    b.box(99, y - side * 2.7, z - 2.46, 8, 4, 2.22, slate);
    if (!detailed) continue;
    for (let j = 0; j < 5; j++) {
      const d = -8.54 + j * 1.52,
        r = 2.74 - j * 0.089;
      b.lathe(
        x,
        y,
        z,
        [
          [r - 0.21, d - 0.2],
          [r, d],
          [r, d + 0.67],
          [r - 0.38, d + 0.82],
        ],
        j % 2 ? steel : bronze,
        0,
        'x',
        16,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [r + 0.03, d + 0.26],
          [r + 0.03, d + 0.44],
        ],
        ice,
        1.65,
        'x',
        16,
      );
    }
    for (const s of sides) {
      b.box(95, y + 1.24 * s, z + 3.03, 8.7, 0.58, 0.67, navy);
      b.box(95, y + 1.24 * s, z + 3.39, 5.6, 0.24, 0.1, ice, 1.32);
    }
  }
}
function armament(b: HullBuilder, articulated: boolean) {
  plasmaCannons(b, articulated);
  for (const { x, y, side } of turrets) {
    b.lathe(
      x,
      y,
      3.27,
      [
        [4.8, -1],
        [4.8, 0.8],
        [4.5, 1.3],
        [0, 1.3],
      ],
      navy,
    );
    b.lathe(
      x,
      y,
      4.5,
      [
        [4.2, 0],
        [4.2, 0.65],
        [3.7, 1.3],
        [0, 1.3],
      ],
      steel,
    );
    b.lathe(
      x,
      y,
      5,
      [
        [3.96, 0],
        [3.96, 0.29],
      ],
      gold,
      0.55,
    );
    if (!articulated) quad(b, x, y, side);
    b.lathe(
      x,
      y,
      -14,
      [
        [4, 1],
        [4, -0.4],
        [3.6, -0.6],
        [0, -0.6],
      ],
      navy,
    );
  }
  for (const s of sides) {
    // Eight smaller defensive mounts per side distributed around the rim.
    for (const { x, y, z, side } of defenses) {
      if (s !== side) continue;
      b.lathe(
        x,
        y,
        z,
        [
          [2.1, -1.5],
          [1.9, 0.65],
          [0, 0.65],
        ],
        navy,
        0,
        'z',
        10,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [1.6, 0.65],
          [1.26, 1.55],
          [0, 1.55],
        ],
        silver,
        0,
        'z',
        10,
      );
      if (!articulated) defense(b, x, y, z);
    }
    // Two forward tubes per flank, one stern tube beside each outer drive.
    for (const { x, y, z, side } of tubes) {
      if (side !== s) continue;
      const dir = z === 0 ? -1 : 1;
      const tube = (p: number[][], color: number, glow = 0) =>
        b.lathe(
          x,
          y,
          z,
          p.map(([r, d]) => [r, d * dir]),
          color,
          glow,
          'x',
        );
      tube(
        [
          [1.7, -12],
          [2.65, -4],
          [2.55, 1],
          [2, 1.2],
        ],
        steel,
      );
      tube(
        [
          [2.05, 1],
          [2, 1.26],
          [0, 1.26],
        ],
        black,
      );
      tube(
        [
          [1.78, 1.3],
          [1.4, 1.3],
        ],
        gold,
        0.76,
      );
      // Recessed launch throat and four alignment marks.
      tube(
        [
          [1.38, 1.29],
          [1.27, tubeLip],
          [tubeRadius, tubeLip],
        ],
        navy,
      );
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2;
        b.box(x + dir * 1.41, y + 1.67 * Math.cos(a), z + 1.67 * Math.sin(a), 0.18, 0.32, 0.32, ice, 1.42);
      }
      for (const d of [-5.4, -3.3, -1.7])
        tube(
          [
            [d < -5 ? 2.54 : 2.68, d],
            [d < -5 ? 2.54 : 2.68, d + 0.41],
          ],
          d === -3.3 ? bronze : slate,
        );
    }
    // A single four-cell missile launcher on the foredeck.
    for (const { x, y, side } of cells) {
      if (side !== s) continue;
      b.box(x, y, 12.76, 5.8, 5.6, 0.36, steel);
      b.lathe(
        x,
        y,
        12.94,
        [
          [2.36, 0],
          [2.36, 0.29],
          [0, 0.29],
        ],
        navy,
      );
      b.lathe(
        x,
        y,
        13.233,
        [
          [2.16, 0],
          [1.86, 0],
        ],
        bronze,
        0.54,
      );
      for (const e of sides) b.box(x + e * 2.43, y, 13.14, 0.28, 2.35, 0.35, ice, 1.63);
      if (!articulated) cover(b, x, y);
      b.box(x, y + 2.42 * s, 13.04, 2, 0.34, 0.25, gold, 0.6);
    }
  }
}

export function hangars(b: HullBuilder) {
  // Three pressure locks open onto the recessed recovery apron.
  b.box(21.3, 0, 3.55, 19.5, 18.1, 0.28, slate);
  for (const y of [-apronY, 0, apronY]) {
    if (y) landingMark(b, apronX, y, apronDeck, y < 0 ? 1 : 2, true);
    b.box(32.4, y, 6.7, 1.3, 5.7, 6.75, steel);
    b.box(32, y, 6.4, 1.1, 5.15, 5.75, black);
    b.box(31.3, y, 9.08, 0.38, 5.15, 0.42, ice, 2);
    for (const s of sides) {
      b.box(31.4, y + s * 2.48, 6.4, 0.42, 0.36, 4.85, bronze);
      b.box(21.3, y + s * 2.23, 3.75, 18.8, 0.19, 0.12, gold, 0.6);
    }
    for (let i = 0; i < 11; i++) {
      if (!y || i < 2 || i > 8) b.box(12.9 + 1.66 * i, y, 3.705, 0.91, 0.14, 0.028, white, 0.7);
    }
    for (let i = 0; i < 7; i++) b.box(31.42, y, 4.12 + i * 0.67, 0.13, 4.44, 0.49, i === 6 ? steel : navy);
    for (const a of sides) {
      b.box(31.32, y + a * 2.08, 6.37, 0.18, 0.105, 4.72, gold, 0.65);
      for (let j = 0; j < 5; j++) b.box(31.23, y + a * 2.08, 4.31 + j * 1.06, 0.04, 0.12, 0.33, ice, 1.65);
    }
  }
  for (const s of sides) {
    // Two open fighter bays. Lit taxiways run along the inner walls.
    // The aft two parking spots sit on working elevators.
    b.box(66.85, s * 15.25, 6.45, 19.9, 10.5, 0.3, slate);
    for (const a of sides) b.box(47, s * (15.4 + a * 4.65), 6.45, 20, 1.4, 0.3, slate);
    for (const x of [37.34, 46.925, 56.5]) b.box(x, s * 15.4, 4.2, 0.73, 8.1, 4.8, steel);
    for (const x of [42, 51.85])
      for (const a of sides) {
        b.box(x, s * (15.4 + a * 4.02), 4.12, 9.2, 0.17, 4.6, navy);
        b.box(x, s * (15.4 + a * 3.94), 4.1, 6.65, 0.095, 0.13, ice, 1);
        for (const dx of [-3.9, 3.9]) b.box(x + dx, s * (15.4 + a * 3.9), 4.18, 0.27, 0.15, 4.67, bronze);
      }
    for (const y of [10.6, 20.05]) {
      b.box(57, s * y, 6.68, 39.5, 0.39, 0.18, gold, 0.8);
      for (let j = 0; j < 12; j++) b.box(39.2 + 3.2 * j, s * y, 6.88, 1.3, 0.44, 0.28, ice, 2);
    }
    for (let i = 2; i < 4; i++) {
      const x = reserveX(i === 3);
      b.box(x, s * fighterY, 6.69, 8.7, 7.6, 0.18, navy);
      landingMark(b, x, s * fighterY, fighterDeck, i + 1);
      for (const edge of sides) b.box(42 + i * 9.85, s * (15.4 + edge * 3.55), 6.82, 5, 0.21, 0.14, silver);
    }
    for (let i = 0; i < 10; i++) {
      b.box(39 + i * 4, s * 10.15, 9.35, 0.61, 0.89, 5.4, steel);
      b.box(39 + i * 4, s * 10.64, 10.3, 0.42, 0.18, 1.4, ice, 1.7);
    }
    // Paired forward launch tube doors, just above the break of the bow.
    for (const { x, y, z } of launchTubes) {
      // Open accelerator sleeve with a recessed bulkhead behind the
      // aircraft. Only the sliding shutters cross the launch aperture.
      const ring = (u: number, w: number, h: number, dz = 0) => {
        const r = rim(x + u, y * s, z + dz, w, h);
        return [...r, r[0]];
      };
      b.patch([ring(-11, 2.58, 1.15, -1.35), ring(-4, 2.35, 1.72), ring(0, 2.08, 1.59)], silver);
      b.patch([ring(0, 2.08, 1.59), ring(0.13, 1.77, 1.33)], steel);
      b.patch([ring(0.13, 1.77, 1.33), ring(0.14, 1.6, 1.2)], bronze, 0.53);
      b.patch([ring(0.14, 1.6, 1.2), ring(-4, 1.6, 1.2)], navy);
      b.box(x - 4.12, y * s, z, 0.24, 3.29, 2.52, black);
      for (const a of sides) {
        b.box(x - 1.8, y * s + a * 1.53, z, 3.79, 0.08, 0.072, ice, 1.24);
        b.box(x + 0.18, y * s + a * 1.86, z, 0.15, 0.09, 1.64, gold, 1.5);
        for (let j = 0; j < 4; j++) b.box(x - 0.56 - 0.86 * j, y * s + a * 1.14, z + 1.6, 0.44, 0.77, 0.23, slate);
      }
      b.box(x + 0.15, y * s, z + 1.46, 0.18, 2.73, 0.1, ice, 1.7);
    }
    for (const x of [-95, 83]) {
      const { belt, w } = section(x);
      b.box(x, s * w, belt, 3.4, 0.75, 0.9, s > 0 ? red : ice, 2.1);
    }
  }
}

// Keep the actual silhouette and reactor domes on the small chart marker.
export function explorerSymbol() {
  const b = new HullBuilder();
  skin(b, true);
  for (const s of sides) {
    for (const { x, y, z } of domes.filter((d) => d.side === s))
      b.lathe(
        x,
        y,
        z,
        [
          [7, 0],
          [5, 2.4],
          [0, 3.2],
        ],
        ice,
        0.72,
        'z',
        8,
      );
    b.box(57, s * 15.25, 8, 39, 10.5, 4, navy);
    b.box(3, s * 6, 3.8, 19, 8, 1, bronze);
  }
  for (const y of driveOffsets) b.box(-117, y, 0, 2, 9, 7, ice, 1.3);
  return b.geometry();
}

// Everything that stands on the skin, kept apart from it so the anchoring
// test can ask each fitting whether it still touches the hull.
export function outfit(b: HullBuilder, articulated = false) {
  engineering(b);
  hangars(b);
  armament(b, articulated);
}

export function explorerGeometry(articulated = false) {
  const b = new HullBuilder();
  skin(b);
  outfit(b, articulated);
  return b.geometry();
}
