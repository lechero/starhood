import { cells, collar, driveBlock, figures, FORE_PORT, FORE_STARBOARD, house, lights, paint, radar, slabHull, thrusters, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';

// The missile destroyer, Flight II. So far only her bulk: a stand-in until she is drawn.

const collars: Collar[] = [
  { s: 96, y: 18, z: -2, out: 'port' },
  { s: 96, y: -18, z: -2, out: 'starboard' },
];

function build(c: Ctx, number: string) {
  const hull = slabHull(
    c,
    [
      [20, [7, -16], [17, -8], [18, 4], [14, 12]],
      [110, [7, -17], [17, -9], [19, 3], [14, 12]],
      [180, [5, -14], [12, -8], [14, 2], [10, 11]],
      [238, [0.6, -5], [1.6, -3], [2.4, 1], [1.6, 9]],
    ],
    (face) => (face === 'deck' ? paint.deck : face === 0 || face === 'keel' ? paint.belt : paint.haze),
  );
  driveBlock(c, { s1: 26, z: -2, w: 36, h: 28, bells: [-9, 9].map((y) => [y, 0, 7]) });
  const tower = house(
    c,
    [
      { z: 12, s0: 96, s1: 136, w: 22, cut: 7 },
      { z: 30, s0: 102, s1: 130, w: 15, cut: 5 },
      { z: 40, s0: 108, s1: 122, w: 9, cut: 3 },
    ],
    paint.haze,
  );
  for (const face of [FORE_PORT, FORE_STARBOARD]) radar(c, (a, u, l) => tower.on(0, face, 0.5 + a / 9, 0.55 + u / 19, l), 7, 11);
  cells(c, hull.deck(164), 14, 20, 8, 10);
  cells(c, hull.deck(64), 14, 20, 8, 10);
  for (const side of [-1, 1]) {
    figures(c, number, 8, hull.on(1, side, 200));
    collar(c, hull.on(1, side, 96), 2.6);
    for (const s of [34, 184]) thrusters(c, hull.on(0, side, s), 2.8);
  }
  lights(c, 116, 19.4, 3, 1.4);
}

export const decaturII: SpaceHull = { build, collars };
