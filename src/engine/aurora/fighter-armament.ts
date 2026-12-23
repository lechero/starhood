import { fighterGuns, gunLength } from '../fleet-arsenal';
import { black, bronze, gold, HullBuilder, ice, navy, silver, slate, steel } from './mesh';
import { sides } from './shell';
import { block, level, spin } from './surfaces';

// Muzzle positions in the range inspector are derived from these same
// breech points. Short trunnions keep the receiver fixed to the airframe.
export function fighterCannons(b: HullBuilder, id: keyof typeof fighterGuns, trim: number) {
  for (const [x, y, z] of fighterGuns[id]) {
    const brake = id === 'eagle' ? gold : bronze;
    if (level() < 0.6) {
      // A parked row keeps the outline: receiver, barrel, brake and lit bore.
      block(b, x - 0.68, y, z, 1.96, 0.48, 0.51, slate, { round: 3.4, bevel: 0.2 });
      spin(
        b,
        [x, y, z],
        [
          [0.254, 0],
          [0.254, 0.39],
          [0.152, 0.74],
          [0.152, gunLength - 0.4],
          [0.22, gunLength - 0.3],
          [0.22, gunLength],
          [0.12, gunLength - 0.12],
          [0, gunLength - 0.12],
        ],
        (k) => (k === 4 ? brake : k >= 5 ? ice : navy),
        { n: 8, glow: (k) => (k >= 5 ? 1.9 : 0) },
      );
      continue;
    }
    // Receiver, faired at both ends, under a trim strip and three vents.
    block(b, x - 0.68, y, z, 1.96, 0.48, 0.51, slate, { round: 3.4, bevel: 0.2 });
    block(b, x - 0.59, y, z + 0.252, 1.47, 0.3, 0.08, trim, { n: 8 });
    for (let i = 0; i < 3; i++) b.box(x - 0.19 - i * 0.26, y, z + 0.304, 0.142, 0.34, 0.047, black);
    // Sleeve, barrel, brake and crowned muzzle, turned as one part. The bore
    // glows from its floor.
    spin(
      b,
      [x, y, z],
      [
        [0.254, 0],
        [0.254, 0.39],
        [0.254, 0.39],
        [0.185, 0.56],
        [0.152, 0.74],
        [0.152, gunLength - 0.4],
        [0.152, gunLength - 0.4],
        [0.22, gunLength - 0.3],
        [0.22, gunLength - 0.3],
        [0.22, gunLength],
        [0.22, gunLength],
        [0.133, gunLength],
        [0.133, gunLength],
        [0.116, gunLength - 0.12],
        [0, gunLength - 0.12],
      ],
      (k) => (k === 6 || k === 8 ? brake : k === 10 ? silver : k >= 12 ? ice : navy),
      { n: 14, glow: (k) => (k >= 13 ? 1.9 : 0) },
    );
    for (const s of sides) {
      block(b, x + 1.03, y + 0.151 * s, z, 1.41, 0.061, 0.16, steel, { n: 8 });
      b.box(x + 0.96, y + 0.187 * s, z, 0.96, 0.027, 0.063, ice, 1.24);
    }
  }
}
