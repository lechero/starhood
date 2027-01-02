import { HullBuilder } from '../../aurora/mesh';
import * as kit from '../../classes/kit';
import { navy } from '../../../lib/world/navy';
import { driveBlock, figures, flames, lamp, paint, parked, slabHull, type Ctx } from '../kit';
import type { SpaceHull } from '../types';

// The strike fighter, Block II. So far only her bulk: a stand-in until she is drawn.

function build(c: Ctx, number: string) {
  const hull = slabHull(
    c,
    [
      [18, [10, -10], [24, -4], [20, 10]],
      [110, [10, -12], [26, -4], [16, 14]],
      [190, [5, -8], [11, -2], [6, 14]],
      [238, [0.5, -2], [1.4, 0], [0.8, 2]],
    ],
    (face) => (face === 'keel' || face === 0 ? paint.shaded : paint.haze),
  );
  driveBlock(c, { s1: 26, w: 52, h: 22, bells: [-13, 13].map((y) => [y, 0, 9]) });
  for (const side of kit.sides) {
    kit.blade(
      c,
      [
        { lead: [20, side * 22, 2], trail: [-80, side * 22, 2], thick: 6 },
        { lead: [-50, side * 88, -8], trail: [-90, side * 88, -8], thick: 2 },
      ],
      [0, 0, 1],
      paint.haze,
    );
    figures(c, number, 9, hull.on(1, side, 80));
  }
}
/** As she is seen from a kilometer: the fighter of the sea, until she has a shape of her own. */
function far() {
  const b = new HullBuilder(),
    c: Ctx = { ...kit.quality('flight'), b, paint: paint.haze, racks: 0 };
  parked(c, 120, 0, 0, 0, navy.yellowjacket.metres, true);
  b.patch(lamp(-17.5, 0, 3.2, 0.8), 0xd6ecff, flames.light);
  return b.geometry();
}

export const yellowjacketII: SpaceHull = { build, far, collars: [] };
