import { collar, driveBlock, figures, house, lights, slabHull, thrusters, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';

// The attack boat, Flight II. So far only her bulk: a stand-in until she is drawn.

const collars: Collar[] = [
  { s: 128, y: 15, z: 0, out: 'port' },
  { s: 128, y: -15, z: 0, out: 'starboard' },
];
const black = 0x23272c;

function build(c: Ctx, number: string) {
  const hull = slabHull(
    c,
    [
      [16, [3, -8], [10, -5], [12, 1], [7, 8]],
      [70, [6, -14], [15, -8], [18, 1], [9, 13]],
      [180, [6, -14], [15, -8], [18, 1], [9, 13]],
      [222, [3, -8], [9, -5], [11, 0], [5, 7]],
      [238, [0.6, -2], [1.6, -1], [2, 0], [1, 2]],
    ],
    black,
    { ends: black },
  );
  driveBlock(c, { s1: 22, w: 26, h: 20, bells: [[0, 0, 7]], tone: black });
  house(
    c,
    [
      { z: 12, s0: 138, s1: 166, w: 9, cut: 3 },
      { z: 28, s0: 142, s1: 162, w: 6, cut: 2 },
    ],
    black,
    black,
  );
  for (const side of [-1, 1]) {
    figures(c, number, 5, hull.on(2, side, 192));
    collar(c, hull.on(1, side, 128), 2.4);
    for (const s of [40, 200]) thrusters(c, hull.on(0, side, s), 2.2);
  }
  lights(c, 150, 18.4, 1, 1.4);
}

export const barracudaII: SpaceHull = { build, collars };
