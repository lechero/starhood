import { HullBuilder } from '../../aurora/mesh';
import * as kit from '../../classes/kit';
import { navy } from '../../../lib/world/navy';
import { flames, lamp, paint, parked, type Ctx } from '../kit';

export function parkedYellowjacketII(c: Ctx, s: number, y: number, z: number, heading: number, long: number, spread = false) {
  parked(c, s, y, z, heading, long, spread);
}
export function far() {
  const b = new HullBuilder(),
    c: Ctx = { ...kit.quality('flight'), b, paint: paint.haze, racks: 0 };
  parked(c, 120, 0, 0, 0, navy.yellowjacket.metres, true);
  b.patch(lamp(-17.5, 0, 3.2, 0.8), 0xd6ecff, flames.light);
  return b.geometry();
}
