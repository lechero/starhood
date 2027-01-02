import { craftGeometry } from '../craft/hulls';
import { craftPlans, type CraftId } from '../craft/plans';
import type { Measure } from './layout';

/** A craft as she is really built, in meters, from her own hull. Everything about her room follows from it. */
export function measured(id: CraftId, geometry = craftGeometry(id)): Measure {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const k = craftPlans[id].metres / (max.x - min.x);
  return {
    length: craftPlans[id].metres,
    span: (max.y - min.y) * k,
    height: (max.z - min.z) * k,
    foot: min.z * k,
    middle: ((max.x + min.x) / 2) * k,
  };
}
