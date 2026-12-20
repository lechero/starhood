import type { Vec3 } from '../../lib/astro/kepler';
import { black, blue, bronze, gold, HullBuilder, ice, navy, red, silver, slate, steel, white } from './mesh';
import { driveOffsets, launchTubes, section, sides, skin } from './shell';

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

function engineering(b: HullBuilder) {
  for (const y of driveOffsets) {
    b.loft([rim(-119, y, 0, 5.25, 4.5), rim(-114, y, 0, 5.55, 5.4)], silver, navy);
    b.loft([rim(-119.1, y, 0, 4.68, 3.8), rim(-119.6, y, 0, 4.4, 3.5)], steel, black);
    b.box(-119.7, y, 0, 0.2, 7.9, 5.3, blue, 2);
    b.box(-119.9, y, 0, 0.25, 7, 3.8, ice, 2);
    for (const dy of [-2.4, -0.8, 0.8, 2.4]) b.box(-120.1, y + dy, 0, 0.26, 0.4, 4, white, 2);
  }
  for (const side of sides) {
    // Four shallow, blue reactor radiation domes with armored collars.
    for (const x of [-80, -63]) {
      const y = side * 8,
        z = 17.4;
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
    const wing = side * 35;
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
export const tubes = sides.flatMap((side) => [
  { x: -32, y: side * 31, z: 2.8, side },
  { x: -32, y: side * 31, z: -2.8, side },
  { x: -118, y: side * 24.7, z: 0, side },
]);
export const cells = sides.flatMap((side) => sides.map((row) => ({ x: 57 + row * 3.1, y: side * 3, z: 13.24, side })));
function quad(b: HullBuilder, x: number, y: number, side: number) {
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
  for (const [dx, reach, h] of muzzles) {
    const tube = (d: number, r: number) =>
      rim(y + side * d, x + dx, h - (reach - d) * 0.09, r, r).map(([v, u, z]): Vec3 => [u, v, z]);
    b.loft([tube(2, 0.73), tube(6, 0.73), tube(7, 0.52)], steel);
    b.loft([tube(6.7, 0.46), tube(reach, 0.46)], navy, black);
    b.loft([tube(reach - 2.1, 0.55), tube(reach - 1.1, 0.55)], silver);
  }
}
function defense(b: HullBuilder, x: number, y: number, z: number) {
  b.box(x + 1.65, y, z + 1.36, 4.82, 0.74, 0.72, slate);
  b.box(x + 3.5, y, z + 1.36, 0.42, 0.8, 0.8, bronze);
}
function cover(b: HullBuilder, x: number, y: number) {
  b.lathe(
    x,
    y,
    13.24,
    [
      [1.71, 0],
      [1.45, 0.42],
      [0.4, 0.76],
      [0, 0.79],
    ],
    silver,
  );
}
export function mountGeometry(part: 'quad' | 'defense' | 'cover') {
  const b = new HullBuilder();
  if (part === 'quad') quad(b, 0, 0, 1);
  else if (part === 'defense') defense(b, 0, 0, 0);
  else cover(b, 0, 0);
  const geometry = b.geometry();
  if (part === 'cover') geometry.translate(0, -1.7, -13.24);
  return geometry;
}
function armament(b: HullBuilder, articulated: boolean) {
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
      tube(
        [
          [1.06, 1.3],
          [0.77, 1.56],
          [0, 1.65],
        ],
        slate,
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
      if (!articulated) cover(b, x, y);
      b.box(x, y + 2.42 * s, 13.04, 2, 0.34, 0.25, gold, 0.6);
    }
  }
}

export function hangars(b: HullBuilder) {
  // Three pressure locks open onto the recessed recovery apron.
  b.box(21.3, 0, 3.55, 19.5, 18.1, 0.28, slate);
  for (const y of [-5.8, 0, 5.8]) {
    b.box(32.4, y, 6.7, 1.3, 5.7, 6.75, steel);
    b.box(32, y, 6.4, 1.1, 5.15, 5.75, black);
    b.box(31.3, y, 9.08, 0.38, 5.15, 0.42, ice, 2);
    for (const s of sides) {
      b.box(31.4, y + s * 2.48, 6.4, 0.42, 0.36, 4.85, bronze);
      b.box(21.3, y + s * 2.23, 3.75, 18.8, 0.19, 0.12, gold, 0.6);
    }
    for (let i = 0; i < 5; i++) b.box(14 + 3.3 * i, y, 3.77, 1.65, 0.39, 0.11, white, 0.7);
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
      b.box(42 + i * 9.85, s * 15.4, 6.69, 8.7, 7.6, 0.18, navy);
      for (const edge of sides) b.box(42 + i * 9.85, s * (15.4 + edge * 3.55), 6.82, 5, 0.21, 0.14, silver);
    }
    for (let i = 0; i < 10; i++) {
      b.box(39 + i * 4, s * 10.15, 9.35, 0.61, 0.89, 5.4, steel);
      b.box(39 + i * 4, s * 10.64, 10.3, 0.42, 0.18, 1.4, ice, 1.7);
    }
    // Paired forward launch tube doors, just above the break of the bow.
    for (const { x, y, z } of launchTubes) {
      b.loft(
        [rim(x - 13, y * s, 8, 2.8, 1.55), rim(x - 6, y * s, z - 0.3, 3.1, 2.64), rim(x, y * s, z, 2.83, 2.16)],
        silver,
        black,
      );
      b.box(x + 0.03, y * s, z, 0.22, 4.96, 3.78, black);
      for (const a of sides) {
        b.box(x + 0.172, y * s + a * 2.612, z, 0.18, 0.246, 3.15, slate);
        b.box(x + 0.285, y * s + a * 2.612, z, 0.094, 0.114, 1.87, gold, 1.25);
      }
      b.box(x + 0.16, y * s, z + 2.13, 0.19, 4.6, 0.21, ice, 1.8);
      b.box(x + 0.16, y * s, z - 1.65, 0.18, 4.4, 0.27, bronze);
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
    for (const x of [-80, -63])
      b.lathe(
        x,
        s * 8,
        17.4,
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
  for (const y of driveOffsets) b.box(-119, y, 0, 2, 9, 7, ice, 1.3);
  return b.geometry();
}

export function explorerGeometry(articulated = false) {
  const b = new HullBuilder();
  skin(b);
  engineering(b);
  hangars(b);
  armament(b, articulated);
  return b.geometry();
}
