import type { Ctx } from '../kit';
import type { SpaceHull } from '../types';
import { dorsal, joint, legs, nose, skin, ventral } from './yellowjacket-ii-body';
import { cockpit } from './yellowjacket-ii-cockpit';
import { engines } from './yellowjacket-ii-drives';
import { marks } from './yellowjacket-ii-marks';
import { far } from './yellowjacket-ii-small';
import { tails, wings } from './yellowjacket-ii-wings';

export { parkedYellowjacketII } from './yellowjacket-ii-small';

function build(c: Ctx, number: string) {
  // First, because the holes are cut into what stands so far.
  skin(c);
  legs(c);
  nose(c);
  dorsal(c);
  ventral(c);
  joint(c);
  engines(c);
  wings(c);
  tails(c);
  cockpit(c);
  marks(c, number);
}
export const yellowjacketII: SpaceHull = { build, far, collars: [] };
