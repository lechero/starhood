import type { Fighter } from '../capitals';
import { fighterGuns, gunLength } from '../fleet-arsenal';
import { black, bronze, gold, HullBuilder, ice, navy, silver, slate, steel } from './mesh';
import { sides } from './shell';

// Muzzle positions in the range inspector are derived from these same
// breech points. Short trunnions keep the receiver fixed to the airframe.
export function fighterCannons(b: HullBuilder, id: Fighter, trim: number) {
  for (const [x, y, z] of fighterGuns[id]) {
    const end = x + gunLength;
    b.box(x - 0.68, y, z, 1.96, 0.48, 0.51, slate);
    b.box(x - 0.59, y, z + 0.263, 1.47, 0.31, 0.066, trim);
    b.lathe(
      x,
      y,
      z,
      [
        [0.254, 0],
        [0.254, 0.39],
        [0.178, 0.55],
        [0.152, gunLength - 0.38],
        [0.22, gunLength - 0.27],
        [0.22, gunLength],
        [0.133, gunLength],
        [0.116, gunLength - 0.19],
        [0, gunLength - 0.19],
      ],
      navy,
      0,
      'x',
      10,
    );
    for (const s of sides) {
      b.box(x + 1.03, y + 0.151 * s, z, 1.41, 0.061, 0.16, steel);
      b.box(x + 0.96, y + 0.187 * s, z, 0.96, 0.027, 0.063, ice, 1.24);
    }
    for (let i = 0; i < 3; i++) b.box(x - 0.19 - i * 0.26, y, z + 0.304, 0.142, 0.34, 0.047, black);
    b.lathe(
      end - 0.48,
      y,
      z,
      [
        [0.19, 0],
        [0.19, 0.152],
      ],
      id === 'eagle' ? gold : bronze,
      0,
      'x',
      10,
    );
    b.lathe(
      end,
      y,
      z,
      [
        [0.219, 0.004],
        [0.179, 0.004],
      ],
      silver,
      0,
      'x',
      10,
    );
    b.lathe(
      end - 0.12,
      y,
      z,
      [
        [0.113, 0],
        [0, 0],
      ],
      ice,
      1.9,
      'x',
      10,
    );
  }
}

// Small rescue handles, canopy sill lights, and wing-root service panels.
export function canopyFrame(b: HullBuilder, x: number, z: number, size: number) {
  for (const side of sides) {
    const y = side * size;
    b.box(x - 1.42 * size, 0.84 * y, z + 0.17 * size, 0.14 * size, 0.16 * size, 0.65 * size, steel);
    b.box(x - 0.64 * size, 0.97 * y, z + 0.024, 0.45 * size, 0.066, 0.123, gold);
    b.box(x - 0.29 * size, 0.97 * y, z + 0.024, 0.14 * size, 0.072, 0.126, black);
    for (let i = 0; i < 4; i++)
      b.box(
        x - 1.62 * size + 0.26 * i * size,
        0.86 * y,
        z + 0.44 * size,
        0.137 * size,
        0.103,
        0.071,
        i === 0 ? ice : steel,
        i === 0 ? 1 : 0,
      );
  }
  b.lathe(
    x - 1.63 * size,
    0,
    z + 0.75 * size,
    [
      [0.18 * size, -0.37 * size],
      [0.18 * size, 0.08 * size],
      [0, 0.09 * size],
    ],
    slate,
    0,
    'z',
    8,
  );
  b.box(x - 1.63 * size, 0, z + 0.854 * size, 0.21 * size, 0.17 * size, 0.061, ice, 1.15);
}
