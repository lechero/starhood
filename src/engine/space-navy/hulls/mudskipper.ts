import { navyLander } from '../../uncharted/navy-ships';
import { bay, driveBlock, figures, lights, paint, slabHull, type Ctx } from '../kit';
import type { SpaceHull } from '../types';

// The lander of the new assault ships. So far only her bulk: a stand-in until she is drawn.

function build(c: Ctx, number: string) {
  const hull = slabHull(
    c,
    [
      [18, [24, -30], [42, -10], [36, 30]],
      [170, [24, -30], [42, -10], [36, 34]],
      [238, [14, -14], [24, -4], [18, 14]],
    ],
    (face, s) => (face === 'keel' && s < 190 ? paint.shaded : face === 1 && s > 90 && s < 130 ? -1 : paint.haze),
    { marks: [90, 130] },
  );
  driveBlock(c, { s1: 28, w: 84, h: 56, bells: [-24, 24].map((y) => [y, 0, 14]) });
  for (const side of [-1, 1]) {
    bay(c, hull.on(1, side, 110), 40, 38, 16);
    figures(c, number, 16, hull.on(1, side, 60));
  }
  lights(c, 130, 43, 0, 4);
}

export const mudskipper: SpaceHull = { build, far: navyLander, collars: [] };
