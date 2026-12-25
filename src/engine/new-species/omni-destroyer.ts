import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  bar,
  bed,
  block,
  hatchBox,
  pad,
  plate,
  place,
  rackBox,
  rackWell,
  ram,
  second,
  stack,
  trapHatch,
  trench,
  vents,
  type Box,
} from './omni-kit';

// The Omni Union destroyer, 240 m: two blocks wide, two high and eight long.
// The lower row runs on under the gun into a ram like a jutting jaw. Four
// missile racks stand on end down each flank. Behind them the hull narrows to
// one block, a gap the traps can empty through, and the engine block hangs on
// the end. Everything is in metres from the middle of the ship.

const k = 400 / 240;
const crown: Vec3 = [0, 0, 1],
  keel: Vec3 = [0, 0, -1];
const sides = [1, -1];

// The middles of the four columns with racks, and the two with trap hatches.
const racks = sides.flatMap((side) =>
  [25, -1, -27, -53].map((x) => ({ out: [0, side, 0] as Vec3, box: rackBox([x, side * 26, 0], [0, side, 0], true) })),
);
const hatches = sides.flatMap((side) =>
  [51, -105].map((x) => ({ out: [0, side, 0] as Vec3, box: hatchBox([x, side * 26, -10], [0, side, 0]) })),
);
const gun: Box = [
  [1, 64],
  [-7.5, 7.5],
  [5, 20.6],
];
// Laser pads: a pair beside the barrel, a pair on the crown and a pair on the keel.
const lasers: [Vec3, Vec3][] = sides.flatMap((side): [Vec3, Vec3][] => [
  [[77, side * 19, 0], crown],
  [[-27, side * 17, 20], crown],
  [[-1, side * 17, -20], keel],
]);
const spare: Vec3 = [-46, 0, 20],
  under: Vec3 = [-40, 0, -20];
const about = ([x, y, z]: Vec3, r: number): Box => [
  [x - r, x + r],
  [y - r, y + r],
  [z - 1, z + 1],
];

export function geometry() {
  const b = new HullBuilder();

  ram(b, k, {
    x: [90.4, 120],
    y: [27, 21.5],
    z: [
      [-20.6, 0.6],
      [-19, -2.6],
    ],
  });
  stack(b, k, {
    at: [116, 0, -20],
    layers: [
      ['+######.#', '+######.#'],
      ['..#####.#', '..#####.#'],
    ],
    // The trench runs out through the front of the upper row.
    cuts: [...racks, ...hatches].map((w) => w.box).concat([[[1, 70], gun[1], gun[2]]]),
    clear: [
      ...lasers.map(([at]) => about(at, 4)),
      about(spare, 8.5),
      about(under, 8.5),
      // The single block of the waist, the four ties and the vents.
      [
        [-93, -65],
        [-13, 13],
        [-10, 10],
      ],
      [
        [-119, -117],
        [-26, 26],
        [-20, 20],
      ],
    ],
    patterns: ['slab', 'slab', 'rack', 'split', 'grid', 'duct'],
    seed: 'omni-destroyer',
  });
  trench(b, k, gun, crown, [8, 26, 44, 60]);
  // A plate over the breech end of the trench.
  plate(b, place(k, [-6, 0, 20], crown), [-4.5, 6], [-8.6, 8.6], [-0.2, 0.8], second);
  for (const { box, out } of racks) rackWell(b, k, box, out);
  for (const { box, out } of hatches) trapHatch(b, k, box, out);

  // The waist: one block, with a tie at each corner and conduits between.
  stack(b, k, { at: [-40, 0, -10], layers: [['+#+']], patterns: ['duct'], seed: 'waist' });
  for (const side of sides)
    for (const z of [-17, 17]) {
      const y = side * 23;
      bar(
        b,
        k,
        [
          [-92.5, -65.5],
          [y - 1.6, y + 1.6],
          [z - 1.6, z + 1.6],
        ],
        block,
      );
      bar(
        b,
        k,
        [
          [-81, -77],
          [y - 2.1, y + 2.1],
          [z - 2.1, z + 2.1],
        ],
        second,
      );
      // Braces from the ties to the block.
      bar(b, k, [[-80.4, -77.6], side > 0 ? [12.5, 22] : [-22, -12.5], z > 0 ? [15.8, 17.4] : [-17.4, -15.8]], second);
      bar(b, k, [[-80.4, -77.6], side > 0 ? [11, 13] : [-13, -11], z > 0 ? [9.5, 17.2] : [-17.2, -9.5]], second);
      bar(
        b,
        k,
        [
          [-92.5, -65.5],
          [side * 17 - 0.7, side * 17 + 0.7],
          [z * 0.4 - 0.7, z * 0.4 + 0.7],
        ],
        bed,
      );
    }

  for (const [at, out] of lasers) pad(b, k, at, out, 6.4, 0.9);
  pad(b, k, spare, crown, 15, 0.9);
  pad(b, k, under, keel, 15, 0.9);
  // One small vent to a block, and no more.
  for (const side of sides)
    for (const z of [-10, 10]) {
      const at: Vec3 = [-118, side * 13, z],
        f = place(k, at, [-1, 0, 0]);
      vents(b, k, at, [-1, 0, 0], [7.4, 7.4]);
      for (const s of sides)
        plate(b, f, s > 0 ? [7.2, 10.6] : [-10.6, -7.2], [-7.4, 7.4], [0, 0.6], z > 0 ? block : second);
    }

  return b.geometry();
}
