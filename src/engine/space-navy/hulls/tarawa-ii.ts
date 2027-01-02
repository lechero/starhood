import { bay, collar, driveBlock, figures, house, lights, paint, slabHull, thrusters, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';

// The assault ship, Flight II. So far only her bulk: a stand-in until she is drawn.

const collars: Collar[] = [
  { s: 70, y: 26, z: -2, out: 'port' },
  { s: 70, y: -26, z: -2, out: 'starboard' },
];

function build(c: Ctx, number: string) {
  const hull = slabHull(
    c,
    [
      [22, [14, -26], [25, -18], [28, 6], [26, 16]],
      [150, [14, -26], [25, -18], [28, 6], [26, 16]],
      [206, [10, -20], [19, -14], [22, 4], [20, 16]],
      [238, [5, -9], [9, -6], [12, 4], [12, 13]],
    ],
    (face, s) => (face === 'deck' ? paint.deck : face === 1 && s > 100 && s < 140 ? -1 : face === 0 || face === 'keel' ? paint.belt : paint.haze),
    { marks: [100, 140] },
  );
  for (const side of [-1, 1]) {
    bay(c, hull.on(1, side, 120), 40, 23, 15);
    figures(c, number, 9, hull.on(1, side, 196));
    collar(c, hull.on(1, side, 70), 3);
    for (const s of [34, 190]) thrusters(c, hull.on(0, side, s), 3);
  }
  driveBlock(c, { s1: 28, z: -6, w: 54, h: 36, bells: [-14, 14].map((y) => [y, 0, 9]) });
  house(
    c,
    [
      { z: 16, s0: 70, s1: 150, w: 12, cut: 3, y: -17 },
      { z: 27, s0: 74, s1: 146, w: 10, cut: 3, y: -17 },
      { z: 38, s0: 96, s1: 120, w: 7, cut: 2.4, y: -17 },
    ],
    paint.haze,
  );
  figures(c, number, 16, hull.deck(198, 4));
  lights(c, 120, 28.5, 8, 1.3);
}

export const tarawaII: SpaceHull = { build, collars };
